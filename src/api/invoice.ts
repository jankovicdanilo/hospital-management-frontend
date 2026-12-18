import { throwApiError, authHeaders, requireBaseUrl } from './apiErrors';

function baseUrl(): string {
  return requireBaseUrl(import.meta.env.VITE_INVOICE_SERVICE_URL, 'VITE_INVOICE_SERVICE_URL');
}

export type InvoiceFormat = 'pdf' | 'docx';

export async function downloadInvoice(
  appointmentId: number,
  format: InvoiceFormat,
  language: string,
  token: string,
  utcOffsetMinutes: number,
): Promise<Blob> {
  const response = await fetch(
    `${baseUrl()}/api/billing/${appointmentId}?format=${format}&language=${language}&utcOffsetMinutes=${utcOffsetMinutes}`,
    { headers: authHeaders(token) },
  );

  if (!response.ok) {
    return throwApiError(response);
  }

  return response.blob();
}
