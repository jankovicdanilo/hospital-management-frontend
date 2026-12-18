import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, SESSION_STORAGE_KEY, useAuth } from './AuthContext';
import { throwApiError } from '../api/apiErrors';
import { makeToken, makeUser } from '../test/fixtures';

function Probe() {
  const { user, login, logout } = useAuth();
  return (
    <div>
      <p data-testid="user">{user ? user.username : 'anonymous'}</p>
      <button onClick={() => login(makeUser({ username: 'bob' }))}>login</button>
      <button onClick={logout}>logout</button>
    </div>
  );
}

describe('AuthProvider session persistence', () => {
  it('login stores the session, and a fresh mount (simulated reload) restores it', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    await user.click(screen.getByText('login'));

    expect(screen.getByTestId('user')).toHaveTextContent('bob');
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toContain('"username":"bob"');

    unmount();

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('user')).toHaveTextContent('bob');
  });

  it('logout clears both the in-memory user and sessionStorage', async () => {
    const user = userEvent.setup();
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(makeUser({ username: 'carol' })));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('user')).toHaveTextContent('carol');

    await user.click(screen.getByText('logout'));

    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('discards a tampered (non-JSON) stored session and shows the user as logged out', () => {
    sessionStorage.setItem(SESSION_STORAGE_KEY, 'not-json');

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('discards a stored session with the wrong shape', () => {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ username: 'dave' }));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('discards a stored session whose token has already expired', () => {
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify(makeUser({ username: 'erin', token: makeToken(-3600) })),
    );

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('logs out when the shared unauthorizedHandler fires (a 401 elsewhere in the app)', async () => {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(makeUser({ username: 'frank' })));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('user')).toHaveTextContent('frank');

    const response = new Response(JSON.stringify({ message: 'Expired.', errorCode: 'UNAUTHORIZED' }), { status: 401 });
    await act(async () => {
      await throwApiError(response).catch(() => {});
    });

    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });
});
