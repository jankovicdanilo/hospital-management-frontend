import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider, SESSION_STORAGE_KEY } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import type { User } from '../types/auth';
import { makeUser } from './fixtures';

export function loginAs(user: User): void {
  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
}

interface RenderWithAuthOptions {
  user?: User | null;
  route?: string;
}

/** Renders `ui` behind a logged-in session (sessionStorage + AuthProvider), the same way a real page reload restores it. */
export function renderWithAuth(ui: ReactElement, { user = makeUser(), route = '/' }: RenderWithAuthOptions = {}) {
  if (user) {
    loginAs(user);
  }
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}
