import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Stethoscope, User, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { getDoctors } from '../api/doctor';
import { getPatients, getPopularPatients } from '../api/patient';
import { getProcedures } from '../api/procedure';
import { getAppointmentsByWeek, updateAppointmentStatus } from '../api/appointment';
import { getErrorMessage } from '../api/apiErrors';
import type { AppointmentListResponseDto, AppointmentStatus } from '../types/appointment';
import type { DoctorResponseDto } from '../types/doctor';
import type { ProcedureListDto } from '../types/procedure';
import { APPOINTMENT_STATUSES, STATUS_STYLES } from '../utils/appointmentStatus';
import {
  CLINIC_TIME_ZONE,
  addDays,
  clinicLocalDateIso,
  clinicLocalDayStartUtc,
  clinicLocalMinutesOfDay,
  formatDateIso,
  formatUtcDateIso,
  getMonday,
  parseDateIso,
  parseDurationToMinutes,
} from '../utils/appointmentDateTime';
import MultiSelectDropdown from '../components/MultiSelectDropdown';
import SearchableSelect from '../components/SearchableSelect';
import { patientToOption } from '../utils/searchableSelectOptions';
import { formatMonthDay, translateStatus } from '../utils/i18nLabels';

// Days shown run Mon–Fri, matching the Monday-based weekStart, so index i maps
// straight onto these short-day translation keys (see i18n `daysShort`).
const WEEKDAY_LABEL_KEYS = ['mo', 'tu', 'we', 'th', 'fr'] as const;

const GRID_START_HOUR = 8;
const GRID_END_HOUR = 20;
const HOURS = Array.from({ length: GRID_END_HOUR - GRID_START_HOUR }, (_, i) => GRID_START_HOUR + i);
const HOUR_HEIGHT = 88;
// Tall enough to fit a block's 3 text lines (time, doctor, patient) plus the
// status control without clipping, even for a short appointment.
const MIN_BLOCK_HEIGHT = 84;
// The time-equivalent of MIN_BLOCK_HEIGHT. A block shorter than this renders
// taller than its real duration, so two back-to-back short appointments
// would visually collide even though they don't overlap in time. Grouping
// below treats every appointment as occupying at least this many minutes so
// two such appointments are bundled into one summary card instead.
const MIN_BLOCK_MINUTES = Math.ceil((MIN_BLOCK_HEIGHT / HOUR_HEIGHT) * 60);

interface PositionedSingle {
  type: 'single';
  appt: AppointmentListResponseDto;
  startMinutes: number;
  endMinutes: number;
}

interface PositionedGroup {
  type: 'group';
  appts: AppointmentListResponseDto[];
  startMinutes: number;
  endMinutes: number;
}

type PositionedItem = PositionedSingle | PositionedGroup;

function formatTimeRange(appt: AppointmentListResponseDto): string {
  const start = new Date(appt.dateTime);
  const end = new Date(start.getTime() + parseDurationToMinutes(appt.duration) * 60000);
  const fmt = (d: Date) =>
    d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: CLINIC_TIME_ZONE,
    });
  return `${fmt(start)}–${fmt(end)}`;
}

function formatMinutesRange(startMinutes: number, endMinutes: number): string {
  const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
  return `${fmt(startMinutes)}–${fmt(endMinutes)}`;
}

/**
 * Groups appointments that overlap (or are close enough in time that a
 * min-height block would visually collide with the next one) into a single
 * summary card, so any time slot with more than one appointment shows a
 * count instead of cramped side-by-side blocks.
 */
