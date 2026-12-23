import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { deleteProcedure, getProcedures } from '../api/procedure';
import { getErrorMessage } from '../api/apiErrors';
import { permissions } from '../auth/permissions';
import type { ProcedureListDto } from '../types/procedure';
import DataTable from '../components/DataTable';
import Badge from '../components/Badge';
import StatCard from '../components/StatCard';
import { useListState } from '../hooks/useListState';
import { formatCurrency as formatPrice } from '../utils/currency';

function priceTier(price: number): { key: 'tierStandard' | 'tierElevated' | 'tierPremium'; color: 'green' | 'amber' | 'red' } {
  if (price < 100) {
    return { key: 'tierStandard', color: 'green' };
  }
  if (price < 300) {
    return { key: 'tierElevated', color: 'amber' };
  }
  return { key: 'tierPremium', color: 'red' };
}

export default function ProceduresPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const canManage = permissions.canManageCatalog(user!.role);
  const [procedures, setProcedures] = useState<ProcedureListDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<ProcedureListDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { pageNumber, setPageNumber, listState } = useListState();
  const pageSize = 5;
  const [totalCount, setTotalCount] = useState(0);

  const loadProcedures = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getProcedures(pageNumber, pageSize, user!.token);
      setProcedures(data.items);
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
  }, [user, pageNumber, setPageNumber]);

  useEffect(() => {
    void loadProcedures();
  }, [loadProcedures]);

  async function handleConfirmDelete() {
    if (!pendingDelete) {
      return;
    }

    setDeleting(true);
    setError('');
    try {
      await deleteProcedure(pendingDelete.id, user!.token);
      setPendingDelete(null);
      await loadProcedures();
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
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-gray-100">{t('procedures.title')}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('procedures.subtitle')}</p>
        </div>
        {canManage && (
          <Link
            to="/procedures/new"
            state={listState}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            {t('procedures.addProcedure')}
          </Link>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-700 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label={t('stats.totalProcedures')} value={totalCount} />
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

      <DataTable
          columns={[
            { header: t('common.name'), render: (p) => p.name },
            { header: t('common.price'), render: (p) => formatPrice(p.price) },
            {
              header: t('procedures.columnTier'),
              render: (p) => {
                const tier = priceTier(p.price);
                return <Badge color={tier.color}>{t(`procedures.${tier.key}`)}</Badge>;
              },
            },
          ]}
          rows={procedures}
          rowKey={(p) => p.id}
          loading={loading}
          emptyMessage={t('procedures.noProceduresFound')}
          actions={
            canManage
              ? (p) => (
                  <>
                    <Link to={`/procedures/${p.id}/edit`} state={listState} className="rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                      {t('common.edit')}
                    </Link>
                    <button type="button" onClick={() => setPendingDelete(p)} className="rounded-lg border border-red-200 dark:border-red-800 px-3 py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors">
                      {t('common.delete')}
                    </button>
                  </>
                )
              : undefined
          }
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
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">{t('procedures.deleteTitle')}</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
              <Trans
                i18nKey="procedures.deleteBody"
                values={{ name: pendingDelete.name }}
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
