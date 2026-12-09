import { afterEach, describe, expect, it, vi } from 'vitest';
import { deleteDoctorSchedule, getDoctorSchedulesByDoctor } from './doctorSchedule';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('doctorSchedule api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('getDoctorSchedulesByDoctor requests the query service URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, []));
    vi.stubGlobal('fetch', fetchMock);

    await getDoctorSchedulesByDoctor(1, 'tok');

    expect(fetchMock).toHaveBeenCalledWith('http://query.test/api/doctorschedule/doctor/1', {
      headers: { Authorization: 'Bearer tok' },
    });
  });

  it('getDoctorSchedulesByDoctor never calls fetch when the query service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_QUERY_SERVICE_SERVICE_URL', '');

    try {
      await expect(getDoctorSchedulesByDoctor(1, 'tok')).rejects.toThrow(/VITE_QUERY_SERVICE_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_QUERY_SERVICE_SERVICE_URL', 'http://query.test');
    }
  });

  it('deleteDoctorSchedule requests the command service URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await deleteDoctorSchedule(1, 'tok');

    expect(fetchMock).toHaveBeenCalledWith('http://command.test/api/doctorschedule/1', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer tok' },
    });
  });

  it('deleteDoctorSchedule never calls fetch when the command service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_COMMAND_SERVICE_SERVICE_URL', '');

    try {
      await expect(deleteDoctorSchedule(1, 'tok')).rejects.toThrow(/VITE_COMMAND_SERVICE_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_COMMAND_SERVICE_SERVICE_URL', 'http://command.test');
    }
  });
});
