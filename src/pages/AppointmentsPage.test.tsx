import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, waitForElementToBeRemoved } from '@testing-library/react';
import AppointmentsPage from './AppointmentsPage';
import { renderWithAuth } from '../test/render';
import { ApiError } from '../api/apiErrors';
import * as appointmentApi from '../api/appointment';
import * as doctorApi from '../api/doctor';
import * as procedureApi from '../api/procedure';

vi.mock('../api/appointment');
vi.mock('../api/doctor');
vi.mock('../api/procedure');

function stubFilterLists() {
  vi.mocked(doctorApi.getDoctors).mockResolvedValue({ items: [], totalCount: 0 });
  vi.mocked(procedureApi.getProcedures).mockResolvedValue({ items: [], totalCount: 0 });
}

describe('AppointmentsPage', () => {
  it('shows a loading state while the week is being fetched', async () => {
    stubFilterLists();
    vi.mocked(appointmentApi.getAppointmentsByWeek).mockReturnValue(new Promise(() => {}));

    renderWithAuth(<AppointmentsPage />);

    expect(await screen.findByText('Loading appointments…')).toBeInTheDocument();
  });

  it('shows an empty grid when there are no appointments this week', async () => {
    stubFilterLists();
    vi.mocked(appointmentApi.getAppointmentsByWeek).mockResolvedValue({ items: [], totalCount: 0 });

    const { container } = renderWithAuth(<AppointmentsPage />);

    await waitForElementToBeRemoved(() => screen.queryByText('Loading appointments…'));
    // Appointment and group blocks are the only elements in the grid carrying a `title`
    // tooltip, so this is tied to appointment data rendering rather than to styling classes.
    expect(container.querySelectorAll('[title]')).toHaveLength(0);
  });

  it('shows the backend error message when the fetch fails', async () => {
    stubFilterLists();
    vi.mocked(appointmentApi.getAppointmentsByWeek).mockRejectedValue(
      new ApiError('Something went wrong.', 'UNKNOWN_ERROR', 500),
    );

    renderWithAuth(<AppointmentsPage />);

    await waitFor(() => expect(screen.getByText('Something went wrong.')).toBeInTheDocument());
  });
});
