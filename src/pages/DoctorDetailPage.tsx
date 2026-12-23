import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { getDoctorById } from '../api/doctor';
import {
  createDoctorSchedule,
  deleteDoctorSchedule,
  getDoctorSchedulesByDoctor,
  updateDoctorSchedule,
} from '../api/doctorSchedule';
import { ApiError, getErrorMessage } from '../api/apiErrors';
import { permissions } from '../auth/permissions';
import type { DoctorResponseDto } from '../types/doctor';
import type { DayOfWeek, DoctorScheduleResponseDto } from '../types/doctorSchedule';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import { translateDayOfWeek } from '../utils/i18nLabels';
import { localScheduleToUtc, utcScheduleToLocal } from '../utils/appointmentDateTime';

const WEEKDAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

/** The clinic's working hours (clinic-local) that every doctor schedule must stay within. */
const CLINIC_OPEN_HOUR = 8;
const CLINIC_CLOSE_HOUR = 20;
const START_HOUR_RANGE = { min: CLINIC_OPEN_HOUR, max: CLINIC_CLOSE_HOUR - 1 };
const END_HOUR_RANGE = { min: CLINIC_OPEN_HOUR + 1, max: CLINIC_CLOSE_HOUR };

interface ScheduleFormState {
  startHour: string;
  endHour: string;
}

type ScheduleFormErrors = Partial<Record<'startHour' | 'endHour', string>> & { general?: string };

const emptyScheduleForm: ScheduleFormState = { startHour: '', endHour: '' };

/** A schedule's clinic-local day/hours alongside the underlying UTC record the API stores. */
interface LocalScheduleEntry {
  schedule: DoctorScheduleResponseDto;
  day: DayOfWeek;
  startHour: number;
  endHour: number;
}

function formatHour(hour: number): string {
  return `${hour}:00`;
}

