import type {
  DoctorCreateRequestDto,
  DoctorResponseDto,
  DoctorUpdateRequestDto,
} from '../types/doctor';
import { throwApiError, authHeaders, requireBaseUrl } from './apiErrors';

function queryBaseUrl(): string {
  return requireBaseUrl(import.meta.env.VITE_QUERY_SERVICE_SERVICE_URL, 'VITE_QUERY_SERVICE_SERVICE_URL');
}

function commandBaseUrl(): string {
  return requireBaseUrl(import.meta.env.VITE_COMMAND_SERVICE_SERVICE_URL, 'VITE_COMMAND_SERVICE_SERVICE_URL');
}

export async function getDoctors(
  pageNumber: number,
  pageSize: number,
  token: string,
  search?: string,
): Promise<{ items: DoctorResponseDto[]; totalCount: number }> {
  const searchParam = search ? `&search=${encodeURIComponent(search)}` : '';
  const response = await fetch(
    `${queryBaseUrl()}/api/doctor?pageNumber=${pageNumber}&pageSize=${pageSize}${searchParam}`,
    { headers: authHeaders(token) },
  );

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<{ items: DoctorResponseDto[]; totalCount: number }>;
}

export async function getPopularDoctors(count: number, token: string): Promise<DoctorResponseDto[]> {
  const response = await fetch(`${queryBaseUrl()}/api/doctor/popular?count=${count}`, {
    headers: authHeaders(token),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<DoctorResponseDto[]>;
}

export async function getDoctorById(id: number, token: string): Promise<DoctorResponseDto> {
  const response = await fetch(`${queryBaseUrl()}/api/doctor/${id}`, {
    headers: authHeaders(token),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<DoctorResponseDto>;
}

export async function createDoctor(
  data: DoctorCreateRequestDto,
  token: string,
): Promise<DoctorResponseDto> {
  const response = await fetch(`${commandBaseUrl()}/api/doctor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<DoctorResponseDto>;
}

export async function updateDoctor(
  data: DoctorUpdateRequestDto,
  token: string,
): Promise<DoctorResponseDto> {
  const response = await fetch(`${commandBaseUrl()}/api/doctor`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<DoctorResponseDto>;
}

export async function deleteDoctor(id: number, token: string): Promise<void> {
  const response = await fetch(`${commandBaseUrl()}/api/doctor/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });

  if (!response.ok) {
    return throwApiError(response);
  }
}
