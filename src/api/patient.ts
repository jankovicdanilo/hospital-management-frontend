import type {
  PatientCreateRequestDto,
  PatientCreateResponseDto,
  PatientGetByIdDto,
  PatientListDto,
  PatientUpdateRequestDto,
  PatientUpdateResponseDto,
} from '../types/patient';
import { throwApiError, authHeaders, requireBaseUrl } from './apiErrors';

function queryBaseUrl(): string {
  return requireBaseUrl(import.meta.env.VITE_QUERY_SERVICE_SERVICE_URL, 'VITE_QUERY_SERVICE_SERVICE_URL');
}

function commandBaseUrl(): string {
  return requireBaseUrl(import.meta.env.VITE_COMMAND_SERVICE_SERVICE_URL, 'VITE_COMMAND_SERVICE_SERVICE_URL');
}

export async function getPatients(
  pageNumber: number,
  pageSize: number,
  token: string,
  search?: string,
): Promise<{ items: PatientListDto[]; totalCount: number }> {
  const searchParam = search ? `&search=${encodeURIComponent(search)}` : '';
  const response = await fetch(
    `${queryBaseUrl()}/api/patient?pageNumber=${pageNumber}&pageSize=${pageSize}${searchParam}`,
    { headers: authHeaders(token) },
  );

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<{ items: PatientListDto[]; totalCount: number }>;
}

export async function getPopularPatients(count: number, token: string): Promise<PatientListDto[]> {
  const response = await fetch(`${queryBaseUrl()}/api/patient/popular?count=${count}`, {
    headers: authHeaders(token),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<PatientListDto[]>;
}

export async function getPatientById(id: number, token: string): Promise<PatientGetByIdDto> {
  const response = await fetch(`${queryBaseUrl()}/api/patient/${id}`, {
    headers: authHeaders(token),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<PatientGetByIdDto>;
}

export async function createPatient(
  data: PatientCreateRequestDto,
  token: string,
): Promise<PatientCreateResponseDto> {
  const response = await fetch(`${commandBaseUrl()}/api/patient`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<PatientCreateResponseDto>;
}

export async function updatePatient(
  data: PatientUpdateRequestDto,
  token: string,
): Promise<PatientUpdateResponseDto> {
  const response = await fetch(`${commandBaseUrl()}/api/patient`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<PatientUpdateResponseDto>;
}

export async function deletePatient(id: number, token: string): Promise<void> {
  const response = await fetch(`${commandBaseUrl()}/api/patient/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });

  if (!response.ok) {
    return throwApiError(response);
  }
}
