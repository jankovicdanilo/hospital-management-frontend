import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import PatientsPage from './PatientsPage';
import { renderWithAuth } from '../test/render';
import { ApiError } from '../api/apiErrors';
import * as patientApi from '../api/patient';

vi.mock('../api/patient');

describe('PatientsPage', () => {
  it('shows a loading state while patients are being fetched', async () => {
    vi.mocked(patientApi.getPatients).mockReturnValue(new Promise(() => {}));

    renderWithAuth(<PatientsPage />);

    expect(await screen.findByText('Loading…')).toBeInTheDocument();
  });

  it('shows an empty state when there are no patients', async () => {
    vi.mocked(patientApi.getPatients).mockResolvedValue({ items: [], totalCount: 0 });

    renderWithAuth(<PatientsPage />);

    expect(await screen.findByText('No patients found.')).toBeInTheDocument();
  });

  it('shows the backend error message when the fetch fails', async () => {
    vi.mocked(patientApi.getPatients).mockRejectedValue(new ApiError('Something went wrong.', 'UNKNOWN_ERROR', 500));

    renderWithAuth(<PatientsPage />);

    expect(await screen.findByText('Something went wrong.')).toBeInTheDocument();
  });

  it('renders the fetched patients', async () => {
    vi.mocked(patientApi.getPatients).mockResolvedValue({
      items: [
        {
          id: 1,
          name: 'Jane',
          lastName: 'Doe',
          email: 'jane@example.com',
          phone: '555-1234',
          dateOfBirth: '1990-05-14',
        },
      ],
      totalCount: 1,
    });

    renderWithAuth(<PatientsPage />);

    await waitFor(() => expect(screen.getByText('Jane Doe')).toBeInTheDocument());
  });
});
