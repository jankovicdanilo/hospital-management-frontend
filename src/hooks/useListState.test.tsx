import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useNavigate } from 'react-router-dom';
import i18n from '../i18n';
import DoctorsPage from '../pages/DoctorsPage';
import DoctorDetailPage from '../pages/DoctorDetailPage';
import DoctorFormPage from '../pages/DoctorFormPage';
import PatientsPage from '../pages/PatientsPage';
import PatientDetailPage from '../pages/PatientDetailPage';
import ProceduresPage from '../pages/ProceduresPage';
import ProcedureFormPage from '../pages/ProcedureFormPage';
import UsersPage from '../pages/UsersPage';
import UserFormPage from '../pages/UserFormPage';
import { renderWithAuth } from '../test/render';
import * as appointmentApi from '../api/appointment';
import * as doctorApi from '../api/doctor';
import * as doctorScheduleApi from '../api/doctorSchedule';
import * as patientApi from '../api/patient';
import * as procedureApi from '../api/procedure';
import * as userApi from '../api/user';
import type { UserDto } from '../types/user';

vi.mock('../api/appointment');
vi.mock('../api/doctor');
vi.mock('../api/doctorSchedule');
vi.mock('../api/patient');
vi.mock('../api/procedure');
vi.mock('../api/user');

const TOTAL = 15;
const doctor = { id: 1, firstName: 'Greg', lastName: 'House', specialization: 'Diagnostics', email: 'h@example.com', phone: null };
const patient = { id: 1, name: 'Jane', lastName: 'Doe', email: 'j@example.com', phone: null, dateOfBirth: '1990-05-14' };
// The users list is paged in the browser, 8 per page, so 20 users make three pages.
const users: UserDto[] = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  username: `user${i + 1}`,
  email: `user${i + 1}@example.com`,
  role: 'Manager',
  doctorId: null,
  createdAt: '2026-01-01',
}));
const procedure = { id: 1, name: 'Cleaning', price: 50 };

function BrowserBack() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Browser back
    </button>
  );
}

