import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import AppointmentFormPage from './AppointmentFormPage';
import i18n from '../i18n';
import { makeUser } from '../test/fixtures';
import { renderWithAuth } from '../test/render';
import type { AppointmentResponseDto, TimeSlotDto } from '../types/appointment';
import * as appointmentApi from '../api/appointment';
import * as doctorScheduleApi from '../api/doctorSchedule';
import * as patientApi from '../api/patient';
import * as procedureApi from '../api/procedure';

// The page reads the clinic time zone and today's date when it is first imported, so both
// have to be fixed before the imports run. In December the clinic is one hour ahead of UTC.
vi.hoisted(() => {
  vi.stubEnv('VITE_CLINIC_TIME_ZONE', 'Europe/Podgorica');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-01T09:00:00Z') });
});

vi.mock('../api/appointment');
vi.mock('../api/doctor');
vi.mock('../api/doctorSchedule');
vi.mock('../api/patient');
vi.mock('../api/procedure');

const DOCTOR_ID = 7;
const HALF_HOUR_MS = 30 * 60_000;

/** The API's 30-minute slots for Tuesday 15 Dec 2026 between two UTC times, minus the given booked starts. */
function halfHourSlots(from: string, to: string, booked: string[] = []): TimeSlotDto[] {
  const slots: TimeSlotDto[] = [];
  const end = new Date(`2026-12-15T${to}:00Z`).getTime();
  for (let start = new Date(`2026-12-15T${from}:00Z`).getTime(); start < end; start += HALF_HOUR_MS) {
    const startIso = new Date(start).toISOString();
    if (!booked.includes(startIso.slice(11, 16))) {
      slots.push({ start: startIso, end: new Date(start + HALF_HOUR_MS).toISOString() });
    }
  }
  return slots;
}

function mockFreeSlots(slots: TimeSlotDto[]) {
  vi.mocked(appointmentApi.getFreeSlots).mockImplementation((_doctorId, date) =>
    Promise.resolve(date === '2026-12-15' ? slots : []),
  );
}

function renderForm(route = '/appointments/new') {
  return renderWithAuth(
    <Routes>
      <Route path="/appointments/new" element={<AppointmentFormPage />} />
      <Route path="/appointments/:id/edit" element={<AppointmentFormPage />} />
      <Route path="*" element={<p>Left the form</p>} />
    </Routes>,
    { user: makeUser({ role: 'Doctor', doctorId: DOCTOR_ID }), route },
  );
}

async function pickDate(user: ReturnType<typeof userEvent.setup>) {
  const dateButton = await screen.findByLabelText('Date');
  await waitFor(() => expect(dateButton).toBeEnabled());
  await user.click(dateButton);
  await user.click(screen.getByRole('button', { name: '15' }));
}

function slotLabels(): (string | null)[] {
  return screen.getAllByRole('button', { name: /^\d{2}:\d{2}–\d{2}:\d{2}$/ }).map((b) => b.textContent);
}

describe('AppointmentFormPage free slots', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    void i18n.changeLanguage('en');
    vi.mocked(procedureApi.getProcedures).mockResolvedValue({ items: [], totalCount: 0 });
    vi.mocked(patientApi.getPopularPatients).mockResolvedValue([
      { id: 3, name: 'Jane', lastName: 'Doe', email: null, phone: null },
    ] as unknown as Awaited<ReturnType<typeof patientApi.getPopularPatients>>);
    // 08:00–18:00 in the clinic.
    vi.mocked(doctorScheduleApi.getDoctorSchedulesByDoctor).mockResolvedValue([
      { id: 1, doctorId: DOCTOR_ID, dayOfWeek: 'Tuesday', startHour: 7, endHour: 17 },
    ]);
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  it('offers every 30-minute slot of the working day in clinic time', async () => {
    mockFreeSlots(halfHourSlots('07:00', '17:00'));
    const user = userEvent.setup();
    renderForm();
    await pickDate(user);

    await screen.findByRole('button', { name: '08:00–08:30' });
    const labels = slotLabels();
    expect(labels).toHaveLength(20);
    expect(labels[1]).toBe('08:30–09:00');
    expect(labels[19]).toBe('17:30–18:00');
  });

  it('books a duration that spans several adjacent free slots', async () => {
    mockFreeSlots(halfHourSlots('07:00', '17:00'));
    vi.mocked(appointmentApi.createAppointment).mockResolvedValue({
      id: 99,
      dateTime: '2026-12-15T07:30:00Z',
      duration: '01:30:00',
      status: 'Pending',
      notes: null,
      doctor: null,
      patient: null,
    });
    const user = userEvent.setup();
    renderForm();
    await pickDate(user);
    await user.click(await screen.findByRole('button', { name: '08:30–09:00' }));
    expect(screen.getByLabelText('min')).toHaveValue(30);
    await user.clear(screen.getByLabelText('hr'));
    await user.type(screen.getByLabelText('hr'), '1');
    await user.click(screen.getByLabelText('Patient'));
    await user.click(await screen.findByRole('button', { name: 'Jane Doe' }));
    await user.click(document.querySelector<HTMLButtonElement>('button[type="submit"]')!);

    await waitFor(() => expect(appointmentApi.createAppointment).toHaveBeenCalledTimes(1));
    expect(vi.mocked(appointmentApi.createAppointment).mock.calls[0][0]).toMatchObject({
      doctorId: DOCTOR_ID,
      patientId: 3,
      dateTime: '2026-12-15T07:30:00.000Z',
      duration: '01:30:00',
    });
  });

  it('rejects a duration that runs into a booked slot', async () => {
    mockFreeSlots(halfHourSlots('07:00', '17:00', ['08:00']));
    const user = userEvent.setup();
    renderForm();
    await pickDate(user);
    await user.click(await screen.findByRole('button', { name: '08:30–09:00' }));
    expect(slotLabels()).not.toContain('09:00–09:30');
    await user.clear(screen.getByLabelText('hr'));
    await user.type(screen.getByLabelText('hr'), '1');
    await user.click(document.querySelector<HTMLButtonElement>('button[type="submit"]')!);

    expect(await screen.findByText(i18n.t('appointmentForm.durationOverlap'))).toBeInTheDocument();
    expect(appointmentApi.createAppointment).not.toHaveBeenCalled();
  });

  it("keeps the edited appointment's own slot selectable, in time order", async () => {
    mockFreeSlots(halfHourSlots('07:00', '10:00', ['08:00', '08:30']));
    const appointment: AppointmentResponseDto = {
      id: 5,
      dateTime: '2026-12-15T08:00:00Z',
      duration: '01:00:00',
      status: 'Pending',
      notes: null,
      doctor: { id: DOCTOR_ID, firstName: 'Ana', lastName: 'Ivic', specialization: null, email: null, phone: null },
      patient: { id: 3, name: 'Jane', lastName: 'Doe', email: null, phone: null, dateOfBirth: '1990-05-14' },
      procedures: [],
      treatment: null,
      totalCost: 0,
      discount: 0,
    };
    vi.mocked(appointmentApi.getAppointmentById).mockResolvedValue(appointment);
    renderForm('/appointments/5/edit');

    await screen.findByRole('button', { name: '08:00–08:30' });
    expect(slotLabels()).toEqual([
      '08:00–08:30',
      '08:30–09:00',
      '09:00–10:00',
      '10:00–10:30',
      '10:30–11:00',
    ]);
    expect(screen.getByLabelText('hr')).toHaveValue(1);
  });
});
