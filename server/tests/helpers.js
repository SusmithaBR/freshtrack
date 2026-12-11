import request from 'supertest';
import { createApp } from '../src/app.js';

export const app = createApp();

let counter = 0;

/** Registers a fresh user and returns a supertest agent-like helper with the token attached. */
export async function createUser(overrides = {}) {
  counter += 1;
  const body = {
    name: 'Test User',
    email: `user${counter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`Could not create user: ${JSON.stringify(res.body)}`);

  const auth = (req) => req.set('Authorization', `Bearer ${res.body.token}`);
  return {
    user: res.body.user,
    token: res.body.token,
    get: (url) => auth(request(app).get(url)),
    post: (url, data) => auth(request(app).post(url)).send(data),
    patch: (url, data) => auth(request(app).patch(url)).send(data),
    del: (url) => auth(request(app).delete(url)),
  };
}

/** YYYY-MM-DD for today (UTC) plus an offset in days. */
export function dateFromToday(offset) {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
  return d.toISOString().slice(0, 10);
}
