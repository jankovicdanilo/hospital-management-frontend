import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { createPatient, getPatientById, updatePatient } from '../api/patient';
import { ApiError, getErrorMessage } from '../api/apiErrors';

interface FormState {
  name: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
}

type FormErrors = Partial<Record<keyof FormState, string>>;

const emptyForm: FormState = { name: '', lastName: '', email: '', phone: '', dateOfBirth: '' };

export default function PatientFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

  const [form, setForm] = useState<FormState>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setServerError('');

    getPatientById(Number(id), user!.token)
      .then((patient) => {
        if (cancelled) {
          return;
        }
        setForm({
          name: patient.name,
          lastName: patient.lastName,
          email: patient.email,
          phone: patient.phone ?? '',
          dateOfBirth: patient.dateOfBirth,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setServerError(getErrorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, isEdit, user]);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function validate(): boolean {
    const errors: FormErrors = {};
    if (!form.name.trim()) {
      errors.name = t('common.firstNameRequired');
    }
    if (!form.lastName.trim()) {
      errors.lastName = t('common.lastNameRequired');
    }
    if (!form.email.trim()) {
      errors.email = t('common.emailRequired');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      errors.email = t('common.emailInvalid');
    }
    if (!form.dateOfBirth) {
      errors.dateOfBirth = t('patientForm.dobRequired');
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    setServerError('');
    setSaving(true);

    try {
      const payload = {
        name: form.name.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        dateOfBirth: form.dateOfBirth,
      };

      if (isEdit) {
        await updatePatient({ id: Number(id), ...payload }, user!.token);
      } else {
        await createPatient(payload, user!.token);
      }

      navigate('/patients', { replace: true, state: isEdit ? location.state : undefined });
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        const mapped: FormErrors = {};
        for (const [field, messages] of Object.entries(err.errors)) {
          const key = (field.charAt(0).toLowerCase() + field.slice(1)) as keyof FormState;
          if (key in emptyForm) {
            mapped[key] = messages[0];
          }
        }
        setFieldErrors((prev) => ({ ...prev, ...mapped }));
      } else {
        setServerError(getErrorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-gray-100">
          {isEdit ? t('patientForm.editTitle') : t('patientForm.addTitle')}
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          {isEdit ? t('patientForm.editSubtitle') : t('patientForm.addSubtitle')}
        </p>
      </div>

      <div className="rounded-2xl bg-white dark:bg-gray-800 shadow-md p-8">
        {serverError && (
          <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-700 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {serverError}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">{t('patientForm.loading')}</div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1" htmlFor="name">
                  {t('common.firstName')}
                </label>
                <input
                  id="name"
                  type="text"
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ${
                    fieldErrors.name ? 'border-red-400 dark:border-red-600 bg-red-50 dark:bg-red-950/40' : 'border-gray-300 dark:border-gray-600'
                  }`}
                />
                {fieldErrors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.name}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1" htmlFor="lastName">
                  {t('common.lastName')}
                </label>
                <input
                  id="lastName"
                  type="text"
                  value={form.lastName}
                  onChange={(e) => updateField('lastName', e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ${
                    fieldErrors.lastName ? 'border-red-400 dark:border-red-600 bg-red-50 dark:bg-red-950/40' : 'border-gray-300 dark:border-gray-600'
                  }`}
                />
                {fieldErrors.lastName && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.lastName}</p>
                )}
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1" htmlFor="email">
                {t('common.email')}
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ${
                  fieldErrors.email ? 'border-red-400 dark:border-red-600 bg-red-50 dark:bg-red-950/40' : 'border-gray-300 dark:border-gray-600'
                }`}
              />
              {fieldErrors.email && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.email}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1" htmlFor="phone">
                  {t('common.phone')} <span className="text-gray-400 dark:text-gray-500 font-normal">{t('common.optional')}</span>
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ${
                    fieldErrors.phone ? 'border-red-400 dark:border-red-600 bg-red-50 dark:bg-red-950/40' : 'border-gray-300 dark:border-gray-600'
                  }`}
                />
                {fieldErrors.phone && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.phone}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1" htmlFor="dateOfBirth">
                  {t('common.dateOfBirth')}
                </label>
                <input
                  id="dateOfBirth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => updateField('dateOfBirth', e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ${
                    fieldErrors.dateOfBirth ? 'border-red-400 dark:border-red-600 bg-red-50 dark:bg-red-950/40' : 'border-gray-300 dark:border-gray-600'
                  }`}
                />
                {fieldErrors.dateOfBirth && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.dateOfBirth}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Link
                to="/patients"
                state={location.state}
                className="rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                {t('common.cancel')}
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? t('common.saving') : isEdit ? t('common.saveChanges') : t('patientForm.addTitle')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
