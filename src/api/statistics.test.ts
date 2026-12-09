import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDoctorsLoad } from './statistics';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('getDoctorsLoad', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds the request against the statistics service with the date range and token', async () => {
    const data = [{ doctorId: 1, doctorName: 'Dr. Smith', appointmentCount: 5 }];
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, data));
    vi.stubGlobal('fetch', fetchMock);

    const result = await getDoctorsLoad('2026-01-01', '2026-12-31', 'tok');

    expect(result).toEqual(data);
    expect(fetchMock).toHaveBeenCalledWith(
      'http://statistics.test/api/statistics/doctors/load?from=2026-01-01&to=2026-12-31',
      { headers: { Authorization: 'Bearer tok' } },
    );
  });

  it('maps a 502 upstream failure to the backend message and errorCode', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(502, { message: 'Upstream service unavailable.', errorCode: 'UPSTREAM_FAILURE' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getDoctorsLoad('2026-01-01', '2026-12-31', 'tok')).rejects.toMatchObject({
      message: 'Upstream service unavailable.',
      errorCode: 'UPSTREAM_FAILURE',
      status: 502,
    });
  });

  it('never calls fetch, and never builds an "undefined…" URL, when the statistics service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_STATISTICS_SERVICE_URL', '');

    try {
      await expect(getDoctorsLoad('2026-01-01', '2026-12-31', 'tok')).rejects.toThrow(/VITE_STATISTICS_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_STATISTICS_SERVICE_URL', 'http://statistics.test');
    }
  });
});