export default function DoctorDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const doctorId = Number(id);
  const { user } = useAuth();
  const { t } = useTranslation();
  const canManage = permissions.canManageCatalog(user!.role);

  const [doctor, setDoctor] = useState<DoctorResponseDto | null>(null);
  const [schedules, setSchedules] = useState<DoctorScheduleResponseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingDay, setEditingDay] = useState<DayOfWeek | null>(null);
  const [form, setForm] = useState<ScheduleFormState>(emptyScheduleForm);
  const [formErrors, setFormErrors] = useState<ScheduleFormErrors>({});
  const [saving, setSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<{ schedule: DoctorScheduleResponseDto; day: DayOfWeek } | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [doctorData, scheduleData] = await Promise.all([
        getDoctorById(doctorId, user!.token),
        getDoctorSchedulesByDoctor(doctorId, user!.token),
      ]);
      setDoctor(doctorData);
      setSchedules(scheduleData);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [doctorId, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // The API stores schedules by UTC day/hour; the editor works entirely in clinic-local
  // terms, so every schedule is converted once up front and looked up by local weekday.
  const localSchedules: LocalScheduleEntry[] = schedules.map((schedule) => ({
    schedule,
    ...utcScheduleToLocal(schedule),
  }));

  function scheduleForDay(day: DayOfWeek): LocalScheduleEntry | undefined {
    return localSchedules.find((s) => s.day === day);
  }

  function startAdd(day: DayOfWeek) {
    setEditingDay(day);
    setForm(emptyScheduleForm);
    setFormErrors({});
  }

  function startEdit(local: LocalScheduleEntry) {
    setEditingDay(local.day);
    setForm({ startHour: String(local.startHour), endHour: String(local.endHour) });
    setFormErrors({});
  }

  function cancelEdit() {
    setEditingDay(null);
    setForm(emptyScheduleForm);
    setFormErrors({});
  }

  function validate(day: DayOfWeek): ScheduleFormErrors | null {
    const errors: ScheduleFormErrors = {};
    const start = Number(form.startHour);
    const end = Number(form.endHour);

    if (!form.startHour.trim() || Number.isNaN(start)) {
      errors.startHour = t('doctorDetail.startHourRequired');
    } else if (start < START_HOUR_RANGE.min || start > START_HOUR_RANGE.max) {
      errors.startHour = t('doctorDetail.startHourRange', START_HOUR_RANGE);
    }

    if (!form.endHour.trim() || Number.isNaN(end)) {
      errors.endHour = t('doctorDetail.endHourRequired');
    } else if (end < END_HOUR_RANGE.min || end > END_HOUR_RANGE.max) {
      errors.endHour = t('doctorDetail.endHourRange', END_HOUR_RANGE);
    }

    if (!errors.startHour && !errors.endHour) {
      if (end <= start) {
        errors.endHour = t('doctorDetail.endAfterStart');
      } else if (!localScheduleToUtc({ day, startHour: start, endHour: end })) {
        errors.endHour = t('doctorDetail.scheduleDoesNotFit');
      }
    }

    return Object.keys(errors).length > 0 ? errors : null;
  }

  async function handleSubmit(e: FormEvent, day: DayOfWeek) {
    e.preventDefault();

    const errors = validate(day);
    if (errors) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setSaving(true);

    const existing = scheduleForDay(day);
    const utc = localScheduleToUtc({ day, startHour: Number(form.startHour), endHour: Number(form.endHour) })!;

    try {
      if (existing) {
        await updateDoctorSchedule(
          {
            id: existing.schedule.id,
            dayOfWeek: utc.dayOfWeek,
            startHour: utc.startHour,
            endHour: utc.endHour,
          },
          user!.token,
        );
      } else {
        await createDoctorSchedule(
          {
            doctorId,
            dayOfWeek: utc.dayOfWeek,
            startHour: utc.startHour,
            endHour: utc.endHour,
          },
          user!.token,
        );
      }

      cancelEdit();
      await loadData();
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const mapped: ScheduleFormErrors = {};
        for (const [field, messages] of Object.entries(err.errors)) {
          const key = field.charAt(0).toLowerCase() + field.slice(1);
          if (key === 'startHour' || key === 'endHour') {
            mapped[key] = messages[0];
          }
        }
        setFormErrors(Object.keys(mapped).length > 0 ? mapped : { general: err.message });
      } else {
        setFormErrors({
          general: getErrorMessage(err),
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) {
      return;
    }

    setDeleting(true);
    setError('');
    try {
      await deleteDoctorSchedule(pendingDelete.schedule.id, user!.token);
      setPendingDelete(null);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <div className="mb-6">
        <Link to="/doctors" state={location.state} className="text-sm font-medium text-blue-600 hover:text-blue-700">
          ← {t('doctorDetail.backToDoctors')}
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-700 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white dark:bg-gray-800 shadow-md p-12 text-center text-sm text-gray-500">
          {t('doctorDetail.loading')}
        </div>
      ) : !doctor ? null : (
        <>
          <div className="rounded-2xl bg-white dark:bg-gray-800 shadow-md p-8 mb-6">
            <div className="flex items-center gap-4">
              <Avatar name={`${doctor.firstName ?? ''} ${doctor.lastName ?? ''}`} size="lg" />
              <div>
                <h1 className="text-2xl font-semibold text-gray-800 dark:text-gray-100">
                  {doctor.firstName ?? '—'} {doctor.lastName ?? ''}
                </h1>
                {doctor.specialization && (
                  <div className="mt-1.5">
                    <Badge color="blue">{doctor.specialization}</Badge>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-gray-100 pt-6">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{t('common.email')}</p>
                <p className="mt-1 text-sm font-medium text-gray-800 dark:text-gray-100 dark:text-gray-100">{doctor.email ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{t('common.phone')}</p>
                <p className="mt-1 text-sm font-medium text-gray-800 dark:text-gray-100 dark:text-gray-100">{doctor.phone ?? '—'}</p>
              </div>
            </div>
          </div>

          <div className="mb-4">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">{t('doctorDetail.weeklySchedule')}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('doctorDetail.weeklyScheduleSubtitle')}</p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-gray-800 shadow-md overflow-hidden">
            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {WEEKDAYS.map((day) => {
                const schedule = scheduleForDay(day);
                const isEditing = editingDay === day;

                return (
                  <div key={day} className="px-6 py-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-gray-800 dark:text-gray-100">{translateDayOfWeek(t, day)}</p>
                        {!isEditing &&
                          (schedule ? (
                            <p className="text-sm text-gray-600 dark:text-gray-300 mt-0.5">
                              {formatHour(schedule.startHour)}–{formatHour(schedule.endHour)}
                            </p>
                          ) : (
                            <p className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">{t('doctorDetail.notScheduled')}</p>
                          ))}
                      </div>

                      {!isEditing && canManage && (
                        <div className="flex gap-2 shrink-0">
                          {schedule ? (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(schedule)}
                                className="rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                              >
                                {t('common.edit')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete({ schedule: schedule.schedule, day })}
                                className="rounded-lg border border-red-200 dark:border-red-800 px-3 py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                              >
                                {t('common.remove')}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startAdd(day)}
                              className="rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                            >
                              {t('doctorDetail.addSchedule')}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isEditing && (
                      <form
                        onSubmit={(e) => handleSubmit(e, day)}
                        noValidate
                        className="mt-4 rounded-lg bg-gray-50 dark:bg-gray-800/60 p-4"
                      >
                        {formErrors.general && (
                          <div className="mb-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-700 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                            {formErrors.general}
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label
                              className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                              htmlFor={`start-${day}`}
                            >
                              {t('doctorDetail.startHour')}
                            </label>
                            <input
                              id={`start-${day}`}
                              type="number"
                              min={START_HOUR_RANGE.min}
                              max={START_HOUR_RANGE.max}
                              value={form.startHour}
                              onChange={(e) =>
                                setForm((prev) => ({ ...prev, startHour: e.target.value }))
                              }
                              className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 ${
                                formErrors.startHour
                                  ? 'border-red-400 dark:border-red-600 bg-red-50 dark:bg-red-950/40'
                                  : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700'
                              }`}
                            />
                            {formErrors.startHour && (
                              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{formErrors.startHour}</p>
                            )}
                          </div>

                          <div>
                            <label
                              className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1"
                              htmlFor={`end-${day}`}
                            >
                              {t('doctorDetail.endHour')}
                            </label>
                            <input
                              id={`end-${day}`}
                              type="number"
                              min={END_HOUR_RANGE.min}
                              max={END_HOUR_RANGE.max}
                              value={form.endHour}
                              onChange={(e) =>
                                setForm((prev) => ({ ...prev, endHour: e.target.value }))
                              }
                              className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 ${
                                formErrors.endHour
                                  ? 'border-red-400 dark:border-red-600 bg-red-50 dark:bg-red-950/40'
                                  : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700'
                              }`}
                            />
                            {formErrors.endHour && (
                              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{formErrors.endHour}</p>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 flex justify-end gap-3">
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={saving}
                            className="rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                          >
                            {t('common.cancel')}
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                          >
                            {saving ? t('common.saving') : t('common.save')}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-md p-6 w-full max-w-sm">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2">{t('doctorDetail.removeScheduleTitle')}</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
              <Trans
                i18nKey="doctorDetail.removeScheduleBody"
                values={{ day: translateDayOfWeek(t, pendingDelete.day) }}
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
                {deleting ? t('doctorDetail.removing') : t('common.remove')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
