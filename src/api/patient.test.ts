import { afterEach, describe, expect, it, vi } from 'vitest';
import { deletePatient, getPatients } from './patient';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('patient api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getPatients requests the query service URL', async () => {
    const data = { items: [], totalCount: 0 };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, data));
    vi.stubGlobal('fetch', fetchMock);

    await getPatients(1, 10, 'tok');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://query.test/api/patient?pageNumber=1&pageSize=10',
      { headers: { Authorization: 'Bearer tok' } },
    );
  });

  it('getPatients never calls fetch when the query service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_QUERY_SERVICE_SERVICE_URL', '');

    try {
      await expect(getPatients(1, 10, 'tok')).rejects.toThrow(/VITE_QUERY_SERVICE_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_QUERY_SERVICE_SERVICE_URL', 'http://query.test');
    }
  });

  it('deletePatient requests the command service URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await deletePatient(1, 'tok');

    expect(fetchMock).toHaveBeenCalledWith('http://command.test/api/patient/1', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer tok' },
    });
  });

  it('deletePatient never calls fetch when the command service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_COMMAND_SERVICE_SERVICE_URL', '');

    try {
      await expect(deletePatient(1, 'tok')).rejects.toThrow(/VITE_COMMAND_SERVICE_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_COMMAND_SERVICE_SERVICE_URL', 'http://command.test');
    }
  });
});
