import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StatisticsPage from './StatisticsPage';
import { renderWithAuth } from '../test/render';
import { ApiError } from '../api/apiErrors';
import * as statisticsApi from '../api/statistics';
import type { PatientStatisticsDto } from '../types/statistics';

vi.mock('../api/statistics');

const EMPTY_PATIENT_STATS: PatientStatisticsDto = {
  totalPatients: 0,
  totalVisits: 0,
  totalRevenue: 0,
  averageRevenuePerPatient: 0,
  visitsOverTime: [],
  topPatients: [],
};

function mockAllSections(overrides: Partial<Record<'load' | 'revenue' | 'timeline' | 'procedures' | 'patients', () => Promise<unknown>>> = {}) {
  vi.mocked(statisticsApi.getDoctorsLoad).mockImplementation(
    (overrides.load as () => Promise<never[]>) ?? (() => new Promise(() => {})),
  );
  vi.mocked(statisticsApi.getDoctorsRevenue).mockImplementation(
    (overrides.revenue as () => Promise<never[]>) ?? (() => new Promise(() => {})),
  );
  vi.mocked(statisticsApi.getDoctorsLoadTimeline).mockImplementation(
    (overrides.timeline as () => Promise<never[]>) ?? (() => new Promise(() => {})),
  );
  vi.mocked(statisticsApi.getProceduresProfitability).mockImplementation(
    (overrides.procedures as () => Promise<never[]>) ?? (() => new Promise(() => {})),
  );
  vi.mocked(statisticsApi.getPatientStatistics).mockImplementation(
    (overrides.patients as () => Promise<PatientStatisticsDto>) ?? (() => new Promise(() => {})),
  );
}

describe('StatisticsPage', () => {
  it('shows a loading state in every section while all four endpoints are in flight', async () => {
    mockAllSections();

    renderWithAuth(<StatisticsPage />, { route: '/statistics' });

    expect(await screen.findAllByText('Loading…')).toHaveLength(5);
  });

  it('shows an empty-range message in every section when there is no data', async () => {
    mockAllSections({
      load: () => Promise.resolve([]),
      revenue: () => Promise.resolve([]),
      timeline: () => Promise.resolve([]),
      procedures: () => Promise.resolve([]),
      patients: () => Promise.resolve(EMPTY_PATIENT_STATS),
    });

    renderWithAuth(<StatisticsPage />, { route: '/statistics' });

    await waitFor(() => expect(screen.getAllByText('No data for the selected date range.')).toHaveLength(5));
  });

  it('shows the backend error message per section when a fetch fails', async () => {
    mockAllSections({
      load: () => Promise.reject(new ApiError('Doctors load failed.', 'UNKNOWN_ERROR', 500)),
      revenue: () => Promise.reject(new ApiError('Doctors revenue failed.', 'UNKNOWN_ERROR', 500)),
      timeline: () => Promise.reject(new ApiError('Timeline failed.', 'UNKNOWN_ERROR', 500)),
      procedures: () => Promise.reject(new ApiError('Procedures failed.', 'UNKNOWN_ERROR', 500)),
      patients: () => Promise.reject(new ApiError('Patients failed.', 'UNKNOWN_ERROR', 500)),
    });

    renderWithAuth(<StatisticsPage />, { route: '/statistics' });

    await waitFor(() => {
      expect(screen.getByText('Doctors load failed.')).toBeInTheDocument();
      expect(screen.getByText('Doctors revenue failed.')).toBeInTheDocument();
      expect(screen.getByText('Timeline failed.')).toBeInTheDocument();
      expect(screen.getByText('Procedures failed.')).toBeInTheDocument();
      expect(screen.getByText('Patients failed.')).toBeInTheDocument();
    });
  });

  it('shows a Retry button for a 502 upstream failure, which refetches just that section', async () => {
    const loadFetch = vi
      .fn()
      .mockRejectedValueOnce(new ApiError('Upstream service unavailable.', 'UPSTREAM_FAILURE', 502))
      .mockResolvedValueOnce([{ doctorId: 1, doctorName: 'Dr. Smith', appointmentCount: 3 }]);
    mockAllSections({
      load: loadFetch,
      revenue: () => Promise.resolve([]),
      timeline: () => Promise.resolve([]),
      procedures: () => Promise.resolve([]),
      patients: () => Promise.resolve(EMPTY_PATIENT_STATS),
    });

    renderWithAuth(<StatisticsPage />, { route: '/statistics' });

    const retryButton = await screen.findByText('Retry');
    expect(screen.getByText('Upstream service unavailable.')).toBeInTheDocument();

    await userEvent.click(retryButton);

    await waitFor(() => expect(loadFetch).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText('Upstream service unavailable.')).not.toBeInTheDocument());
  });
});
