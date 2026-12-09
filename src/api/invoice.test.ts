import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadInvoice } from './invoice';

describe('downloadInvoice', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests the invoice blob against the invoice service URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('pdf-bytes', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await downloadInvoice(42, 'pdf', 'en', 'tok', 60);

    expect(await result.text()).toBe('pdf-bytes');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://invoice.test/api/billing/42?format=pdf&language=en&utcOffsetMinutes=60',
      { headers: { Authorization: 'Bearer tok' } },
    );
  });

  it('never calls fetch when the invoice service URL is missing', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('VITE_INVOICE_SERVICE_URL', '');

    try {
      await expect(downloadInvoice(42, 'pdf', 'en', 'tok', 60)).rejects.toThrow(/VITE_INVOICE_SERVICE_URL/);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      vi.stubEnv('VITE_INVOICE_SERVICE_URL', 'http://invoice.test');
    }
  });
});
