import type {
  ProcedureCreateRequestDto,
  ProcedureCreateResponseDto,
  ProcedureListDto,
  ProcedureResponseDto,
  ProcedureUpdateRequestDto,
  ProcedureUpdateResponseDto,
} from '../types/procedure';
import { throwApiError, authHeaders, requireBaseUrl } from './apiErrors';

function queryBaseUrl(): string {
  return requireBaseUrl(import.meta.env.VITE_QUERY_SERVICE_SERVICE_URL, 'VITE_QUERY_SERVICE_SERVICE_URL');
}

function commandBaseUrl(): string {
  return requireBaseUrl(import.meta.env.VITE_COMMAND_SERVICE_SERVICE_URL, 'VITE_COMMAND_SERVICE_SERVICE_URL');
}

export async function getProcedures(pageNumber: number, pageSize: number, token: string): Promise<{ items: ProcedureListDto[]; totalCount: number }> {
  const response = await fetch(`${queryBaseUrl()}/api/procedure?pageNumber=${pageNumber}&pageSize=${pageSize}`, {
    headers: authHeaders(token),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<{ items: ProcedureListDto[]; totalCount: number }>;
}

export async function getProcedureById(
  id: number,
  token: string,
): Promise<ProcedureResponseDto> {
  const response = await fetch(`${queryBaseUrl()}/api/procedure/${id}`, {
    headers: authHeaders(token),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<ProcedureResponseDto>;
}

export async function createProcedure(
  data: ProcedureCreateRequestDto,
  token: string,
): Promise<ProcedureCreateResponseDto> {
  const response = await fetch(`${commandBaseUrl()}/api/procedure`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<ProcedureCreateResponseDto>;
}

export async function updateProcedure(
  id: number,
  data: ProcedureUpdateRequestDto,
  token: string,
): Promise<ProcedureUpdateResponseDto> {
  const response = await fetch(`${commandBaseUrl()}/api/procedure/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.json() as Promise<ProcedureUpdateResponseDto>;
}

export async function deleteProcedure(id: number, token: string): Promise<void> {
  const response = await fetch(`${commandBaseUrl()}/api/procedure/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });

  if (!response.ok) {
    return throwApiError(response);
  }
}
