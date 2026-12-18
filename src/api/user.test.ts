import { afterEach, describe, expect, it, vi } from 'vitest';
import { getUsers } from './user';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('getUsers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests the user list against the auth service URL with a Bearer token', async () => {
    const users = [{ id: 1, username: 'carol', email: 'c@b.com', role: 'Manager', doctorId: null, createdAt: '2026-01-01' }];
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, users));
    vi.stubGlobal('fetch', fetchMock);

    const result = await getUsers('tok');

    expect(result).toEqual(users);
    expect(fetchMock).toHaveBeenCalledWith('http://auth.test/api/auth', { headers: { Authorization: 'Bearer tok' } });
  });

  it('never calls fetch when the auth service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_AUTH_SERVICE_URL', '');

    try {
      await expect(getUsers('tok')).rejects.toThrow(/VITE_AUTH_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_AUTH_SERVICE_URL', 'http://auth.test');
    }
  });
});
