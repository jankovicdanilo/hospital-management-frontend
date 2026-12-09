import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import ProceduresPage from './ProceduresPage';
import { renderWithAuth } from '../test/render';
import { ApiError } from '../api/apiErrors';
import * as procedureApi from '../api/procedure';

vi.mock('../api/procedure');

describe('ProceduresPage', () => {
  it('shows a loading state while procedures are being fetched', async () => {
    vi.mocked(procedureApi.getProcedures).mockReturnValue(new Promise(() => {}));

    renderWithAuth(<ProceduresPage />);

    expect(await screen.findByText('Loading…')).toBeInTheDocument();
  });

  it('shows an empty state when there are no procedures', async () => {
    vi.mocked(procedureApi.getProcedures).mockResolvedValue({ items: [], totalCount: 0 });

    renderWithAuth(<ProceduresPage />);

    expect(await screen.findByText('No procedures found.')).toBeInTheDocument();
  });

  it('shows the backend error message when the fetch fails', async () => {
    vi.mocked(procedureApi.getProcedures).mockRejectedValue(new ApiError('Something went wrong.', 'UNKNOWN_ERROR', 500));

    renderWithAuth(<ProceduresPage />);

    expect(await screen.findByText('Something went wrong.')).toBeInTheDocument();
  });

  it('renders the fetched procedures', async () => {
    vi.mocked(procedureApi.getProcedures).mockResolvedValue({
      items: [{ id: 1, name: 'Cleaning', price: 50 }],
      totalCount: 1,
    });

    renderWithAuth(<ProceduresPage />);

    await waitFor(() => expect(screen.getByText('Cleaning')).toBeInTheDocument());
  });
});