function renderApp(route: string) {
  renderWithAuth(
    <>
      <BrowserBack />
      <Routes>
        <Route path="/doctors" element={<DoctorsPage />} />
        <Route path="/doctors/:id" element={<DoctorDetailPage />} />
        <Route path="/doctors/:id/edit" element={<DoctorFormPage />} />
        <Route path="/patients" element={<PatientsPage />} />
        <Route path="/patients/:id/history" element={<PatientDetailPage />} />
        <Route path="/procedures" element={<ProceduresPage />} />
        <Route path="/procedures/:id/edit" element={<ProcedureFormPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/users/:id/edit" element={<UserFormPage />} />
      </Routes>
    </>,
    { route },
  );
  return userEvent.setup();
}

/** Longer than the search box's debounce, which must not send a restored list back to page 1. */
async function waitPastDebounce() {
  await new Promise((resolve) => setTimeout(resolve, 400));
}

describe('returning to a list page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    void i18n.changeLanguage('en');
    vi.mocked(doctorApi.getDoctors).mockResolvedValue({ items: [doctor], totalCount: TOTAL });
    vi.mocked(doctorApi.getDoctorById).mockResolvedValue(doctor);
    vi.mocked(doctorScheduleApi.getDoctorSchedulesByDoctor).mockResolvedValue([]);
    vi.mocked(patientApi.getPatients).mockResolvedValue({ items: [patient], totalCount: TOTAL });
    vi.mocked(patientApi.getPatientById).mockResolvedValue(patient);
    vi.mocked(appointmentApi.getAppointmentsByPatient).mockResolvedValue({ items: [], totalCount: 0 });
    vi.mocked(procedureApi.getProcedures).mockResolvedValue({ items: [procedure], totalCount: TOTAL });
    vi.mocked(procedureApi.getProcedureById).mockResolvedValue(procedure);
    vi.mocked(userApi.getUsers).mockResolvedValue(users);
  });

  const cases = [
    { list: '/doctors', open: 'View', back: /Back to/, fetchList: () => vi.mocked(doctorApi.getDoctors) },
    { list: '/doctors', open: 'Edit', back: 'Cancel', fetchList: () => vi.mocked(doctorApi.getDoctors) },
    { list: '/patients', open: 'History', back: /Back to/, fetchList: () => vi.mocked(patientApi.getPatients) },
    { list: '/procedures', open: 'Edit', back: 'Cancel', fetchList: () => vi.mocked(procedureApi.getProcedures) },
  ];

  it.each(cases.flatMap((c) => [{ ...c, via: 'link' }, { ...c, via: 'browser back' }]))(
    '$list: $open then $via returns to page 3',
    async ({ list, open, back, fetchList, via }) => {
      const user = renderApp(list);
      await user.click(await screen.findByRole('button', { name: '3' }));
      await user.click(await screen.findByRole('link', { name: open }));
      const backLink = await screen.findByRole('link', { name: back });
      fetchList().mockClear();

      await user.click(via === 'link' ? backLink : screen.getByRole('button', { name: 'Browser back' }));
      expect(await screen.findByText('11–15 of 15')).toBeInTheDocument();
      await waitPastDebounce();

      expect(fetchList().mock.calls.map((call) => call[0])).toEqual([3]);
    },
  );

  it('returns to page 3 after saving an edit', async () => {
    const user = renderApp('/procedures');
    await user.click(await screen.findByRole('button', { name: '3' }));
    await user.click(await screen.findByRole('link', { name: 'Edit' }));
    await screen.findByDisplayValue('Cleaning');
    await user.click(document.querySelector<HTMLButtonElement>('button[type="submit"]')!);

    expect(await screen.findByText('11–15 of 15')).toBeInTheDocument();
    expect(procedureApi.updateProcedure).toHaveBeenCalledTimes(1);
  });

  it('restores the search together with the page, and a new search starts at page 1', async () => {
    const user = renderApp('/doctors');
    await user.type(await screen.findByRole('textbox'), 'house');
    await waitFor(() => expect(vi.mocked(doctorApi.getDoctors).mock.lastCall?.[3]).toBe('house'));
    await user.click(await screen.findByRole('button', { name: '3' }));
    await user.click(await screen.findByRole('link', { name: 'View' }));
    await user.click(await screen.findByRole('link', { name: /Back to/ }));

    expect(await screen.findByText('11–15 of 15')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('house');
    expect(vi.mocked(doctorApi.getDoctors).mock.lastCall?.slice(0, 1)).toEqual([3]);
    expect(vi.mocked(doctorApi.getDoctors).mock.lastCall?.[3]).toBe('house');

    await user.type(screen.getByRole('textbox'), 's');
    await waitFor(() => expect(vi.mocked(doctorApi.getDoctors).mock.lastCall?.[3]).toBe('houses'));
    expect(vi.mocked(doctorApi.getDoctors).mock.lastCall?.[0]).toBe(1);
  });

  it.each(['Cancel', 'Browser back'])('/users: Edit then %s returns to page 3', async (back) => {
    const user = renderApp('/users');
    await user.click(await screen.findByRole('button', { name: '3' }));
    await user.click((await screen.findAllByRole('link', { name: 'Edit' }))[0]);
    await screen.findByDisplayValue('user17');
    await user.click(screen.getByText(back));
    expect(await screen.findByText('user17')).toBeInTheDocument();
    await waitPastDebounce();

    expect(screen.getByText('17–20 of 20')).toBeInTheDocument();
  });

  it('/users: saving a role change returns to page 3 and still shows the next-login notice', async () => {
    const user = renderApp('/users');
    await user.click(await screen.findByRole('button', { name: '3' }));
    await user.click((await screen.findAllByRole('link', { name: 'Edit' }))[0]);
    await screen.findByDisplayValue('user17');
    await user.selectOptions(screen.getByRole('combobox'), 'Admin');
    await user.click(document.querySelector<HTMLButtonElement>('button[type="submit"]')!);

    expect(await screen.findByText('17–20 of 20')).toBeInTheDocument();
    expect(screen.getByText(i18n.t('users.appliesNextLoginNotice'))).toBeInTheDocument();
  });

  it('/users: deleting the last row of the last page goes to the page before it', async () => {
    vi.mocked(userApi.getUsers).mockResolvedValue(users.slice(0, 17));
    const user = renderApp('/users');
    await user.click(await screen.findByRole('button', { name: '3' }));
    vi.mocked(userApi.getUsers).mockResolvedValue(users.slice(0, 16));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await user.click(screen.getAllByRole('button', { name: 'Delete' })[1]);

    expect(await screen.findByText('9–16 of 16')).toBeInTheDocument();
    expect(await screen.findByText('user16')).toBeInTheDocument();
  });

  it('falls back to the last page when the remembered one no longer exists', async () => {
    const user = renderApp('/procedures');
    vi.mocked(procedureApi.getProcedures).mockImplementation((page) =>
      Promise.resolve(page > 2 ? { items: [], totalCount: 10 } : { items: [procedure], totalCount: 10 }),
    );
    await user.click(await screen.findByRole('button', { name: '3' }));

    expect(await screen.findByText('6–10 of 10')).toBeInTheDocument();
    expect(await screen.findByText('Cleaning')).toBeInTheDocument();
  });
});
