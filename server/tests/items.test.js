import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createUser, dateFromToday } from './helpers.js';
import { Item } from '../src/models/Item.js';

let alice;

beforeEach(async () => {
  alice = await createUser({ name: 'Alice' });
});

const milk = () => ({ name: 'Milk', category: 'dairy', quantity: 1, unit: 'L', expiresOn: dateFromToday(2) });

describe('authentication', () => {
  it('requires a token for every item route', async () => {
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/items', () => {
  it('creates an item with defaults and stores it in MongoDB', async () => {
    const res = await alice.post('/api/items', { name: '  Bread ', expiresOn: dateFromToday(1) });

    expect(res.status).toBe(201);
    expect(res.body.item).toMatchObject({
      name: 'Bread',
      category: 'other',
      location: 'fridge',
      quantity: 1,
      unit: 'pcs',
      status: 'active',
      expiresOn: dateFromToday(1),
    });
    expect(res.body.item.owner).toBeUndefined();

    const stored = await Item.findById(res.body.item.id);
    expect(stored.owner.toString()).toBe(alice.user.id);
    expect(stored.expiresOn.toISOString()).toBe(`${dateFromToday(1)}T00:00:00.000Z`);
  });

  it('accepts quantity sent as a numeric string', async () => {
    const res = await alice.post('/api/items', { ...milk(), quantity: '2.5' });
    expect(res.status).toBe(201);
    expect(res.body.item.quantity).toBe(2.5);
  });

  it.each([
    ['missing name', { expiresOn: '2027-01-01' }, 'name'],
    ['impossible date', { name: 'X', expiresOn: '2027-02-31' }, 'expiresOn'],
    ['wrong date format', { name: 'X', expiresOn: '01/02/2027' }, 'expiresOn'],
    ['zero quantity', { name: 'X', expiresOn: '2027-01-01', quantity: 0 }, 'quantity'],
    ['unknown category', { name: 'X', expiresOn: '2027-01-01', category: 'toys' }, 'category'],
    ['status on create', { name: 'X', expiresOn: '2027-01-01', status: 'used' }, 'create'],
  ])('rejects %s', async (_label, body, field) => {
    const res = await alice.post('/api/items', body);
    expect(res.status).toBe(400);
    if (field !== 'create') expect(res.body.error.details.map((d) => d.field)).toContain(field);
    expect(await Item.countDocuments()).toBe(0);
  });

  it('returns 400 for malformed JSON instead of crashing', async () => {
    const res = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${alice.token}`)
      .set('Content-Type', 'application/json')
      .send('{"name": ');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/JSON/);
  });
});

describe('GET /api/items', () => {
  beforeEach(async () => {
    await alice.post('/api/items', { name: 'Yogurt', category: 'dairy', expiresOn: dateFromToday(1) });
    await alice.post('/api/items', { name: 'Bread', category: 'bakery', expiresOn: dateFromToday(-2) });
    await alice.post('/api/items', { name: 'Rice', category: 'pantry', expiresOn: dateFromToday(200) });
    await alice.post('/api/items', { name: 'Spinach', category: 'produce', expiresOn: dateFromToday(3) });
  });

  it('lists active items, soonest expiry first', async () => {
    const res = await alice.get('/api/items');
    expect(res.status).toBe(200);
    expect(res.body.items.map((i) => i.name)).toEqual(['Bread', 'Yogurt', 'Spinach', 'Rice']);
    expect(res.body.total).toBe(4);
  });

  it('filters by the expiring-soon window (today to today + days)', async () => {
    const res = await alice.get(`/api/items?view=expiring&days=3&today=${dateFromToday(0)}`);
    expect(res.body.items.map((i) => i.name)).toEqual(['Yogurt', 'Spinach']);
  });

  it('filters expired items', async () => {
    const res = await alice.get(`/api/items?view=expired&today=${dateFromToday(0)}`);
    expect(res.body.items.map((i) => i.name)).toEqual(['Bread']);
  });

  it('uses the client date for "today" when given', async () => {
    // For a user whose calendar is two days ahead, yogurt (expiring tomorrow) is already past its date.
    const res = await alice.get(`/api/items?view=expired&today=${dateFromToday(2)}`);
    expect(res.body.items.map((i) => i.name)).toEqual(['Bread', 'Yogurt']);
  });

  it('searches by name, case-insensitive, and treats regex characters literally', async () => {
    const found = await alice.get('/api/items?q=SPIN');
    expect(found.body.items.map((i) => i.name)).toEqual(['Spinach']);

    const literal = await alice.get(`/api/items?q=${encodeURIComponent('.*')}`);
    expect(literal.status).toBe(200);
    expect(literal.body.items).toHaveLength(0);
  });

  it('filters by category and paginates', async () => {
    const byCategory = await alice.get('/api/items?category=dairy');
    expect(byCategory.body.items.map((i) => i.name)).toEqual(['Yogurt']);

    const page2 = await alice.get('/api/items?limit=3&page=2');
    expect(page2.body).toMatchObject({ total: 4, page: 2, pages: 2 });
    expect(page2.body.items.map((i) => i.name)).toEqual(['Rice']);
  });

  it('rejects bad query values', async () => {
    expect((await alice.get('/api/items?status=eaten')).status).toBe(400);
    expect((await alice.get('/api/items?limit=1000')).status).toBe(400);
    expect((await alice.get('/api/items?today=yesterday')).status).toBe(400);
  });

  it("never shows another user's items", async () => {
    const bob = await createUser({ name: 'Bob' });
    const res = await bob.get('/api/items?status=all');
    expect(res.body.items).toEqual([]);
  });
});

describe('GET/PATCH/DELETE /api/items/:id', () => {
  let item;

  beforeEach(async () => {
    item = (await alice.post('/api/items', milk())).body.item;
  });

  it('gets a single item', async () => {
    const res = await alice.get(`/api/items/${item.id}`);
    expect(res.status).toBe(200);
    expect(res.body.item.name).toBe('Milk');
  });

  it('returns 400 for an invalid id and 404 for a missing one', async () => {
    expect((await alice.get('/api/items/not-an-id')).status).toBe(400);
    expect((await alice.get('/api/items/64b000000000000000000000')).status).toBe(404);
  });

  it('updates fields and keeps the rest', async () => {
    const res = await alice.patch(`/api/items/${item.id}`, { quantity: 0.5, expiresOn: dateFromToday(4) });
    expect(res.status).toBe(200);
    expect(res.body.item).toMatchObject({ name: 'Milk', quantity: 0.5, expiresOn: dateFromToday(4) });
  });

  it('sets closedAt when an item is used, and clears it when restored', async () => {
    const used = await alice.patch(`/api/items/${item.id}`, { status: 'used' });
    expect(used.body.item.status).toBe('used');
    expect(used.body.item.closedAt).toEqual(expect.any(String));

    const restored = await alice.patch(`/api/items/${item.id}`, { status: 'active' });
    expect(restored.body.item.closedAt).toBeNull();
  });

  it('rejects an empty update and unknown fields', async () => {
    expect((await alice.patch(`/api/items/${item.id}`, {})).status).toBe(400);
    expect((await alice.patch(`/api/items/${item.id}`, { owner: 'someone' })).status).toBe(400);
  });

  it('deletes an item', async () => {
    const res = await alice.del(`/api/items/${item.id}`);
    expect(res.status).toBe(204);
    expect(await Item.findById(item.id)).toBeNull();
  });

  it("treats another user's item as not found for read, update and delete", async () => {
    const bob = await createUser({ name: 'Bob' });
    expect((await bob.get(`/api/items/${item.id}`)).status).toBe(404);
    expect((await bob.patch(`/api/items/${item.id}`, { name: 'Mine now' })).status).toBe(404);
    expect((await bob.del(`/api/items/${item.id}`)).status).toBe(404);

    const stillThere = await Item.findById(item.id);
    expect(stillThere.name).toBe('Milk');
  });
});

describe('GET /api/items/stats', () => {
  it('returns zeros and a null waste rate for a new user', async () => {
    const res = await alice.get('/api/items/stats');
    expect(res.status).toBe(200);
    expect(res.body.stats).toMatchObject({
      active: 0,
      used: 0,
      discarded: 0,
      expired: 0,
      expiringSoon: 0,
      wasteRate: null,
      byCategory: [],
    });
  });

  it('counts by status, expiry window and category', async () => {
    const make = (name, offset, category = 'other') =>
      alice.post('/api/items', { name, category, expiresOn: dateFromToday(offset) });

    await make('A', -1, 'dairy'); // expired
    await make('B', 0, 'dairy'); // expiring today
    await make('C', 3, 'produce'); // edge of the 3-day window
    await make('D', 10, 'produce'); // fine
    const used = (await make('E', 5)).body.item;
    const tossed1 = (await make('F', -4)).body.item;
    const tossed2 = (await make('G', -4)).body.item;
    await alice.patch(`/api/items/${used.id}`, { status: 'used' });
    await alice.patch(`/api/items/${tossed1.id}`, { status: 'discarded' });
    await alice.patch(`/api/items/${tossed2.id}`, { status: 'discarded' });

    // Another user's data must not leak into the numbers.
    const bob = await createUser();
    await bob.post('/api/items', { name: 'Bob item', expiresOn: dateFromToday(-1) });

    const res = await alice.get(`/api/items/stats?days=3&today=${dateFromToday(0)}`);
    expect(res.body.stats).toMatchObject({
      active: 4,
      used: 1,
      discarded: 2,
      expired: 1,
      expiringSoon: 2,
      wasteRate: 67,
      byCategory: [
        { category: 'dairy', count: 2 },
        { category: 'produce', count: 2 },
      ],
    });
  });
});

describe('unknown routes', () => {
  it('returns a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/Route not found/);
  });
});

describe('history (status=closed)', () => {
  it('returns used and discarded items, most recently closed first', async () => {
    const ids = [];
    for (const name of ['Apple', 'Pear', 'Plum']) {
      ids.push((await alice.post('/api/items', { name, expiresOn: dateFromToday(1) })).body.item.id);
    }
    await alice.patch(`/api/items/${ids[0]}`, { status: 'used' });
    await alice.patch(`/api/items/${ids[1]}`, { status: 'discarded' });

    const res = await alice.get('/api/items?status=closed&sort=-closedAt');
    expect(res.body.items.map((i) => i.name)).toEqual(['Pear', 'Apple']);
  });
});
