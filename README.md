# FreshTrack

FreshTrack is a small MERN app for keeping track of the food (and medicine) you have at home and when it expires. You log items with an expiry date, and the dashboard tells you what to use first, what has already gone off, and how much of what you buy ends up in the bin.

**The problem it solves.** Most households throw away food simply because they forgot it was there. Expiry dates are printed on packets that sit at the back of the fridge. FreshTrack puts every date in one list, sorted by what runs out first, so you can plan meals around what needs using up. Marking items as "used" or "tossed" builds a history, which gives you a waste rate you can try to bring down.

![Dashboard](docs/screenshots/02-dashboard.png)

## Features

- **Accounts.** Register and log in. Passwords are hashed with bcrypt and every API call is authenticated with a JWT. Each user only ever sees their own items.
- **Add, edit and delete items** with name, quantity, unit, category, storage location, expiry date and notes. Quick buttons set the date to tomorrow, 3 days, a week or a month out.
- **Four views:** everything in stock, "use soon" (expires within 3 days), expired, and history (used or tossed).
- **One-tap actions:** "Used it" and "Tossed" move an item into history. Both can be undone from the toast, and history items can be put back.
- **Search and filter** by name and category. Search is debounced and ignores stale responses.
- **Paging** with Previous and Next buttons, 20 items a page. Changing tab, search or category goes back to page 1.
- **Summary stats:** items in stock, items to use soon, items past their date, and waste rate (share of finished items that were thrown away). Computed in MongoDB with one aggregation.
- **Validation on both sides.** The form checks input before sending, and the API validates every body, query string and URL parameter with zod. Server errors come back per field and are shown next to the right input.
- **Clear error handling.** Expired sessions send you back to the login page with a note. A down API or network failure shows a plain message instead of a raw status code.
- **Responsive layout** that works on a phone, and accessible markup (labelled fields, `aria-invalid`, a native `<dialog>` for editing, visible focus states).

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, React Router 7, Vite 6, plain CSS (custom properties, container queries) |
| Backend | Node.js, Express 5, zod (validation), jsonwebtoken, bcryptjs, helmet, cors, express-rate-limit, morgan |
| Database | MongoDB with Mongoose 9 |
| Testing | Vitest, Supertest, mongodb-memory-server (API); Vitest, Testing Library, jsdom (client) |
| Tooling | concurrently, dotenv, EditorConfig, Prettier config |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages and components] --> Hooks[usePantry hook]
    Hooks --> API[api/client.js<br/>fetch wrapper]
    UI --> Auth[AuthContext]
    Auth --> API
  end
  API -- "JSON over /api (Vite proxy in dev)" --> Express
  subgraph Server
    Express[Express app] --> MW[helmet, cors, json, rate limit]
    MW --> Routes[routes]
    Routes --> V[validate middleware<br/>zod schemas]
    V --> RA[requireAuth<br/>JWT]
    RA --> C[controllers]
    C --> M[Mongoose models]
    C -. errors .-> EH[error handler]
  end
  M --> DB[(MongoDB)]
