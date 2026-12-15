// Country → currency, VAT (%) and the usual defaults (spec 044, shared by spec 045). These are presets
// a company can edit, not rules: Struo is international and opening a country is configuration.
// Names come from a fixed table generated from Intl.DisplayNames (names.gen.ts): the same on the server and in the browser.
// Spec 102: every inhabited country with its official currency (ISO 4217). The VAT is a preset only
// where we know it; elsewhere the company types its own at sign-up (null = no preset).
import { NAMES } from './names.gen.ts';

export const COUNTRIES: Record<string, { currency: string; vat: number | null }> = {
  AD: { currency: 'EUR', vat: null }, AE: { currency: 'AED', vat: null }, AF: { currency: 'AFN', vat: null }, AG: { currency: 'XCD', vat: null },
  AI: { currency: 'XCD', vat: null }, AL: { currency: 'ALL', vat: null }, AM: { currency: 'AMD', vat: null }, AO: { currency: 'AOA', vat: null },
  AR: { currency: 'ARS', vat: null }, AS: { currency: 'USD', vat: null }, AT: { currency: 'EUR', vat: null }, AU: { currency: 'AUD', vat: null },
  AW: { currency: 'AWG', vat: null }, AX: { currency: 'EUR', vat: null }, AZ: { currency: 'AZN', vat: null }, BA: { currency: 'BAM', vat: null },
  BB: { currency: 'BBD', vat: null }, BD: { currency: 'BDT', vat: null }, BE: { currency: 'EUR', vat: 21 }, BF: { currency: 'XOF', vat: 18 },
  BG: { currency: 'EUR', vat: null }, BH: { currency: 'BHD', vat: null }, BI: { currency: 'BIF', vat: null }, BJ: { currency: 'XOF', vat: 18 },
  BL: { currency: 'EUR', vat: null }, BM: { currency: 'BMD', vat: null }, BN: { currency: 'BND', vat: null }, BO: { currency: 'BOB', vat: null },
  BQ: { currency: 'USD', vat: null }, BR: { currency: 'BRL', vat: null }, BS: { currency: 'BSD', vat: null }, BT: { currency: 'BTN', vat: null },
  BW: { currency: 'BWP', vat: null }, BY: { currency: 'BYN', vat: null }, BZ: { currency: 'BZD', vat: null }, CA: { currency: 'CAD', vat: 5 },
  CC: { currency: 'AUD', vat: null }, CD: { currency: 'CDF', vat: 16 }, CF: { currency: 'XAF', vat: null }, CG: { currency: 'XAF', vat: 18 },
  CH: { currency: 'CHF', vat: 8.1 }, CI: { currency: 'XOF', vat: 18 }, CK: { currency: 'NZD', vat: null }, CL: { currency: 'CLP', vat: null },
  CM: { currency: 'XAF', vat: 19.25 }, CN: { currency: 'CNY', vat: null }, CO: { currency: 'COP', vat: null }, CR: { currency: 'CRC', vat: null },
  CU: { currency: 'CUP', vat: null }, CV: { currency: 'CVE', vat: null }, CW: { currency: 'XCG', vat: null }, CX: { currency: 'AUD', vat: null },
  CY: { currency: 'EUR', vat: null }, CZ: { currency: 'CZK', vat: null }, DE: { currency: 'EUR', vat: 19 }, DJ: { currency: 'DJF', vat: null },
  DK: { currency: 'DKK', vat: null }, DM: { currency: 'XCD', vat: null }, DO: { currency: 'DOP', vat: null }, DZ: { currency: 'DZD', vat: 19 },
  EC: { currency: 'USD', vat: null }, EE: { currency: 'EUR', vat: null }, EG: { currency: 'EGP', vat: null }, EH: { currency: 'MAD', vat: null },
  ER: { currency: 'ERN', vat: null }, ES: { currency: 'EUR', vat: 21 }, ET: { currency: 'ETB', vat: null }, FI: { currency: 'EUR', vat: null },
  FJ: { currency: 'FJD', vat: null }, FK: { currency: 'FKP', vat: null }, FM: { currency: 'USD', vat: null }, FO: { currency: 'DKK', vat: null },
  FR: { currency: 'EUR', vat: 20 }, GA: { currency: 'XAF', vat: 18 }, GB: { currency: 'GBP', vat: 20 }, GD: { currency: 'XCD', vat: null },
  GE: { currency: 'GEL', vat: null }, GF: { currency: 'EUR', vat: null }, GG: { currency: 'GBP', vat: null }, GH: { currency: 'GHS', vat: 15 },
  GI: { currency: 'GIP', vat: null }, GL: { currency: 'DKK', vat: null }, GM: { currency: 'GMD', vat: null }, GN: { currency: 'GNF', vat: 18 },
  GP: { currency: 'EUR', vat: null }, GQ: { currency: 'XAF', vat: null }, GR: { currency: 'EUR', vat: null }, GT: { currency: 'GTQ', vat: null },
  GU: { currency: 'USD', vat: null }, GW: { currency: 'XOF', vat: null }, GY: { currency: 'GYD', vat: null }, HK: { currency: 'HKD', vat: null },
  HN: { currency: 'HNL', vat: null }, HR: { currency: 'EUR', vat: null }, HT: { currency: 'HTG', vat: null }, HU: { currency: 'HUF', vat: null },
  ID: { currency: 'IDR', vat: null }, IE: { currency: 'EUR', vat: null }, IL: { currency: 'ILS', vat: null }, IM: { currency: 'GBP', vat: null },
  IN: { currency: 'INR', vat: null }, IO: { currency: 'USD', vat: null }, IQ: { currency: 'IQD', vat: null }, IR: { currency: 'IRR', vat: null },
  IS: { currency: 'ISK', vat: null }, IT: { currency: 'EUR', vat: 22 }, JE: { currency: 'GBP', vat: null }, JM: { currency: 'JMD', vat: null },
  JO: { currency: 'JOD', vat: null }, JP: { currency: 'JPY', vat: null }, KE: { currency: 'KES', vat: 16 }, KG: { currency: 'KGS', vat: null },
  KH: { currency: 'KHR', vat: null }, KI: { currency: 'AUD', vat: null }, KM: { currency: 'KMF', vat: null }, KN: { currency: 'XCD', vat: null },
  KP: { currency: 'KPW', vat: null }, KR: { currency: 'KRW', vat: null }, KW: { currency: 'KWD', vat: null }, KY: { currency: 'KYD', vat: null },
  KZ: { currency: 'KZT', vat: null }, LA: { currency: 'LAK', vat: null }, LB: { currency: 'LBP', vat: null }, LC: { currency: 'XCD', vat: null },
  LI: { currency: 'CHF', vat: null }, LK: { currency: 'LKR', vat: null }, LR: { currency: 'LRD', vat: null }, LS: { currency: 'LSL', vat: null },
  LT: { currency: 'EUR', vat: null }, LU: { currency: 'EUR', vat: 17 }, LV: { currency: 'EUR', vat: null }, LY: { currency: 'LYD', vat: null },
  MA: { currency: 'MAD', vat: 20 }, MC: { currency: 'EUR', vat: null }, MD: { currency: 'MDL', vat: null }, ME: { currency: 'EUR', vat: null },
  MF: { currency: 'EUR', vat: null }, MG: { currency: 'MGA', vat: 20 }, MH: { currency: 'USD', vat: null }, MK: { currency: 'MKD', vat: null },
  ML: { currency: 'XOF', vat: 18 }, MM: { currency: 'MMK', vat: null }, MN: { currency: 'MNT', vat: null }, MO: { currency: 'MOP', vat: null },
  MP: { currency: 'USD', vat: null }, MQ: { currency: 'EUR', vat: null }, MR: { currency: 'MRU', vat: null }, MS: { currency: 'XCD', vat: null },
  MT: { currency: 'EUR', vat: null }, MU: { currency: 'MUR', vat: null }, MV: { currency: 'MVR', vat: null }, MW: { currency: 'MWK', vat: null },
  MX: { currency: 'MXN', vat: null }, MY: { currency: 'MYR', vat: null }, MZ: { currency: 'MZN', vat: null }, NA: { currency: 'NAD', vat: null },
  NC: { currency: 'XPF', vat: null }, NE: { currency: 'XOF', vat: 19 }, NF: { currency: 'AUD', vat: null }, NG: { currency: 'NGN', vat: 7.5 },
  NI: { currency: 'NIO', vat: null }, NL: { currency: 'EUR', vat: null }, NO: { currency: 'NOK', vat: null }, NP: { currency: 'NPR', vat: null },
  NR: { currency: 'AUD', vat: null }, NU: { currency: 'NZD', vat: null }, NZ: { currency: 'NZD', vat: null }, OM: { currency: 'OMR', vat: null },
  PA: { currency: 'PAB', vat: null }, PE: { currency: 'PEN', vat: null }, PF: { currency: 'XPF', vat: null }, PG: { currency: 'PGK', vat: null },
  PH: { currency: 'PHP', vat: null }, PK: { currency: 'PKR', vat: null }, PL: { currency: 'PLN', vat: null }, PM: { currency: 'EUR', vat: null },
  PN: { currency: 'NZD', vat: null }, PR: { currency: 'USD', vat: null }, PS: { currency: 'ILS', vat: null }, PT: { currency: 'EUR', vat: 23 },
  PW: { currency: 'USD', vat: null }, PY: { currency: 'PYG', vat: null }, QA: { currency: 'QAR', vat: null }, RE: { currency: 'EUR', vat: null },
  RO: { currency: 'RON', vat: null }, RS: { currency: 'RSD', vat: null }, RU: { currency: 'RUB', vat: null }, RW: { currency: 'RWF', vat: 18 },
  SA: { currency: 'SAR', vat: null }, SB: { currency: 'SBD', vat: null }, SC: { currency: 'SCR', vat: null }, SD: { currency: 'SDG', vat: null },
  SE: { currency: 'SEK', vat: null }, SG: { currency: 'SGD', vat: null }, SH: { currency: 'SHP', vat: null }, SI: { currency: 'EUR', vat: null },
  SJ: { currency: 'NOK', vat: null }, SK: { currency: 'EUR', vat: null }, SL: { currency: 'SLE', vat: null }, SM: { currency: 'EUR', vat: null },
  SN: { currency: 'XOF', vat: 18 }, SO: { currency: 'SOS', vat: null }, SR: { currency: 'SRD', vat: null }, SS: { currency: 'SSP', vat: null },
  ST: { currency: 'STN', vat: null }, SV: { currency: 'USD', vat: null }, SX: { currency: 'XCG', vat: null }, SY: { currency: 'SYP', vat: null },
  SZ: { currency: 'SZL', vat: null }, TC: { currency: 'USD', vat: null }, TD: { currency: 'XAF', vat: 18 }, TG: { currency: 'XOF', vat: 18 },
  TH: { currency: 'THB', vat: null }, TJ: { currency: 'TJS', vat: null }, TK: { currency: 'NZD', vat: null }, TL: { currency: 'USD', vat: null },
  TM: { currency: 'TMT', vat: null }, TN: { currency: 'TND', vat: 19 }, TO: { currency: 'TOP', vat: null }, TR: { currency: 'TRY', vat: null },
  TT: { currency: 'TTD', vat: null }, TV: { currency: 'AUD', vat: null }, TW: { currency: 'TWD', vat: null }, TZ: { currency: 'TZS', vat: null },
  UA: { currency: 'UAH', vat: null }, UG: { currency: 'UGX', vat: null }, US: { currency: 'USD', vat: 0 }, UY: { currency: 'UYU', vat: null },
  UZ: { currency: 'UZS', vat: null }, VA: { currency: 'EUR', vat: null }, VC: { currency: 'XCD', vat: null }, VE: { currency: 'VES', vat: null },
  VG: { currency: 'USD', vat: null }, VI: { currency: 'USD', vat: null }, VN: { currency: 'VND', vat: null }, VU: { currency: 'VUV', vat: null },
  WF: { currency: 'XPF', vat: null }, WS: { currency: 'WST', vat: null }, XK: { currency: 'EUR', vat: null }, YE: { currency: 'YER', vat: null },
  YT: { currency: 'EUR', vat: null }, ZA: { currency: 'ZAR', vat: null }, ZM: { currency: 'ZMW', vat: null }, ZW: { currency: 'USD', vat: null },
};

