import type { VersionInfo } from '../types/version';
import { requireBaseUrl, throwApiError } from './apiErrors';

function baseUrl(): string {
  return requireBaseUrl(import.meta.env.VITE_AUTH_SERVICE_URL, 'VITE_AUTH_SERVICE_URL');
}

export async function getVersion(): Promise<VersionInfo> {
  const response = await fetch(`${baseUrl()}/version`);

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<VersionInfo>;
}