```

A request goes through the same steps every time: route, then validation (`validate.js` parses the body, query and params with zod and puts the clean values on `req.valid`), then authentication (`requireAuth` checks the JWT and loads the user), then the controller. Controllers throw `AppError` for expected problems. Express 5 forwards errors from async handlers on its own, so there are no try/catch blocks in the controllers. The central error handler turns `AppError`, Mongoose cast and validation errors, duplicate keys and bad JSON into a consistent response:

```json
{ "error": { "message": "Name is required", "details": [{ "field": "name", "message": "Name is required" }] } }
```

Anything unexpected becomes a 500 with a generic message and is logged on the server.

### Folder structure

```
freshtrack/
├── package.json             # root scripts: dev, demo, test, build
├── server/
│   ├── src/
│   │   ├── app.js           # builds the Express app (used by server.js and the tests)
│   │   ├── server.js        # connects to MongoDB and starts listening
│   │   ├── config/          # env loading, database connection
│   │   ├── models/          # User, Item (Mongoose schemas and indexes)
│   │   ├── validators/      # zod schemas for auth and items
│   │   ├── middleware/      # validate, requireAuth, error handler
│   │   ├── controllers/     # request handlers
│   │   ├── routes/          # URL to handler wiring
│   │   └── utils/           # AppError, date helpers
│   ├── scripts/             # seed data, in-memory demo server
│   └── tests/               # API and unit tests
├── client/
│   └── src/
│       ├── api/             # fetch wrapper and endpoint functions
│       ├── context/         # auth and toast providers
│       ├── hooks/           # usePantry (data loading), useDebouncedValue
│       ├── components/      # ItemForm, ItemCard, Filters, StatsBar, Modal, ...
│       ├── pages/           # AuthPage, DashboardPage
│       └── utils/           # dates, constants, form validation
└── docs/screenshots/
```

### Data model

**User:** `name`, `email` (unique, lowercased), `password` (bcrypt hash, never returned by queries unless asked for).

**Item:** `owner` (User id), `name`, `category`, `location`, `quantity`, `unit`, `expiresOn` (date only, stored as UTC midnight), `status` (`active`, `used` or `discarded`), `closedAt` (when it left the active list), `notes`, timestamps. There is a compound index on `{ owner, status, expiresOn }` because the main query is "this user's active items, soonest first".

### API

All `/api/items` routes need an `Authorization: Bearer <token>` header.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Create an account. Returns `{ token, user }` |
| POST | `/api/auth/login` | Log in. Returns `{ token, user }` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/items` | List items. Query: `status` (`active`, `used`, `discarded`, `closed`, `all`), `view` (`expiring`, `expired`), `days`, `today`, `category`, `q`, `sort`, `page`, `limit` |
| POST | `/api/items` | Create an item |
| GET | `/api/items/stats` | Counts by status, expiring soon, expired, waste rate, active items by category |
| GET | `/api/items/:id` | One item |
| PATCH | `/api/items/:id` | Update any fields, including `status` |
| DELETE | `/api/items/:id` | Delete an item |

Status codes: `400` invalid input or id, `401` missing or bad token, `404` not found (also used for other users' items, so ids can't be probed), `409` email already registered, `429` too many login attempts, `500` unexpected error.

**Why the client sends `today`.** "Expires today" should match the user's own calendar, not the server's UTC date. Around midnight those can differ by a day, so the client passes its local date and the server uses it for the expiring and expired filters.

## Setup and installation

**Prerequisites**

- Node.js 22 LTS (20.19 or newer works too). Check with `node -v`.
- npm 10 or newer
- MongoDB: either a local install, a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, or nothing at all if you only want to try the app (see demo mode below).

**Install**

```bash
git clone <your-repo-url> freshtrack
cd freshtrack
npm run install:all
```

**Configure the API.** Copy the example env file and fill it in:

```bash
cp server/.env.example server/.env
```

On Windows PowerShell use `Copy-Item server/.env.example server/.env`.

| Variable | Meaning |
| --- | --- |
| `MONGO_URI` | Connection string, e.g. `mongodb://127.0.0.1:27017/freshtrack` or your Atlas URI |
| `JWT_SECRET` | A long random string used to sign tokens |
| `JWT_EXPIRES_IN` | Token lifetime, default `7d` |
| `PORT` | API port, default `5000` |
| `CLIENT_ORIGIN` | Allowed CORS origin, default `http://localhost:5173` |

The client needs no config in development: Vite proxies `/api` to `http://localhost:5000`. For a separate deployment, set `VITE_API_URL` to the API's base URL when building.

## Running the app

**Quick demo, no MongoDB needed**

```bash
npm run demo
```

This starts the API against an in-memory MongoDB, loads sample data, and starts the React app. Open http://localhost:5173 and log in with:

- Email: `demo@freshtrack.test`
- Password: `demo12345`

The first run downloads a MongoDB binary (about 600 MB), so it takes a few minutes once. Data is wiped when you stop the process.

**Normal development, with your own MongoDB**

```bash
npm run dev            # API on :5000 and React app on :5173
npm run seed --prefix server   # optional: add the demo account to your database
```

**Production build of the client**

```bash
npm run build          # outputs client/dist
npm start --prefix server
```

## Testing

```bash
npm test               # runs both suites
npm test --prefix server
npm test --prefix client
```

**API tests (42)** run against a real MongoDB started in memory, so queries, indexes and the aggregation pipeline are tested for real rather than mocked. They cover:

