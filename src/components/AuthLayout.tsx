import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, Moon, Sun, X } from 'lucide-react';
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

function mobileNavLinkClassName({ isActive }: { isActive: boolean }): string {
  return `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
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
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const firstMobileLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    firstMobileLinkRef.current?.focus();

    function handleClickOutside(e: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        hamburgerRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  function handleLogout() {
    setMenuOpen(false);
    logout();
    navigate('/login', { replace: true });
  }

  const navItems = [
    { to: '/patients', label: t('nav.patients') },
    { to: '/doctors', label: t('nav.doctors') },
    { to: '/procedures', label: t('nav.procedures') },
    ...(permissions.canUseAppointments(user.role) ? [{ to: '/appointments', label: t('nav.appointments') }] : []),
    ...(permissions.canViewStatistics(user.role) ? [{ to: '/statistics', label: t('nav.statistics') }] : []),
    ...(permissions.canManageUsers(user.role) ? [{ to: '/users', label: t('nav.users') }] : []),
  ];

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 flex flex-col">
      <header
        ref={headerRef}
        className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-100 dark:border-gray-700"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <Link
              to="/dashboard"
              className="text-lg font-semibold text-gray-800 dark:text-gray-100 whitespace-nowrap hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              {t('nav.appName')}
            </Link>
            <nav className="hidden md:flex flex-wrap items-center gap-1">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className={navLinkClassName}>
                  {item.label}
                </NavLink>
              ))}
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
            <div className="hidden md:flex items-center gap-3 sm:gap-4">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400 whitespace-nowrap">{user.username}</span>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-gray-300 dark:border-gray-600 px-5 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
              >
                {t('nav.logout')}
              </button>
            </div>
            <button
              type="button"
              ref={hamburgerRef}
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-menu"
              aria-label={t('nav.menu')}
              className="md:hidden rounded-lg border border-gray-300 dark:border-gray-600 p-2 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div
            id="mobile-nav-menu"
            className="md:hidden border-t border-gray-100 dark:border-gray-700 px-4 sm:px-6 py-3"
          >
            <nav aria-label={t('nav.menu')} className="flex flex-col gap-1">
              {navItems.map((item, index) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  ref={index === 0 ? firstMobileLinkRef : undefined}
                  className={mobileNavLinkClassName}
                  onClick={closeMenu}
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 border-t border-gray-100 dark:border-gray-700 pt-3 flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-gray-500 dark:text-gray-400 whitespace-nowrap">{user.username}</span>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-gray-300 dark:border-gray-600 px-5 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
              >
                {t('nav.logout')}
              </button>
            </div>
          </div>
        )}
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
