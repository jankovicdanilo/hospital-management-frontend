import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from './DashboardPage';
import { renderWithAuth } from '../test/render';
import { ApiError } from '../api/apiErrors';
import { AuthProvider } from '../context/AuthContext';
import i18n from '../i18n';
import { seedLoggedInUser } from '../test-utils/fakeSession';
import { clinicLocalDateIso, clinicLocalDayStartUtc } from '../utils/appointmentDateTime';
import type { AppointmentListResponseDto } from '../types/appointment';
import * as patientApi from '../api/patient';
import * as doctorApi from '../api/doctor';
import * as procedureApi from '../api/procedure';

vi.mock('../api/patient');
vi.mock('../api/doctor');
vi.mock('../api/procedure');

const getAppointmentsByWeekMock = vi.fn();
vi.mock('../api/appointment', () => ({
  getAppointmentsByWeek: (...args: unknown[]) => getAppointmentsByWeekMock(...args),
}));

// Builds an appointment whose dateTime falls within "today" in the clinic's local day,
// regardless of what VITE_CLINIC_TIME_ZONE happens to be set to for this test run.
function todayAppointment(overrides: Partial<AppointmentListResponseDto> = {}): AppointmentListResponseDto {
  const todayIso = clinicLocalDateIso(new Date());
  const dateTime = new Date(clinicLocalDayStartUtc(todayIso).getTime() + 9 * 3_600_000).toISOString();
  return {
    id: 1,
    doctorId: 7,
    doctorName: 'Dr. Who',
    patientId: 3,
    patientName: 'Jane Doe',
    dateTime,
    duration: '00:30:00',
    status: 'Pending',
    notes: null,
    procedures: [],
    treatment: null,
    totalCost: 0,
    discount: 0,
    ...overrides,
  };
}

function renderDashboard() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <DashboardPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('DashboardPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    void i18n.changeLanguage('en');
    getAppointmentsByWeekMock.mockReset();
    getAppointmentsByWeekMock.mockResolvedValue({ items: [], totalCount: 0 });
    vi.mocked(patientApi.getPatients).mockResolvedValue({ items: [], totalCount: 3 });
    vi.mocked(doctorApi.getDoctors).mockResolvedValue({ items: [], totalCount: 2 });
    vi.mocked(procedureApi.getProcedures).mockResolvedValue({ items: [], totalCount: 5 });
  });

  it('shows a placeholder for every stat while counts are loading', async () => {
    vi.mocked(patientApi.getPatients).mockReturnValue(new Promise(() => {}));
    vi.mocked(doctorApi.getDoctors).mockReturnValue(new Promise(() => {}));
    vi.mocked(procedureApi.getProcedures).mockReturnValue(new Promise(() => {}));

    renderWithAuth(<DashboardPage />);

    expect(await screen.findAllByText('—')).toHaveLength(3);
  });

  it('shows a zero count (the closest thing to an empty state) once loaded with nothing to count', async () => {
    vi.mocked(patientApi.getPatients).mockResolvedValue({ items: [], totalCount: 0 });
    vi.mocked(doctorApi.getDoctors).mockResolvedValue({ items: [], totalCount: 0 });
    vi.mocked(procedureApi.getProcedures).mockResolvedValue({ items: [], totalCount: 0 });

    renderWithAuth(<DashboardPage />);

    await waitFor(() => expect(screen.getAllByText('0')).toHaveLength(3));
  });

  it('shows the backend error message when a count fails to load', async () => {
    vi.mocked(patientApi.getPatients).mockRejectedValue(new ApiError('Something went wrong.', 'UNKNOWN_ERROR', 500));
    vi.mocked(doctorApi.getDoctors).mockResolvedValue({ items: [], totalCount: 0 });
    vi.mocked(procedureApi.getProcedures).mockResolvedValue({ items: [], totalCount: 0 });

    renderWithAuth(<DashboardPage />);

    expect(await screen.findByText('Something went wrong.')).toBeInTheDocument();
  });

  it("shows today's appointments and both quick actions for an admin", async () => {
    seedLoggedInUser('Admin');
    getAppointmentsByWeekMock.mockResolvedValue({ items: [todayAppointment()], totalCount: 1 });
    renderDashboard();

    expect(await screen.findByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('Dr. Who')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /New Appointment/ })).toHaveAttribute('href', '/appointments/new');
    expect(screen.getByRole('link', { name: /Add Patient/ })).toHaveAttribute('href', '/patients/new');

    // Admin sees every doctor's appointments, so no doctor filter is sent.
    expect(getAppointmentsByWeekMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      expect.any(String),
      undefined,
    );
  });

  it('links each appointment row to its detail page', async () => {
    seedLoggedInUser('Admin');
    getAppointmentsByWeekMock.mockResolvedValue({ items: [todayAppointment({ id: 55 })], totalCount: 1 });
    renderDashboard();

    const row = await screen.findByText('Jane Doe');
    expect(row.closest('a')).toHaveAttribute('href', '/appointments/55');
  });

  it('shows a clear empty state when there are no appointments today', async () => {
    seedLoggedInUser('Admin');
    renderDashboard();

    expect(await screen.findByText('No appointments scheduled for today.')).toBeInTheDocument();
  });

  it("only requests the doctor's own appointments for a Doctor role", async () => {
    seedLoggedInUser('Doctor', 'doc', 42);
    getAppointmentsByWeekMock.mockResolvedValue({ items: [todayAppointment({ doctorId: 42 })], totalCount: 1 });
    renderDashboard();

    await waitFor(() => expect(getAppointmentsByWeekMock).toHaveBeenCalled());
    expect(getAppointmentsByWeekMock.mock.calls[0][3]).toBe(42);
  });

  it('hides the appointments section and the New Appointment action for a Manager', () => {
    seedLoggedInUser('Manager');
    renderDashboard();

    expect(screen.queryByText("Today's Appointments")).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /New Appointment/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Add Patient/ })).toBeInTheDocument();
    expect(getAppointmentsByWeekMock).not.toHaveBeenCalled();
  });

  it('hides the appointments section for a Doctor account not linked to a doctor record', () => {
    seedLoggedInUser('Doctor', 'unlinked', null);
    renderDashboard();

    expect(screen.queryByText("Today's Appointments")).not.toBeInTheDocument();
    expect(getAppointmentsByWeekMock).not.toHaveBeenCalled();
    // Still allowed to use appointments once linked, so the shortcut stays visible.
    expect(screen.getByRole('link', { name: /New Appointment/ })).toBeInTheDocument();
  });
});
