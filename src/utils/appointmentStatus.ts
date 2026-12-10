import type { BadgeColor } from '../components/Badge';
import type { AppointmentStatus } from '../types/appointment';

export const APPOINTMENT_STATUSES: AppointmentStatus[] = ['Pending', 'Completed', 'Cancelled', 'Missed'];

interface StatusStyle {
  bg: string;
  border: string;
  text: string;
  dot: string;
  badge: BadgeColor;
}

export const STATUS_STYLES: Record<AppointmentStatus, StatusStyle> = {
  Pending: { bg: 'bg-amber-100 dark:bg-amber-900/50', border: 'border-amber-300 dark:border-amber-700', text: 'text-amber-900 dark:text-amber-200', dot: 'bg-amber-500', badge: 'amber' },
  Completed: { bg: 'bg-green-100 dark:bg-green-900/50', border: 'border-green-300 dark:border-green-700', text: 'text-green-900 dark:text-green-200', dot: 'bg-green-500', badge: 'green' },
  Cancelled: { bg: 'bg-red-100 dark:bg-red-900/50', border: 'border-red-300 dark:border-red-700', text: 'text-red-900 dark:text-red-200', dot: 'bg-red-500', badge: 'red' },
  Missed: { bg: 'bg-gray-200 dark:bg-gray-700', border: 'border-gray-300 dark:border-gray-600', text: 'text-gray-700 dark:text-gray-300', dot: 'bg-gray-500', badge: 'gray' },
};
