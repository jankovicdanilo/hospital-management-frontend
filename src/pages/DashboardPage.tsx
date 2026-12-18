import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { getPatients } from '../api/patient';
import { getDoctors } from '../api/doctor';
import { getProcedures } from '../api/procedure';
import { getErrorMessage } from '../api/apiErrors';
import { permissions } from '../auth/permissions';
import StatCard from '../components/StatCard';
import DashboardCarousel from '../components/DashboardCarousel';
import DashboardTodayAppointments from '../components/DashboardTodayAppointments';
import DashboardQuickActions from '../components/DashboardQuickActions';

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [patientCount, setPatientCount] = useState<number | null>(null);
  const [doctorCount, setDoctorCount] = useState<number | null>(null);
  const [procedureCount, setProcedureCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    Promise.all([getPatients(1, 1, user!.token), getDoctors(1, 1, user!.token), getProcedures(1, 1, user!.token)])
      .then(([patients, doctors, procedures]) => {
        setPatientCount(patients.totalCount);
        setDoctorCount(doctors.totalCount);
        setProcedureCount(procedures.totalCount);
      })
      .catch((err: unknown) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [user]);

  // A doctor whose account isn't linked to a doctor record can't have "his own" appointments
  // resolved, so the appointment endpoint always refuses them (DOCTOR_NOT_LINKED) — skip the
  // fetch entirely rather than showing a guaranteed error on every dashboard visit.
  const showTodaySection =
    permissions.canUseAppointments(user!.role) && (user!.role !== 'Doctor' || user!.doctorId != null);

  return (
    <div>
      <DashboardCarousel />

      <div className="mx-auto max-w-5xl px-6 py-10">
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <StatCard label={t('stats.totalPatients')} value={loading ? '—' : patientCount ?? '—'} />
          <StatCard label={t('stats.totalDoctors')} value={loading ? '—' : doctorCount ?? '—'} />
          <StatCard label={t('stats.totalProcedures')} value={loading ? '—' : procedureCount ?? '—'} />
        </div>

        {showTodaySection ? (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <DashboardTodayAppointments />
            <DashboardQuickActions />
          </div>
        ) : (
          <div className="mt-6 max-w-md">
            <DashboardQuickActions />
          </div>
        )}
      </div>
    </div>
  );
}
