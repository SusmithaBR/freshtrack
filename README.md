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

**API tests (41)** run against a real MongoDB started in memory, so queries, indexes and the aggregation pipeline are tested for real rather than mocked. They cover:

- registration, hashing, duplicate emails (including different letter case), unknown fields, login with wrong password vs unknown email giving the same answer, missing, malformed and expired tokens, tokens for deleted accounts
- creating items with defaults and checking what was written to MongoDB, rejecting impossible dates like `2027-02-31`, zero quantities, unknown categories, malformed JSON
- list ordering, the expiring and expired windows, the client-supplied `today`, case-insensitive search that treats regex characters literally, category filter, pagination, invalid query values
- updates, `closedAt` being set and cleared, empty and unknown-field updates, delete
- one user never seeing, editing or deleting another user's items, and their items never leaking into another user's stats
- the stats numbers on a known data set, and the empty case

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
- The UI loads up to 100 items per view. The API supports paging, but there are no paging controls in the UI.
- The login rate limit is kept in memory, so it resets on restart and isn't shared between multiple server instances.
- Deleting an item asks for confirmation but can't be undone (marking used or tossed can).
- Demo mode needs a one-time ~600 MB download and keeps nothing after you stop it.

## AI development experience: Code0

<!--
  Fill this section in yourself after using the Code0 VS Code extension.
  Describe what you actually did. Keep 3 to 5 entries and delete this comment.
-->

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) during development. _Write two or three sentences on how you used it overall: which parts of the app, what kind of prompts, and where you chose not to rely on it._

### Tasks where I used Code0

**1. _Task title_**
- **What I asked Code0:** _..._
- **How it helped:** _..._
- **What I checked myself:** _..._
- **Outcome:** _..._

**2. _Task title_**
- **What I asked Code0:** _..._
- **How it helped:** _..._
- **What I checked myself:** _..._
- **Outcome:** _..._

**3. _Task title_**
- **What I asked Code0:** _..._
- **How it helped:** _..._
- **What I checked myself:** _..._
- **Outcome:** _..._

### What I'd do differently

_A few lines on where Code0 was most useful, where it got things wrong, and how you caught that._
