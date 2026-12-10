import { describe, it, expect } from 'vitest';
import en from './locales/en.json';
import me from './locales/me.json';

function collectKeys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    collectKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('i18n locale parity', () => {
  it('has the exact same set of translation keys in en.json and me.json', () => {
    const enKeys = collectKeys(en).sort();
    const meKeys = collectKeys(me).sort();
    expect(meKeys).toEqual(enKeys);
  });

  it('has no empty translation values in either locale', () => {
    const enValues = collectKeysWithValues(en);
    const meValues = collectKeysWithValues(me);

    for (const [key, value] of [...enValues, ...meValues]) {
      expect(value.trim(), `empty translation for "${key}"`).not.toBe('');
    }
  });
});

function collectKeysWithValues(value: unknown, prefix = ''): [string, string][] {
  if (typeof value === 'string') {
    return [[prefix, value]];
  }
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    collectKeysWithValues(child, prefix ? `${prefix}.${key}` : key),
  );
}
