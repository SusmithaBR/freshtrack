import { describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import express from 'express';
import { app, createUser } from './helpers.js';
import { User } from '../src/models/User.js';
import { createAuthLimiter } from '../src/routes/auth.routes.js';
import { login } from '../src/controllers/auth.controller.js';
import { validate } from '../src/middleware/validate.js';
import { loginSchema } from '../src/validators/auth.validators.js';

describe('POST /api/auth/register', () => {
  it('creates a user, hashes the password and returns a token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com ', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
    expect(res.body.user.password).toBeUndefined();

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+password');
    expect(stored.password).not.toBe('password123');
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  it('rejects a duplicate email with 409', async () => {
    await createUser({ email: 'dup@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'DUP@example.com', password: 'password123' });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already exists/);
  });

  it('returns field-level errors for invalid input', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('rejects unknown fields', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'a@example.com', password: 'password123', role: 'admin' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with the right password', async () => {
    await createUser({ email: 'login@example.com', password: 'correct-horse' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'correct-horse' });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('login@example.com');
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    await createUser({ email: 'login2@example.com' });
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login2@example.com', password: 'nope-nope' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'nope-nope' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });
});

describe('POST /api/auth/login rate limiting', () => {
  it('returns 429 after more than 20 attempts within 15 minutes', async () => {
    await createUser({ email: 'ratelimit@example.com', password: 'correct-horse' });

    // The app's own limiter is skipped in tests (see auth.routes.js), so mount a
    // one-off app with the same limiter factory but skipping disabled.
    const limitedApp = express();
    limitedApp.use(express.json());
    limitedApp.post(
      '/api/auth/login',
      createAuthLimiter({ skip: () => false }),
      validate({ body: loginSchema }),
      login,
    );

    const attempts = [];
    for (let i = 0; i < 21; i += 1) {
      attempts.push(
        request(limitedApp)
          .post('/api/auth/login')
          .send({ email: 'ratelimit@example.com', password: 'correct-horse' }),
      );
    }
    const results = await Promise.all(attempts);

    expect(results.slice(0, 20).every((res) => res.status === 200)).toBe(true);
    expect(results[20].status).toBe(429);
    expect(results[20].body.error.message).toMatch(/Too many attempts/);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const u = await createUser({ name: 'Me' });
    const res = await u.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Me');
  });

  it('rejects missing, malformed and expired tokens', async () => {
    const missing = await request(app).get('/api/auth/me');
    const malformed = await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc');
    const expired = jwt.sign({ sub: 'x', exp: Math.floor(Date.now() / 1000) - 10 }, 'test-secret');
    const expiredRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);

    expect(missing.status).toBe(401);
    expect(malformed.status).toBe(401);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.message).toMatch(/expired/);
  });

  it('rejects a token for a deleted account', async () => {
    const u = await createUser();
    await User.deleteMany({});
    const res = await u.get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
