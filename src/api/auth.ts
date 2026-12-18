import type { LoginRequest, User } from '../types/auth';
import { requireBaseUrl, throwApiError } from './apiErrors';

function baseUrl(): string {
  return requireBaseUrl(import.meta.env.VITE_AUTH_SERVICE_URL, 'VITE_AUTH_SERVICE_URL');
}

export async function loginRequest(credentials: LoginRequest): Promise<User> {
  const response = await fetch(`${baseUrl()}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<User>;
}