/** The cookie that remembers the country a visitor picked on the public pages. */
export const COUNTRY_COOKIE = 'struo_country';
/** When nothing tells us the visitor's country. */
export const DEFAULT_COUNTRY = 'FR';

export const isCountry = (value: unknown): value is string => typeof value === 'string' && value in COUNTRIES;

const namesOf = (locale: string) => NAMES[locale === 'en' ? 'en' : 'fr'];

/** The country's name in the reader's language, from the fixed table (same on server and browser). */
export function countryName(code: string, locale: string): string {
  return namesOf(locale).countries.find(([key]) => key === code)?.[1] ?? code;
}

/** The currency's name in the reader's language (fixed table, see `names.gen.ts`). */
export function currencyName(code: string, locale: string): string {
  return namesOf(locale).currencies[code] ?? code;
}

/** Countries sorted by their name in the reader's language (order fixed in the table). */
export function sortedCountries(locale: string): { code: string; name: string; currency: string; vat: number | null }[] {
  return namesOf(locale).countries.filter(([code]) => code in COUNTRIES).map(([code, name]) => ({ code, name, ...COUNTRIES[code]! }));
}

/** The region part of a language tag list (« fr-FR,fr;q=0.9 » → FR), when it is a known country. */
export function countryFromLanguages(header: string | null | undefined): string | null {
  for (const part of (header ?? '').split(',')) {
    const region = part.split(';')[0]?.trim().split('-')[1]?.toUpperCase();
    if (isCountry(region)) return region;
  }
  return null;
}