- registration, hashing, duplicate emails (including different letter case), unknown fields, login with wrong password vs unknown email giving the same answer, missing, malformed and expired tokens, tokens for deleted accounts
- creating items with defaults and checking what was written to MongoDB, rejecting impossible dates like `2027-02-31`, zero quantities, unknown categories, malformed JSON
- list ordering, the expiring and expired windows, the client-supplied `today`, case-insensitive search that treats regex characters literally, category filter, pagination, invalid query values
- updates, `closedAt` being set and cleared, empty and unknown-field updates, delete
- one user never seeing, editing or deleting another user's items, and their items never leaking into another user's stats
- the stats numbers on a known data set, and the empty case
- the login rate limit returning 429 after 20 attempts

**Client tests (17)** cover the date helpers (including month and DST boundaries), the item form (client validation, cleaned values, server field errors, network errors) and the API client (token header, query building, error mapping, 401 handling, 204 responses).

**Manual checks** done in the browser against the running app: log in, add an item with a quick date, mark it used and undo, edit it (including a blocked empty name), search, category filter, every tab, delete, register with a taken email and a short password, a tampered token sending you back to login, and the layout at 375 px wide.

### Bugs found and fixed during testing

- **Unhelpful error when the API was down.** The Vite dev proxy answers with a bare 500, so users saw "Request failed (500)". The API client now treats a 5xx without our JSON error body as "server not responding". Covered by a test.
- **Cramped item rows.** The row layout switched on window width, but the list sits in a narrower panel next to the form, so names wrapped onto two lines. Switched to a CSS container query on the list panel.
- **Tabs overflowing on phones.** At 375 px the four tabs needed a horizontal scrollbar. They now stack two by two on narrow screens.
- **Odd empty-state text.** A new user saw "Everything in stock is good for now" with zero items, and "add the first item on the left" on phones where the form is above. Reworded both.
- **Security advisory in the MongoDB driver.** `npm audit` flagged the driver bundled with Mongoose 8. Upgraded to Mongoose 9, which ships the fixed driver. Production dependencies now audit clean.
- **Possible flaky sort.** Two items closed in the same millisecond had no defined order in the history view. Added `_id` as a tie-breaker.

## Screenshots

**Demo video (1 min 40 s):** [docs/demo.mp4](docs/demo.mp4). It shows logging in, adding an item, marking items used and tossed, the tabs and paging. GitHub doesn't play videos on that page, so click "View raw" to download and watch it.

| Login | Dashboard |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Dashboard](docs/screenshots/02-dashboard.png) |
| **Use soon** | **History** |
| ![Use soon](docs/screenshots/03-use-soon.png) | ![History](docs/screenshots/04-history.png) |
| **Editing an item** | **On a phone** |
| ![Edit](docs/screenshots/05-edit-item.png) | <img src="docs/screenshots/06-mobile.png" alt="Mobile" width="260" /> |

## Known limitations

- No password reset or email verification.
- The JWT is kept in `localStorage`. An httpOnly cookie would be safer against XSS; I kept it simple for this project.
- No reminders by email or push. Expiring items only show up when you open the app.
- One account per person. There is no shared household list yet.
- Search uses a case-insensitive regex on the name. That's fine for a household's worth of items but would need a text index for large lists.
- The login rate limit is kept in memory, so it resets on restart and isn't shared between multiple server instances.
- Deleting an item asks for confirmation but can't be undone (marking used or tossed can).
- Demo mode needs a one-time ~600 MB download and keeps nothing after you stop it.
- The Code0 review of the item form (see below) found a few issues I haven't fixed yet, mainly that a slow save in the edit dialog can close a different item's dialog, and that focus doesn't move to the first invalid field after a failed submit.

## AI development experience: Code0

I used the [Code0 (CodeZero) VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) for four tasks: understanding the code, adding a feature, writing a test and reviewing a component. I worked in its Chat tab in Normal mode, so it showed me every edit as a diff and waited for me to allow it. I checked everything it did myself by reading the code, running the tests and trying the app in the browser.

Setup took a couple of tries. I first picked Copilot as the AI provider, but Code0 said the GitHub Copilot CLI wasn't installed on my machine, so I switched to a free OpenRouter model. I also let it share the project's index (names and structure, not the source) with my Code0 workspace so its agent could search the repo. The free OpenRouter plan has a daily request limit, and I went over it during these tasks, which slowed things down.

