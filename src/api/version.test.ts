import { afterEach, describe, expect, it, vi } from 'vitest';
import { getVersion } from './version';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('getVersion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests GET /version against the auth service URL', async () => {
    const info = { service: 'auth', version: '1.0.0', build: 'abc' };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, info));
    vi.stubGlobal('fetch', fetchMock);

    const result = await getVersion();

    expect(result).toEqual(info);
    expect(fetchMock).toHaveBeenCalledWith('http://auth.test/version');
  });

  it('never calls fetch when the auth service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_AUTH_SERVICE_URL', '');

    try {
      await expect(getVersion()).rejects.toThrow(/VITE_AUTH_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_AUTH_SERVICE_URL', 'http://auth.test');
    }
  });
});
