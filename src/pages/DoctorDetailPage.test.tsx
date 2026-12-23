import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import DoctorDetailPage from './DoctorDetailPage';
import i18n from '../i18n';
import { renderWithAuth } from '../test/render';
import * as doctorApi from '../api/doctor';
import * as doctorScheduleApi from '../api/doctorSchedule';

// The clinic time zone is read when the page is first imported, so it has to be fixed before
// the imports run. In December the clinic is one hour ahead of UTC.
vi.hoisted(() => {
  vi.stubEnv('VITE_CLINIC_TIME_ZONE', 'Europe/Podgorica');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-01T09:00:00Z') });
});

vi.mock('../api/doctor');
vi.mock('../api/doctorSchedule');

async function submitMondayHours(start: string, end: string) {
  const user = userEvent.setup();
  renderWithAuth(
    <Routes>
      <Route path="/doctors/:id" element={<DoctorDetailPage />} />
    </Routes>,
    { route: '/doctors/7' },
  );
  await user.click((await screen.findAllByRole('button', { name: i18n.t('doctorDetail.addSchedule') }))[0]);
  await user.type(screen.getByLabelText('Start Hour'), start);
  await user.type(screen.getByLabelText('End Hour'), end);
  await user.click(screen.getByRole('button', { name: 'Save' }));
}

describe('DoctorDetailPage schedule hours', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    void i18n.changeLanguage('en');
    vi.mocked(doctorApi.getDoctorById).mockResolvedValue({
      id: 7,
      firstName: 'Ana',
      lastName: 'Ivic',
      specialization: 'Cardiology',
      email: null,
      phone: null,
    });
    vi.mocked(doctorScheduleApi.getDoctorSchedulesByDoctor).mockResolvedValue([]);
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  it.each([
    ['7', '15', 'Start hour must be between 8 and 19.'],
    ['20', '21', 'Start hour must be between 8 and 19.'],
    ['8', '21', 'End hour must be between 9 and 20.'],
  ])('rejects %s–%s as outside the clinic working hours', async (start, end, message) => {
    await submitMondayHours(start, end);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(doctorScheduleApi.createDoctorSchedule).not.toHaveBeenCalled();
  });

  it('accepts the full working day in clinic time and sends it as UTC hours', async () => {
    await submitMondayHours('8', '20');

    await waitFor(() => expect(doctorScheduleApi.createDoctorSchedule).toHaveBeenCalledTimes(1));
    expect(vi.mocked(doctorScheduleApi.createDoctorSchedule).mock.calls[0][0]).toEqual({
      doctorId: 7,
      dayOfWeek: 'Monday',
      startHour: 7,
      endHour: 19,
    });
  });
});