function layoutDay(appointments: AppointmentListResponseDto[]): PositionedItem[] {
  const items = appointments
    .map((appt) => {
      const start = new Date(appt.dateTime);
      const startMinutes = clinicLocalMinutesOfDay(start);
      const endMinutes = startMinutes + parseDurationToMinutes(appt.duration);
      const layoutEndMinutes = Math.max(endMinutes, startMinutes + MIN_BLOCK_MINUTES);
      return { appt, startMinutes, endMinutes, layoutEndMinutes };
    })
    .sort((a, b) => a.startMinutes - b.startMinutes);

  const clusters: (typeof items)[] = [];
  let currentCluster: typeof items = [];
  let clusterEnd = -Infinity;

  for (const item of items) {
    if (currentCluster.length === 0 || item.startMinutes < clusterEnd) {
      currentCluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.layoutEndMinutes);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterEnd = item.layoutEndMinutes;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  return clusters.map((cluster) => {
    if (cluster.length === 1) {
      const item = cluster[0];
      return {
        type: 'single',
        appt: item.appt,
        startMinutes: item.startMinutes,
        endMinutes: item.endMinutes,
      };
    }

    return {
      type: 'group',
      appts: cluster.map((c) => c.appt),
      startMinutes: Math.min(...cluster.map((c) => c.startMinutes)),
      endMinutes: Math.max(...cluster.map((c) => c.endMinutes)),
    };
  });
}

export default function AppointmentsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const [weekStart, setWeekStart] = useState(() => {
    const stateWeekStart = (location.state as { weekStart?: string } | null)?.weekStart;
    return getMonday(stateWeekStart ? parseDateIso(stateWeekStart) : new Date());
  });
  const [appointments, setAppointments] = useState<AppointmentListResponseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const [doctors, setDoctors] = useState<DoctorResponseDto[]>([]);
  const [procedures, setProcedures] = useState<ProcedureListDto[]>([]);
  const [doctorFilterIds, setDoctorFilterIds] = useState<string[]>([]);
  const [patientFilterId, setPatientFilterId] = useState('');
  const [procedureFilterId, setProcedureFilterId] = useState('');
  const [statusFilter, setStatusFilter] = useState<string[]>([]);

  const [groupModal, setGroupModal] = useState<{
    dayLabel: string;
    appts: AppointmentListResponseDto[];
  } | null>(null);

  function statusLabel(status: AppointmentStatus): string {
    return translateStatus(t, status);
  }

  const isDoctorRole = user!.role === 'Doctor';

  useEffect(() => {
    let cancelled = false;

    // A doctor's appointment list is always just his own, so the doctor filter
    // (and the lookup backing it) is irrelevant and skipped for that role.
    const doctorsPromise = isDoctorRole
      ? Promise.resolve({ items: [] as DoctorResponseDto[] })
      : getDoctors(1, 100, user!.token);

    Promise.all([doctorsPromise, getProcedures(1, 100, user!.token)])
      .then(([doctorData, procedureData]) => {
        if (!cancelled) {
          setDoctors(doctorData.items);
          setProcedures(procedureData.items);
        }
      })
      .catch(() => {
        // Filter lists are a convenience — silently skip if they fail to load.
      });

    return () => {
      cancelled = true;
    };
  }, [user, isDoctorRole]);

  const days = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => {
        const date = addDays(weekStart, i);
        return {
          date,
          iso: formatDateIso(date),
          weekdayKey: WEEKDAY_LABEL_KEYS[i],
          dateLabel: formatMonthDay(t, date),
        };
      }),
    [weekStart, t],
  );

  const weekRangeLabel = t('appointments.weekRange', {
    start: formatMonthDay(t, weekStart),
    end: days[4].dateLabel,
    year: weekStart.getFullYear(),
  });

  const loadWeek = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const singleDoctorId = doctorFilterIds.length === 1 ? Number(doctorFilterIds[0]) : undefined;

      // The week is Mon–Fri in clinic-local terms, but the API filters by UTC day, and a
      // local day can spill into the neighboring UTC day — so the fetched UTC range covers
      // the full span of UTC instants the local Mon–Fri window overlaps, and appointments are
      // bucketed into local days client-side afterwards.
      const weekStartUtc = clinicLocalDayStartUtc(formatDateIso(weekStart));
      const weekEndUtcExclusive = clinicLocalDayStartUtc(formatDateIso(addDays(weekStart, 5)));
      const startDate = formatUtcDateIso(weekStartUtc);
      const endDate = formatUtcDateIso(new Date(weekEndUtcExclusive.getTime() - 1));

      const data = await getAppointmentsByWeek(
        startDate,
        endDate,
        user!.token,
        singleDoctorId,
        patientFilterId ? Number(patientFilterId) : undefined,
      );
      setAppointments(data.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user, weekStart, doctorFilterIds, patientFilterId]);

  useEffect(() => {
    void loadWeek();
  }, [loadWeek]);

  // The backend can only filter by a single doctorId, and has no procedure or
  // status filter at all — so a multi-doctor selection, the procedure filter,
  // and the status filter are all applied client-side on top of whatever the
  // server already returned.
  const filteredAppointments = useMemo(
    () =>
      appointments.filter((a) => {
        if (doctorFilterIds.length > 1 && !doctorFilterIds.includes(String(a.doctorId))) {
          return false;
        }
        if (procedureFilterId && !a.procedures.some((p) => String(p.procedureId) === procedureFilterId)) {
          return false;
        }
        if (statusFilter.length > 0 && !statusFilter.includes(a.status)) {
          return false;
        }
        return true;
      }),
    [appointments, doctorFilterIds, procedureFilterId, statusFilter],
  );

  const appointmentsByDay = useMemo(
    () =>
      days.map((day) =>
        layoutDay(filteredAppointments.filter((a) => clinicLocalDateIso(new Date(a.dateTime)) === day.iso)),
      ),
    [filteredAppointments, days],
  );

  async function handleStatusChange(appt: AppointmentListResponseDto, status: 'Completed' | 'Cancelled') {
    setGroupModal(null);
    setUpdatingId(appt.id);
    setError('');
    try {
      await updateAppointmentStatus({ id: appt.id, status }, user!.token);
      await loadWeek();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  }

  function renderStatusControl(appt: AppointmentListResponseDto) {
    return appt.status === 'Pending' ? (
      <select
        value={appt.status}
        disabled={updatingId === appt.id}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => void handleStatusChange(appt, e.target.value as 'Completed' | 'Cancelled')}
        className="rounded border border-white/70 dark:border-white/20 bg-white/70 dark:bg-black/30 px-1 py-0.5 text-[10px] font-medium text-gray-700 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-60"
      >
        <option value="Pending">{statusLabel('Pending')}</option>
        <option value="Completed">{statusLabel('Completed')}</option>
        <option value="Cancelled">{statusLabel('Cancelled')}</option>
      </select>
    ) : (
      <span className="text-[10px] font-medium">{statusLabel(appt.status)}</span>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-800 dark:text-gray-100">{t('appointments.title')}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('appointments.subtitle')}</p>
        </div>
        <Link
          to="/appointments/new"
          state={{ weekStart: formatDateIso(weekStart) }}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          {t('appointments.newAppointment')}
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-700 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-gray-800 shadow-md overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 dark:border-gray-700 px-6 py-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWeekStart((prev) => addDays(prev, -7))}
                disabled={loading}
                aria-label={t('appointments.previousWeek')}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                ‹
              </button>
              <span className="text-sm font-semibold text-gray-800 dark:text-gray-100 min-w-[180px] text-center">
                {weekRangeLabel}
              </span>
              <button
                type="button"
                onClick={() => setWeekStart((prev) => addDays(prev, 7))}
                disabled={loading}
                aria-label={t('appointments.nextWeek')}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                ›
              </button>
            </div>

            {!isDoctorRole && (
              <div className="flex items-center gap-2">
                <label htmlFor="doctorFilter" className="text-sm font-medium text-gray-600 dark:text-gray-300">
                  {t('common.doctor')}
                </label>
                <MultiSelectDropdown
                  id="doctorFilter"
                  options={doctors.map((d) => ({ value: String(d.id), label: `${d.firstName} ${d.lastName}` }))}
                  selected={doctorFilterIds}
                  onChange={setDoctorFilterIds}
                  placeholder={t('appointments.allDoctors')}
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <label htmlFor="patientFilter" className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('common.patient')}
              </label>
              <div className="w-48">
                <SearchableSelect
                  id="patientFilter"
                  value={patientFilterId ? Number(patientFilterId) : null}
                  onChange={(value) => setPatientFilterId(value == null ? '' : String(value))}
                  fetchOptions={(search) =>
                    getPatients(1, 100, user!.token, search).then((data) => data.items.map(patientToOption))
                  }
                  fetchPopularOptions={() =>
                    getPopularPatients(5, user!.token).then((patients) => patients.map(patientToOption))
                  }
                  placeholder={t('appointments.allPatients')}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="procedureFilter" className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('common.procedures')}
              </label>
              <select
                id="procedureFilter"
                value={procedureFilterId}
                onChange={(e) => setProcedureFilterId(e.target.value)}
                className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-1.5 text-sm text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">{t('appointments.allProcedures')}</option>
                {procedures.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="statusFilter" className="text-sm font-medium text-gray-600 dark:text-gray-300">
                {t('common.status')}
              </label>
              <MultiSelectDropdown
                id="statusFilter"
                options={APPOINTMENT_STATUSES.map((s) => ({ value: s, label: statusLabel(s) }))}
                selected={statusFilter}
                onChange={setStatusFilter}
                placeholder={t('appointments.allStatuses')}
              />
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-gray-600 dark:text-gray-300">
            {APPOINTMENT_STATUSES.map((status) => (
              <div key={status} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${STATUS_STYLES[status].dot}`} />
                {statusLabel(status)}
              </div>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="px-6 py-24 text-center text-sm text-gray-500 dark:text-gray-400">{t('appointments.loading')}</div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <div className="flex border-b border-gray-100 dark:border-gray-700">
                <div className="w-16 shrink-0" />
                {days.map((day) => (
                  <div key={day.iso} className="flex-1 border-l border-gray-100 dark:border-gray-700 px-2 py-3 text-center">
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
                      {t(`daysShort.${day.weekdayKey}`)}
                    </p>
                    <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{day.dateLabel}</p>
                  </div>
                ))}
              </div>

              <div className="flex">
                <div className="w-16 shrink-0">
                  {HOURS.map((h) => (
                    <div key={h} className="relative border-b border-gray-50 dark:border-gray-700/60" style={{ height: HOUR_HEIGHT }}>
                      <span className="absolute -top-2 right-2 text-[11px] text-gray-700 dark:text-white">{h}:00</span>
                    </div>
                  ))}
                </div>

                {days.map((day, dayIndex) => (
                  <div
                    key={day.iso}
                    className="relative flex-1 border-l border-gray-100 dark:border-gray-700"
                    style={{ height: HOURS.length * HOUR_HEIGHT }}
                  >
                    {HOURS.map((h) => (
                      <div key={h} className="border-b border-gray-50 dark:border-gray-700/60" style={{ height: HOUR_HEIGHT }} />
                    ))}

                    {appointmentsByDay[dayIndex].map((item) => {
                      const gridStartMinutes = GRID_START_HOUR * 60;
                      const gridEndMinutes = GRID_END_HOUR * 60;
                      const clampedStart = Math.max(item.startMinutes, gridStartMinutes);
                      const clampedEnd = Math.min(item.endMinutes, gridEndMinutes);
                      const top = ((clampedStart - gridStartMinutes) / 60) * HOUR_HEIGHT;
                      const height = Math.max(
                        MIN_BLOCK_HEIGHT,
                        ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT,
                      );

                      if (item.type === 'group') {
                        return (
                          <div
                            key={`group-${item.startMinutes}`}
                            role="button"
                            tabIndex={0}
                            title={t('appointments.groupTooltip', { count: item.appts.length })}
                            onClick={() => setGroupModal({ dayLabel: day.dateLabel, appts: item.appts })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setGroupModal({ dayLabel: day.dateLabel, appts: item.appts });
                              }
                            }}
                            className="absolute left-1 right-1 flex cursor-pointer flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/60 text-center text-gray-600 dark:text-gray-300 shadow-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-700"
                            style={{ top, height }}
                          >
                            <Users className="h-4 w-4 text-gray-400 dark:text-gray-500" />
                            <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                              {t('appointments.groupCount', { count: item.appts.length })}
                            </p>
                            <p className="text-[10px] text-gray-400 dark:text-gray-500">
                              {formatMinutesRange(item.startMinutes, item.endMinutes)}
                            </p>
                          </div>
                        );
                      }

                      const { appt } = item;
                      const styles = STATUS_STYLES[appt.status];
                      const timeRangeLabel = formatTimeRange(appt);

                      return (
                        <div
                          key={appt.id}
                          role="button"
                          tabIndex={0}
                          title={t('appointments.apptTooltip', {
                            time: timeRangeLabel,
                            doctor: appt.doctorName ?? t('common.unknownDoctor'),
                            patient: appt.patientName ?? t('common.unknownPatient'),
                          })}
                          onClick={() => navigate(`/appointments/${appt.id}`, { state: { weekStart: formatDateIso(weekStart) } })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              navigate(`/appointments/${appt.id}`, { state: { weekStart: formatDateIso(weekStart) } });
                            }
                          }}
                          className={`absolute left-1 right-1 overflow-hidden rounded-lg border px-2 py-1 text-xs shadow-sm cursor-pointer hover:brightness-95 transition-[filter] ${styles.bg} ${styles.border} ${styles.text}`}
                          style={{ top, height }}
                        >
                          <p className="font-semibold truncate">{timeRangeLabel}</p>
                          <p className="flex items-center gap-1 truncate">
                            <Stethoscope className="h-3 w-3 shrink-0" />
                            <span className="truncate">{appt.doctorName ?? t('common.unknownDoctor')}</span>
                          </p>
                          <p className="flex items-center gap-1 truncate">
                            <User className="h-3 w-3 shrink-0" />
                            <span className="truncate">{appt.patientName ?? t('common.unknownPatient')}</span>
                          </p>
                          <div className="mt-1">{renderStatusControl(appt)}</div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {groupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-md p-6 w-full max-w-md max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
                {t('appointments.groupModalTitle', { day: groupModal.dayLabel })}
              </h2>
              <button
                type="button"
                onClick={() => setGroupModal(null)}
                aria-label={t('common.close')}
                className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              {groupModal.appts
                .slice()
                .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
                .map((appt) => {
                  const styles = STATUS_STYLES[appt.status];
                  const timeRangeLabel = formatTimeRange(appt);

                  return (
                    <div
                      key={appt.id}
                      role="button"
                      tabIndex={0}
                      title={t('appointments.apptTooltipNoTime', {
                        doctor: appt.doctorName ?? t('common.unknownDoctor'),
                        patient: appt.patientName ?? t('common.unknownPatient'),
                      })}
                      onClick={() => navigate(`/appointments/${appt.id}`, { state: { weekStart: formatDateIso(weekStart) } })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/appointments/${appt.id}`, { state: { weekStart: formatDateIso(weekStart) } });
                        }
                      }}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm transition-[filter] hover:brightness-95 ${styles.bg} ${styles.border} ${styles.text}`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">{timeRangeLabel}</p>
                        <p className="flex items-center gap-1.5 truncate">
                          <Stethoscope className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{appt.doctorName ?? t('common.unknownDoctor')}</span>
                        </p>
                        <p className="flex items-center gap-1.5 truncate">
                          <User className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{appt.patientName ?? t('common.unknownPatient')}</span>
                        </p>
                      </div>
                      <div className="shrink-0">{renderStatusControl(appt)}</div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
