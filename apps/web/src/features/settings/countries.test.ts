// Spec 102: every country is offered, with a real currency, a flag and a name in both languages.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { currencyDecimals } from '@struo/core';
import { COUNTRIES, countryFromLanguages, sortedCountries } from './countries.ts';

const flags = path.resolve(import.meta.dirname, '../../../public/flags');

describe('countries', () => {
  it('offers every inhabited country', () => {
    expect(Object.keys(COUNTRIES).length).toBeGreaterThanOrEqual(240);
    for (const code of ['JP', 'BR', 'IN', 'AU', 'MX', 'ZA', 'KW', 'VN']) expect(COUNTRIES[code], code).toBeDefined();
  });

  it('gives each country a currency the browser knows, a flag and a name in French and English', () => {
    const known = new Set(Intl.supportedValuesOf('currency'));
    known.add('XCG'); // Caribbean guilder (2025), newer than some ICU builds
    for (const [code, { currency }] of Object.entries(COUNTRIES)) {
      expect(known.has(currency), `${code} ${currency}`).toBe(true);
      expect(existsSync(path.join(flags, `${code}.svg`)), `flag ${code}`).toBe(true);
    }
    for (const locale of ['fr', 'en']) for (const item of sortedCountries(locale)) expect(item.name, item.code).not.toBe(item.code);
  });

  it('keeps the decimals of each currency (yen 0, euro 2, Kuwaiti dinar 3)', () => {
    expect(currencyDecimals(COUNTRIES.JP!.currency)).toBe(0);
    expect(currencyDecimals(COUNTRIES.FR!.currency)).toBe(2);
    expect(currencyDecimals(COUNTRIES.KW!.currency)).toBe(3);
  });

  it('leaves the VAT to the company where no preset is known, and recognises any country from the language', () => {
    expect(COUNTRIES.JP!.vat).toBeNull();
    expect(COUNTRIES.FR!.vat).toBe(20);
    expect(countryFromLanguages('pt-BR,pt;q=0.9')).toBe('BR');
  });
});
