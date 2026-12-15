import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AuthLayout from './AuthLayout';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import i18n from '../i18n';
import { SESSION_STORAGE_KEY, seedLoggedInUser } from '../test-utils/fakeSession';

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <ThemeProvider>
        <AuthProvider>
          <Routes>
            <Route element={<AuthLayout />}>
              <Route path="/dashboard" element={<div>Dashboard content</div>} />
              <Route path="/patients" element={<div>Patients content</div>} />
            </Route>
            <Route path="/login" element={<div>Login page</div>} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('AuthLayout', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    void i18n.changeLanguage('en');
  });

  it('redirects to /login when nobody is authenticated', () => {
    renderLayout();
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('shows the brand as a link to the dashboard, nav links, and the theme/language/user/logout controls in a single navbar', () => {
    seedLoggedInUser('Admin');
    renderLayout();

    const brandLink = screen.getByRole('link', { name: 'Hospital Management' });
    expect(brandLink).toBeInTheDocument();
    expect(brandLink).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument();
    expect(screen.getByText('Dashboard content')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Toggle theme' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Language' })).toBeInTheDocument();
    expect(screen.getByText('admin')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it('logs out and clears the stored session when the logout button is clicked', () => {
    seedLoggedInUser('Admin');
    renderLayout();
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('toggles the theme when the theme button is clicked', () => {
    seedLoggedInUser('Admin');
    renderLayout();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Toggle theme' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('switches the active language from the language select', () => {
    seedLoggedInUser('Admin');
    renderLayout();
    fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), {
      target: { value: 'me' },
    });
    expect(localStorage.getItem('language')).toBe('me');
  });

  it('only shows role-gated links for permitted roles', () => {
    seedLoggedInUser('Doctor');
    renderLayout();

    expect(screen.getByRole('link', { name: 'Appointments' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Statistics' })).not.toBeInTheDocument();
  });

  describe('mobile hamburger menu', () => {
    it('is closed by default and opens the menu when the hamburger button is clicked', () => {
      seedLoggedInUser('Admin');
      renderLayout();

      const hamburger = screen.getByRole('button', { name: 'Menu' });
      expect(hamburger).toHaveAttribute('aria-expanded', 'false');
      expect(document.getElementById('mobile-nav-menu')).not.toBeInTheDocument();

      fireEvent.click(hamburger);

      expect(hamburger).toHaveAttribute('aria-expanded', 'true');
      const mobileMenu = document.getElementById('mobile-nav-menu');
      expect(mobileMenu).toBeInTheDocument();
      expect(within(mobileMenu!).getByRole('link', { name: 'Patients' })).toBeInTheDocument();
    });

    it('only shows role-gated links for permitted roles inside the mobile menu', () => {
      seedLoggedInUser('Doctor');
      renderLayout();

      fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
      const mobileMenu = within(document.getElementById('mobile-nav-menu')!);

      expect(mobileMenu.getByRole('link', { name: 'Appointments' })).toBeInTheDocument();
      expect(mobileMenu.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
      expect(mobileMenu.queryByRole('link', { name: 'Statistics' })).not.toBeInTheDocument();
    });

    it('shows the logged-in user name and a logout button at the bottom of the mobile menu', () => {
      seedLoggedInUser('Admin');
      renderLayout();

      fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
      const mobileMenu = within(document.getElementById('mobile-nav-menu')!);

      expect(mobileMenu.getByText('admin')).toBeInTheDocument();
      expect(mobileMenu.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
    });

    it('logs out when the mobile menu logout button is clicked', () => {
      seedLoggedInUser('Admin');
      renderLayout();

      fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
      const mobileMenu = within(document.getElementById('mobile-nav-menu')!);
      fireEvent.click(mobileMenu.getByRole('button', { name: 'Log out' }));

      expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
      expect(screen.getByText('Login page')).toBeInTheDocument();
    });

    it('closes the menu after a navigation link is chosen', () => {
      seedLoggedInUser('Admin');
      renderLayout();

      fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
      const mobileMenu = within(document.getElementById('mobile-nav-menu')!);
      fireEvent.click(mobileMenu.getByRole('link', { name: 'Patients' }));

      expect(document.getElementById('mobile-nav-menu')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes the menu and refocuses the hamburger button on Escape', () => {
      seedLoggedInUser('Admin');
      renderLayout();

      const hamburger = screen.getByRole('button', { name: 'Menu' });
      fireEvent.click(hamburger);
      expect(document.getElementById('mobile-nav-menu')).toBeInTheDocument();

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(document.getElementById('mobile-nav-menu')).not.toBeInTheDocument();
      expect(hamburger).toHaveAttribute('aria-expanded', 'false');
      expect(hamburger).toHaveFocus();
    });

    it('moves focus to the first link when the menu opens', () => {
      seedLoggedInUser('Admin');
      renderLayout();

      fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
      const mobileMenu = within(document.getElementById('mobile-nav-menu')!);

      expect(mobileMenu.getByRole('link', { name: 'Patients' })).toHaveFocus();
    });

    it('closes the menu when clicking outside the header', () => {
      seedLoggedInUser('Admin');
      renderLayout();

      fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
      expect(document.getElementById('mobile-nav-menu')).toBeInTheDocument();

      fireEvent.mouseDown(document.body);

      expect(document.getElementById('mobile-nav-menu')).not.toBeInTheDocument();
    });
  });
});
