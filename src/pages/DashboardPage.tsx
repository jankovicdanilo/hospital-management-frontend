import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { getPatients } from '../api/patient';
import { getDoctors } from '../api/doctor';
import { getProcedures } from '../api/procedure';
import StatCard from '../components/StatCard';
import DashboardCarousel from '../components/DashboardCarousel';

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [patientCount, setPatientCount] = useState<number | null>(null);
  const [doctorCount, setDoctorCount] = useState<number | null>(null);
  const [procedureCount, setProcedureCount] = useState<number | null>(null);

  useEffect(() => {
    void getPatients(1, 1, user!.token).then((data) => setPatientCount(data.totalCount));
    void getDoctors(1, 1, user!.token).then((data) => setDoctorCount(data.totalCount));
    void getProcedures(1, 1, user!.token).then((data) => setProcedureCount(data.totalCount));
  }, [user]);

  return (
    <div>
      <DashboardCarousel />

      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <StatCard label={t('stats.totalPatients')} value={patientCount ?? '—'} />
          <StatCard label={t('stats.totalDoctors')} value={doctorCount ?? '—'} />
          <StatCard label={t('stats.totalProcedures')} value={procedureCount ?? '—'} />
        </div>
      </div>
    </div>
  );
}
