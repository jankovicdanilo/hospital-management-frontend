import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Stethoscope, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getAppointmentsByWeek } from '../api/appointment';
import { getErrorMessage } from '../api/apiErrors';
import type { AppointmentListResponseDto } from '../types/appointment';
import Badge from './Badge';
import { STATUS_STYLES } from '../utils/appointmentStatus';
import { translateStatus } from '../utils/i18nLabels';
import {
  CLINIC_TIME_ZONE,
  clinicLocalDateIso,
  formatTimeOfDayInZone,
  utcDaysForLocalDate,
} from '../utils/appointmentDateTime';

// Keeps the dashboard card to a glanceable size rather than listing every appointment of the day.
const MAX_SHOWN = 5;

function formatTime(dateTime: string): string {
  return formatTimeOfDayInZone(new Date(dateTime), CLINIC_TIME_ZONE).slice(0, 5);
}

export default function DashboardTodayAppointments() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [appointments, setAppointments] = useState<AppointmentListResponseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadToday = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Today is a clinic-local day, but the API filters by UTC day and a local day can spill
      // into the neighboring UTC day — so the fetched range covers every UTC day the local day
      // overlaps, and the result is filtered back down to the local day client-side.
      const todayIso = clinicLocalDateIso(new Date());
      const utcDays = utcDaysForLocalDate(todayIso);
      const data = await getAppointmentsByWeek(
        utcDays[0],
        utcDays[utcDays.length - 1],
        user!.token,
        user!.role === 'Doctor' ? (user!.doctorId ?? undefined) : undefined,
      );
      const todaysAppointments = data.items
        .filter((a) => clinicLocalDateIso(new Date(a.dateTime)) === todayIso)
        .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
      setAppointments(todaysAppointments);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadToday();
  }, [loadToday]);

  const shown = appointments.slice(0, MAX_SHOWN);

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-800 shadow-md p-6">
      <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">{t('dashboard.today.title')}</h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-4">{t('dashboard.today.subtitle')}</p>

      {loading ? (
        <div className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</div>
      ) : error ? (
        <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-700 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : shown.length === 0 ? (
        <div className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">{t('dashboard.today.empty')}</div>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-700">
          {shown.map((appt) => (
            <li key={appt.id}>
              <Link
                to={`/appointments/${appt.id}`}
                className="-mx-2 flex flex-col gap-2 rounded-lg px-2 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/60 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="shrink-0 rounded-lg bg-blue-50 px-2.5 py-1 text-sm font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                    {formatTime(appt.dateTime)}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-sm font-medium text-gray-800 dark:text-gray-100">
                      <User className="h-3.5 w-3.5 shrink-0 text-gray-400 dark:text-gray-500" />
                      {appt.patientName ?? t('common.unknownPatient')}
                    </p>
                    <p className="flex items-center gap-1.5 truncate text-xs text-gray-500 dark:text-gray-400">
                      <Stethoscope className="h-3.5 w-3.5 shrink-0" />
                      {appt.doctorName ?? t('common.unknownDoctor')}
                    </p>
                  </div>
                </div>
                <Badge color={STATUS_STYLES[appt.status].badge}>{translateStatus(t, appt.status)}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
