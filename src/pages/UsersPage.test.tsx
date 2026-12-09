import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import UsersPage from './UsersPage';
import { renderWithAuth } from '../test/render';
import { ApiError } from '../api/apiErrors';
import * as userApi from '../api/user';

vi.mock('../api/user');

describe('UsersPage', () => {
  it('shows a loading state while users are being fetched', async () => {
    vi.mocked(userApi.getUsers).mockReturnValue(new Promise(() => {}));

    renderWithAuth(<UsersPage />);

    expect(await screen.findByText('Loading…')).toBeInTheDocument();
  });

  it('shows an empty state when there are no users', async () => {
    vi.mocked(userApi.getUsers).mockResolvedValue([]);

    renderWithAuth(<UsersPage />);

    expect(await screen.findByText('No users found.')).toBeInTheDocument();
  });

  it('shows the backend error message when the fetch fails', async () => {
    vi.mocked(userApi.getUsers).mockRejectedValue(new ApiError('Something went wrong.', 'UNKNOWN_ERROR', 500));

    renderWithAuth(<UsersPage />);

    expect(await screen.findByText('Something went wrong.')).toBeInTheDocument();
  });

  it('renders the fetched users', async () => {
    vi.mocked(userApi.getUsers).mockResolvedValue([
      { id: 1, username: 'carol', email: 'carol@example.com', role: 'Manager', doctorId: null, createdAt: '2026-01-01' },
    ]);

    renderWithAuth(<UsersPage />);

    await waitFor(() => expect(screen.getByText('carol')).toBeInTheDocument());
  });
});
