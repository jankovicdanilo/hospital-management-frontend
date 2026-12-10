import type { ReactNode } from 'react';

export type BadgeColor = 'blue' | 'green' | 'amber' | 'red' | 'gray';

const colorClasses: Record<BadgeColor, string> = {
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  green: 'bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  red: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  gray: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
};

interface BadgeProps {
  children: ReactNode;
  color?: BadgeColor;
}

export default function Badge({ children, color = 'gray' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${colorClasses[color]}`}
    >
      {children}
    </span>
  );
}
