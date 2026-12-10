# Spec 102 — Every country, both languages, a demo in euros

Status: built, 2026-12-10.

## Why

1. Only 32 countries could be chosen (sign-up, settings, pricing, clients): a company from Japan or
   Brazil could not find its own. The list held a VAT preset per country, and was limited to the
   countries whose VAT we knew. That is not a reason: the VAT is a preset the company edits.
2. The landing had to read as well in English as in French, captures included.
3. The landing showed euros, but « Voir la démo » opened a company in FCFA.

## What

1. `features/settings/countries.ts`: 244 inhabited countries with their official currency
   (ISO 4217). The VAT preset is kept for the 32 known countries and is `null` elsewhere: the
   sign-up field is then empty and required. Decimals follow each currency (yen 0, euro 2,
   Kuwaiti dinar 3) through `currencyDecimals`, already based on ISO 4217.
2. Landing: the captures exist in French and English (`public/landing/soft/*-en.webp`) and follow
   the reader's language. English plan names (migration 0047, only where empty), « active sites »
   in the limits, and the plan-limit errors say where to change plan, as in French.
3. Demo: the fictional company is created in France, in euros, VAT 20 %. Amounts keep the
   original scale and are written in whole euros at the fixed parity (`eur()` in
   `scripts/demo-company.ts`). Demo copies are made again at each version, so a deployment
   renews them. Texts typed in the demo (notes, reports) stay in French.

## Proof

1. `countries.test.ts`: every country has a known currency, a flag and a name in French and
   English; decimals for JPY, EUR, KWD; no VAT preset where unknown; any country recognised from
   the browser's language.
2. Captures in `captures/`: landing and pricing in English, desktop and phone, no overflow, no error.
