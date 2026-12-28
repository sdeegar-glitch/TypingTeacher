import { describe, it, expect, vi, beforeEach } from 'vitest';
import { adminFetch, storeSession, getAdminToken, SESSION_ENDED_EVENT } from './session';

const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

describe('adminFetch', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

  it('renews once for simultaneous 401s and retries with the new token', async () => {
    storeSession('old', 'r1');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      if (String(url).endsWith('/auth/refresh')) return reply(200, { accessToken: 'new', refreshToken: 'r2' });
      return reply(new Headers(init?.headers).get('Authorization') === 'Bearer new' ? 200 : 401);
    });
    const [a, b] = await Promise.all([adminFetch('/x'), adminFetch('/y')]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(fetchMock.mock.calls.filter(c => String(c[0]).endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('ends the session when it cannot be renewed', async () => {
    storeSession('old', 'r1');
    const ended = vi.fn();
    window.addEventListener(SESSION_ENDED_EVENT, ended);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => reply(401));
    await adminFetch('/x');
    expect(ended).toHaveBeenCalled();
    expect(getAdminToken()).toBeNull();
    window.removeEventListener(SESSION_ENDED_EVENT, ended);
  });

  it('keeps the session when the server is unavailable', async () => {
    storeSession('old', 'r1');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async url =>
      reply(String(url).endsWith('/auth/refresh') ? 503 : 401));
    await adminFetch('/x');
    expect(getAdminToken()).toBe('old');
  });
});
