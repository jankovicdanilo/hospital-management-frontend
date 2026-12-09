import { afterEach, describe, expect, it, vi } from 'vitest';
import { loginRequest } from './auth';
import { ApiError } from './apiErrors';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('loginRequest', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the logged-in user on success', async () => {
    const user = { username: 'alice', email: 'a@b.com', role: 'Admin', doctorId: null, token: 't' };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, user));
    vi.stubGlobal('fetch', fetchMock);

    const result = await loginRequest({ username: 'alice', password: 'secret' });

    expect(result).toEqual(user);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://auth.test/api/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('maps a failed login to the backend message and errorCode', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(401, { message: 'Invalid username or password.', errorCode: 'INVALID_CREDENTIALS' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(loginRequest({ username: 'alice', password: 'wrong' })).rejects.toMatchObject({
      message: 'Invalid username or password.',
      errorCode: 'INVALID_CREDENTIALS',
    });
  });

  it('falls back to a generic error when the failure body is not valid JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('<html>error</html>', { status: 502 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(loginRequest({ username: 'alice', password: 'secret' })).rejects.toBeInstanceOf(ApiError);
  });

  it('never calls fetch when the auth service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_AUTH_SERVICE_URL', '');

    try {
      await expect(loginRequest({ username: 'alice', password: 'secret' })).rejects.toThrow(/VITE_AUTH_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_AUTH_SERVICE_URL', 'http://auth.test');
    }
  });
});
