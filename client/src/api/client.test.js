import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, setUnauthorizedHandler, tokenStore } from './client.js';

function mockFetch(status, body) {
  const text = body === undefined ? '' : JSON.stringify(body);
  globalThis.fetch = vi.fn().mockResolvedValue(new Response(status === 204 ? null : text, { status }));
}

afterEach(() => {
  vi.restoreAllMocks();
  tokenStore.clear();
});

describe('apiRequest', () => {
  it('returns parsed JSON and sends the token and query string', async () => {
    tokenStore.set('abc');
    mockFetch(200, { ok: true });

    const data = await apiRequest('/items', { query: { q: 'milk', category: '', page: 2 } });

    expect(data).toEqual({ ok: true });
    const [url, options] = fetch.mock.calls[0];
    expect(url.search).toBe('?q=milk&page=2');
    expect(options.headers.Authorization).toBe('Bearer abc');
  });

  it('turns API errors into ApiError with field details', async () => {
    mockFetch(400, { error: { message: 'Name is required', details: [{ field: 'name', message: 'Name is required' }] } });

    const err = await apiRequest('/items', { method: 'POST', body: {} }).catch((e) => e);

    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.fieldErrors()).toEqual({ name: 'Name is required' });
  });

  it('gives a friendly message when a proxy returns a 5xx without JSON (API down)', async () => {
    mockFetch(500);
    const err = await apiRequest('/auth/login').catch((e) => e);
    expect(err.message).toMatch(/isn't responding/);
  });

  it('gives a friendly message when the network request fails', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const err = await apiRequest('/items').catch((e) => e);
    expect(err.status).toBe(0);
    expect(err.message).toMatch(/Can't reach the server/);
  });

  it('calls the unauthorized handler on 401 when logged in', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    tokenStore.set('expired');
    mockFetch(401, { error: { message: 'Your session has expired' } });

    await apiRequest('/items').catch(() => {});
    expect(handler).toHaveBeenCalledOnce();
  });

  it('returns null for 204 No Content', async () => {
    mockFetch(204);
    expect(await apiRequest('/items/1', { method: 'DELETE' })).toBeNull();
  });
});
