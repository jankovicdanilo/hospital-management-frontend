import { afterEach, describe, expect, it, vi } from 'vitest';
import { getAppointmentById } from './appointment';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('getAppointmentById', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests the appointment against the appointment service URL', async () => {
    const appt = { id: 1, dateTime: '2026-01-01T10:00:00Z', duration: '00:30:00', status: 'Pending', notes: null, doctor: null, patient: null, procedures: [], treatment: null, totalCost: 0, discount: 0 };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, appt));
    vi.stubGlobal('fetch', fetchMock);

    const result = await getAppointmentById(1, 'tok');

    expect(result).toEqual(appt);
    expect(fetchMock).toHaveBeenCalledWith('http://appointment.test/api/appointment/1', {
      headers: { Authorization: 'Bearer tok' },
    });
  });

  it('never calls fetch when the appointment service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_APPOINTMENT_SERVICE_URL', '');

    try {
      await expect(getAppointmentById(1, 'tok')).rejects.toThrow(/VITE_APPOINTMENT_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_APPOINTMENT_SERVICE_URL', 'http://appointment.test');
    }
  });
});
