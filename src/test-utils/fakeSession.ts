import type { Role } from '../types/auth';

export const SESSION_STORAGE_KEY = 'hospital_session';

function buildToken(expiresInSeconds: number): string {
  const payload = { exp: Math.floor(Date.now() / 1000) + expiresInSeconds };
  return `header.${btoa(JSON.stringify(payload))}.signature`;
}

export function seedLoggedInUser(role: Role = 'Admin', username = 'admin', doctorId: number | null = null): void {
  sessionStorage.setItem(
    SESSION_STORAGE_KEY,
    JSON.stringify({
      username,
      email: `${username}@example.com`,
      role,
      doctorId,
      token: buildToken(3600),
    }),
  );
}
