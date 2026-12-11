import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import VersionLabel from './VersionLabel';
import { setLanguage, type Language } from '../i18n';
import { permissions } from '../auth/permissions';

function navLinkClassName({ isActive }: { isActive: boolean }): string {
  return `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-gray-100'
  }`;
}

export default function AuthLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex flex-col">
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-100 dark:border-gray-700">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <Link
              to="/dashboard"
              className="text-lg font-semibold text-gray-800 dark:text-gray-100 whitespace-nowrap hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              {t('nav.appName')}
            </Link>
            <nav className="flex flex-wrap items-center gap-1">
              <NavLink to="/patients" className={navLinkClassName}>
                {t('nav.patients')}
              </NavLink>
              <NavLink to="/doctors" className={navLinkClassName}>
                {t('nav.doctors')}
              </NavLink>
              <NavLink to="/procedures" className={navLinkClassName}>
                {t('nav.procedures')}
              </NavLink>
              {permissions.canUseAppointments(user.role) && (
                <NavLink to="/appointments" className={navLinkClassName}>
                  {t('nav.appointments')}
                </NavLink>
              )}
              {permissions.canViewStatistics(user.role) && (
                <NavLink to="/statistics" className={navLinkClassName}>
                  {t('nav.statistics')}
                </NavLink>
              )}
              {permissions.canManageUsers(user.role) && (
                <NavLink to="/users" className={navLinkClassName}>
                  {t('nav.users')}
                </NavLink>
              )}
            </nav>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <button
              onClick={toggleTheme}
              aria-label={t('nav.toggleTheme')}
              className="rounded-lg border border-gray-300 dark:border-gray-600 p-2 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <select
              value={i18n.language === 'me' ? 'me' : 'en'}
              onChange={(e) => setLanguage(e.target.value as Language)}
              aria-label={t('nav.language')}
              className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2.5 py-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 outline-none hover:bg-gray-50 dark:hover:bg-gray-700 focus:ring-2 focus:ring-blue-500 transition-colors"
            >
              <option value="en">EN</option>
              <option value="me">ME</option>
            </select>
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400 whitespace-nowrap">{user.username}</span>
            <button
              onClick={handleLogout}
              className="rounded-lg border border-gray-300 dark:border-gray-600 px-5 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
            >
              {t('nav.logout')}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
        <div className="mx-auto max-w-6xl px-6 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
          {t('nav.footer', { year: new Date().getFullYear() })}
          <VersionLabel prefix=" · " />
        </div>
      </footer>
    </div>
  );
}
