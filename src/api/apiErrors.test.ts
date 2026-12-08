import { describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  authHeaders,
  getErrorMessage,
  requireBaseUrl,
  setUnauthorizedHandler,
  throwApiError,
} from './apiErrors';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('throwApiError', () => {
  it('maps a business-rule error body to message and errorCode', async () => {
    const response = jsonResponse(404, { message: 'Patient not found.', errorCode: 'NOT_FOUND' });

    await expect(throwApiError(response)).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Patient not found.',
      errorCode: 'NOT_FOUND',
      status: 404,
    });
  });

  it('maps a field-level validation error body including the errors map', async () => {
    const response = jsonResponse(400, {
      message: 'Validation failed.',
      errorCode: 'VALIDATION_FAILED',
      errors: { Email: ['Email is required.'] },
    });

    await expect(throwApiError(response)).rejects.toMatchObject({
      errorCode: 'VALIDATION_FAILED',
      errors: { Email: ['Email is required.'] },
    });
  });

  it('falls back to a generic error when the body is empty', async () => {
    const response = new Response('', { status: 405 });

    await expect(throwApiError(response)).rejects.toMatchObject({
      errorCode: 'UNKNOWN_ERROR',
      status: 405,
    });
  });

  it('falls back to a generic error when the body is not valid JSON', async () => {
    const response = new Response('<html>not json</html>', { status: 502 });

    await expect(throwApiError(response)).rejects.toMatchObject({
      errorCode: 'UNKNOWN_ERROR',
      status: 502,
    });
  });

  it('falls back to a generic error when the body is valid JSON missing a message', async () => {
    const response = jsonResponse(409, { errorCode: 'CONFLICT' });

    await expect(throwApiError(response)).rejects.toMatchObject({
      errorCode: 'UNKNOWN_ERROR',
      status: 409,
    });
  });

  it('calls the unauthorized handler on a 401, in addition to throwing', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    try {
      const response = jsonResponse(401, { message: 'Expired.', errorCode: 'UNAUTHORIZED' });
      await expect(throwApiError(response)).rejects.toBeInstanceOf(ApiError);
      expect(handler).toHaveBeenCalledTimes(1);
    } finally {
      setUnauthorizedHandler(null);
    }
  });

  it('does not call the unauthorized handler for other statuses', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    try {
      await expect(throwApiError(jsonResponse(403, { message: 'Forbidden.', errorCode: 'FORBIDDEN' }))).rejects.toBeInstanceOf(
        ApiError,
      );
      expect(handler).not.toHaveBeenCalled();
    } finally {
      setUnauthorizedHandler(null);
    }
  });
});

describe('authHeaders', () => {
  it('builds a Bearer authorization header', () => {
    expect(authHeaders('abc123')).toEqual({ Authorization: 'Bearer abc123' });
  });
});

describe('requireBaseUrl', () => {
  it('returns the value when set', () => {
    expect(requireBaseUrl('http://example.test', 'VITE_X')).toBe('http://example.test');
  });

  it('throws, naming the missing variable, instead of letting a caller build an "undefined…" URL', () => {
    expect(() => requireBaseUrl(undefined, 'VITE_X')).toThrow(/VITE_X/);
    expect(() => requireBaseUrl('', 'VITE_X')).toThrow(/VITE_X/);
  });
});

describe('getErrorMessage', () => {
  it('returns a friendly message for a network failure', () => {
    const err = new TypeError('Failed to fetch');
    expect(getErrorMessage(err)).toBeTruthy();
    expect(getErrorMessage(err)).not.toMatch(/Failed to fetch/);
  });

  it('returns the error message for a regular Error (including ApiError)', () => {
    const err = new ApiError('Patient not found.', 'NOT_FOUND', 404);
    expect(getErrorMessage(err)).toBe('Patient not found.');
  });

  it('returns a generic message for a non-Error value', () => {
    expect(getErrorMessage('oops')).toBeTruthy();
  });
});
