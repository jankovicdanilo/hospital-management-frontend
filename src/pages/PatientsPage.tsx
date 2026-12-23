import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { deletePatient, getPatients } from '../api/patient';
import { getErrorMessage } from '../api/apiErrors';
import { permissions } from '../auth/permissions';
import type { PatientListDto } from '../types/patient';
import DataTable from '../components/DataTable';
import Avatar from '../components/Avatar';
import StatCard from '../components/StatCard';
import { useListState } from '../hooks/useListState';

function formatDate(dateOnly: string): string {
  const [year, month, day] = dateOnly.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function PatientsPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const canViewHistory =
    permissions.canViewPatientHistory(user!.role) && (user!.role !== 'Doctor' || user!.doctorId != null);
  const [patients, setPatients] = useState<PatientListDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<PatientListDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { pageNumber, setPageNumber, searchInput, setSearchInput, search, listState } = useListState();
  const pageSize = 5;
  const [totalCount, setTotalCount] = useState(0);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getPatients(pageNumber, pageSize, user!.token, search || undefined);
      setPatients(data.items);
      setTotalCount(data.totalCount);
      if (data.items.length === 0 && pageNumber > 1) {
        // The page no longer exists (e.g. its last row was deleted) — go to the last one that does.
        setPageNumber(Math.max(1, Math.min(pageNumber - 1, Math.ceil(data.totalCount / pageSize))));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user, pageNumber, setPageNumber, search]);

  useEffect(() => {
    void loadPatients();
  }, [loadPatients]);

  async function handleConfirmDelete() {
    if (!pendingDelete) {
      return;
    }

    setDeleting(true);
    setError('');
    try {
      await deletePatient(pendingDelete.id, user!.token);
      setPendingDelete(null);
      await loadPatients();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-gray-100">{t('patients.title')}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('patients.subtitle')}</p>
        </div>
        <Link
          to="/patients/new"
          state={listState}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          {t('patients.addPatient')}
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-700 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label={t('stats.totalPatients')} value={totalCount} />
        <StatCard
          label={t('stats.showing')}
          value={
            totalCount === 0
              ? t('stats.showingZero')
              : t('stats.showingRange', {
                  from: (pageNumber - 1) * pageSize + 1,
                  to: Math.min(pageNumber * pageSize, totalCount),
                  total: totalCount,
                })
          }
        />
      </div>

      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t('patients.searchPlaceholder')}
          className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 pl-9 pr-3 py-2 text-sm text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <DataTable
          columns={[
            {
              header: t('patients.columnPatient'),
              render: (p) => (
                <div className="flex items-center gap-3">
                  <Avatar name={`${p.name} ${p.lastName}`} />
                  <span className="font-medium text-gray-800 dark:text-gray-100">
                    {p.name} {p.lastName}
                  </span>
                </div>
              ),
            },
            { header: t('common.email'), render: (p) => p.email },
            { header: t('common.phone'), render: (p) => p.phone ?? '—' },
            { header: t('common.dateOfBirth'), render: (p) => formatDate(p.dateOfBirth) },
          ]}
          rows={patients}
          rowKey={(p) => p.id}
          loading={loading}
          emptyMessage={t('patients.noPatientsFound')}
          actions={(p) => (
              <>
                {canViewHistory && (
                  <Link to={`/patients/${p.id}/history`} state={listState} className="rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                    {t('patients.history')}
                  </Link>
                )}
                <Link to={`/patients/${p.id}/edit`} state={listState} className="rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  {t('common.edit')}
                </Link>
                <button type="button" onClick={() => setPendingDelete(p)} className="rounded-lg border border-red-200 dark:border-red-800 px-3 py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors">
                  {t('common.delete')}
                </button>
              </>
          )}
          pagination={{
            pageNumber,
            pageSize,
            totalCount,
            onPageChange: setPageNumber,
          }}
      />

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-md p-6 w-full max-w-sm">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">{t('patients.deleteTitle')}</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
              <Trans
                i18nKey="patients.deleteBody"
                values={{ name: `${pendingDelete.name} ${pendingDelete.lastName}` }}
                components={{ bold: <span className="font-medium text-gray-800 dark:text-gray-100" /> }}
              />
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {deleting ? t('common.deleting') : t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