### Tasks where I used Code0

**1. Understanding how an update request works**
- **What I asked:** to explain step by step what happens on `PATCH /api/items/:id`, from the route through each middleware to the controller, and what happens for someone else's item or an empty body.
- **How it helped:** it gave a clear step-by-step table with file and line numbers: `requireAuth` first, then zod validation of the id and body, then `findOwnedItem`, then save. It answered both questions correctly: another user's item gives 404 "Item not found", and an empty body gives 400 "Send at least one field to update".
- **What I checked myself:** I opened `item.routes.js`, `findOwnedItem` in `item.controller.js` and `errorHandler.js` and compared. The line numbers matched. It missed that the 404 JSON is actually sent by the central error handler (it just said Express treats it as a 404), and it didn't mention that the strict schema rejects unknown fields like `owner`.
- **Outcome:** no code change. It helped me understand the request flow and the ownership check better.

**2. Adding paging to the item list**
- **What I asked:** to add Previous and Next buttons with "Page X of Y" under the item list, 20 items a page, going back to page 1 when the tab, search or category changes.
- **How it helped:** it changed only the three files that needed it (`usePantry.js`, `DashboardPage.jsx`, `index.css`), reused the existing button styles and made the page label `aria-live` for screen readers. It said the client tests and the build passed.
- **What I checked myself:** I read the diffs before allowing them, ran the tests, then ran the app with `npm run demo` and moved between pages in the browser. Paging worked. I also noticed it left a fallback calculation for the page count that never runs, because the hook always returns `pages`.
- **Outcome:** kept.

**3. Writing a test for the login rate limit**
- **What I asked:** for a test that `POST /api/auth/login` returns 429 after more than 20 attempts in 15 minutes.
- **How it helped:** the catch was that the limiter is switched off during tests. Code0's fix was to turn the limiter into a `createAuthLimiter()` function with the same limits and the same default skip, so the rest of the suite still runs freely. The new test builds a small app with skipping turned off and checks that attempt 21 gets a 429.
- **What I checked myself:** I read the diff before allowing it and made sure the real limits (20 attempts per 15 minutes) hadn't changed. The API suite went from 41 to 42 tests, all passing, and I ran the auth tests several times in a row to look for flakiness. One weak spot: the test fires all 21 requests at once and assumes the last one is the blocked one. That passes every time here, but counting "20 allowed, 1 blocked" would be safer.
- **Outcome:** kept.

**4. Reviewing the item form**
- **What I asked:** to review `ItemForm.jsx` for simplifications, bugs and accessibility problems, and to explain before changing anything.
- **How it helped:** it stayed read-only as asked. It read the form with its related files (the `Field` helper, `validateItem.js`, the date helpers, the CSS, the tests and the edit modal) and had its PR Reviewer agent check it separately, then gave one combined list. The main findings:
  - A slow save in the edit dialog can close a different item's dialog, because `handleEdit` clears `editing` after the request finishes no matter which item is open now.
  - While adding an item, text typed during the save gets wiped when the form resets.
  - After a failed submit, focus doesn't move to the first invalid field, and field errors aren't announced to screen readers.
  - Required fields aren't marked, the Notes hint isn't linked to its field with `aria-describedby`, and the quick-date buttons sit in a `div` whose `aria-label` has no effect without a role.
  - The client checks are looser than the server's (no quantity cap, no real-date check), and "1 month" is really 30 days.
  - The tests only cover adding, not editing, Cancel or the quick dates.
- **What I checked myself:** Code0 said its findings came from reading the code, not from running the app. I haven't reproduced them in the browser yet. Before fixing any of them, I'd confirm each one in the code and add a test for it.
- **Outcome:** no changes yet. I'm keeping the list as follow-up work, with the edit-dialog bug and the focus handling first.

### What I'd do differently

Code0 was most useful for finding my way around the code, for the rate-limit test, where I had to deal with the limiter being off in tests, and for the form review, which found real issues I hadn't noticed. It wasn't perfect: it left out the error handler in its explanation, and the paging and test code both needed a careful read rather than just clicking Allow. Next time I'd set up the AI provider before starting, and plan my requests around the free daily limit.
