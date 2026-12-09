import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import DashboardPage from './DashboardPage';
import { renderWithAuth } from '../test/render';
import { ApiError } from '../api/apiErrors';
import * as patientApi from '../api/patient';
import * as doctorApi from '../api/doctor';
import * as procedureApi from '../api/procedure';

vi.mock('../api/patient');
vi.mock('../api/doctor');
vi.mock('../api/procedure');

describe('DashboardPage', () => {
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
});
