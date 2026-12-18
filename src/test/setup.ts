import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import '../i18n';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

vi.stubGlobal('ResizeObserver', ResizeObserverStub);

if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

vi.stubEnv('VITE_AUTH_SERVICE_URL', 'http://auth.test');
vi.stubEnv('VITE_QUERY_SERVICE_SERVICE_URL', 'http://query.test');
vi.stubEnv('VITE_COMMAND_SERVICE_SERVICE_URL', 'http://command.test');
vi.stubEnv('VITE_APPOINTMENT_SERVICE_URL', 'http://appointment.test');
vi.stubEnv('VITE_INVOICE_SERVICE_URL', 'http://invoice.test');
vi.stubEnv('VITE_STATISTICS_SERVICE_URL', 'http://statistics.test');
