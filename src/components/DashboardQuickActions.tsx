import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { permissions } from '../auth/permissions';

export default function DashboardQuickActions() {
  const { user } = useAuth();
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-800 shadow-md p-6">
      <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">{t('dashboard.quickActions.title')}</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {permissions.canUseAppointments(user!.role) && (
          <Link
            to="/appointments/new"
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <CalendarPlus className="h-4 w-4" />
            {t('appointments.newAppointment')}
          </Link>
        )}
        <Link
          to="/patients/new"
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          <UserPlus className="h-4 w-4" />
          {t('patients.addPatient')}
        </Link>
      </div>
    </div>
  );
}
