import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import DoctorsPage from './DoctorsPage';
import { renderWithAuth } from '../test/render';
import { ApiError } from '../api/apiErrors';
import * as doctorApi from '../api/doctor';

vi.mock('../api/doctor');

describe('DoctorsPage', () => {
  it('shows a loading state while doctors are being fetched', async () => {
    vi.mocked(doctorApi.getDoctors).mockReturnValue(new Promise(() => {}));

    renderWithAuth(<DoctorsPage />);

    expect(await screen.findByText('Loading…')).toBeInTheDocument();
  });

  it('shows an empty state when there are no doctors', async () => {
    vi.mocked(doctorApi.getDoctors).mockResolvedValue({ items: [], totalCount: 0 });

    renderWithAuth(<DoctorsPage />);

    expect(await screen.findByText('No doctors found.')).toBeInTheDocument();
  });

  it('shows the backend error message when the fetch fails', async () => {
    vi.mocked(doctorApi.getDoctors).mockRejectedValue(new ApiError('Something went wrong.', 'UNKNOWN_ERROR', 500));

    renderWithAuth(<DoctorsPage />);

    expect(await screen.findByText('Something went wrong.')).toBeInTheDocument();
  });

  it('renders the fetched doctors', async () => {
    vi.mocked(doctorApi.getDoctors).mockResolvedValue({
      items: [{ id: 1, firstName: 'Greg', lastName: 'House', specialization: 'Diagnostics', email: 'house@example.com', phone: null }],
      totalCount: 1,
    });

    renderWithAuth(<DoctorsPage />);

    await waitFor(() => expect(screen.getByText('Diagnostics')).toBeInTheDocument());
  });
});
