import type { Role, User } from '../types/auth';

function base64url(obj: unknown): string {
  return btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A JWT-shaped (but unsigned) token, good enough for AuthContext's own exp check. */
export function makeToken(expiresInSeconds = 3600): string {
  const header = base64url({ alg: 'none', typ: 'JWT' });
  const payload = base64url({ exp: Math.floor(Date.now() / 1000) + expiresInSeconds });
  return `${header}.${payload}.sig`;
}

export function makeUser(overrides: Partial<User> = {}): User {
  return {
    username: 'alice',
    email: 'alice@example.com',
    role: 'Admin' as Role,
    doctorId: null,
    token: makeToken(),
    ...overrides,
  };
}
