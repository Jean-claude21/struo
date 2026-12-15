// Regenerates src/features/settings/names.gen.ts (spec 103): node apps/web/scripts/gen-names.cjs
const { createRequire } = require('module');
const fs = require('fs');
const { chromium } = createRequire(require('path').resolve(__dirname, '../../../package.json'))('@playwright/test');
const src = fs.readFileSync(require('path').resolve(__dirname, '../src/features/settings/countries.ts'), 'utf8');
const pairs = [...src.matchAll(/\b([A-Z]{2}): \{ currency: '([A-Z]{3})'/g)].map((m) => [m[1], m[2]]);
(async () => {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await b.newPage();
  const data = await p.evaluate((pairs) => {
    const out = {};
    for (const locale of ['fr', 'en']) {
      const region = new Intl.DisplayNames([locale], { type: 'region' }); const money = new Intl.DisplayNames([locale], { type: 'currency' });
      const countries = pairs.map(([code]) => [code, region.of(code) ?? code]).sort((a, b) => a[1].localeCompare(b[1], locale));
      const currencies = Object.fromEntries([...new Set(pairs.map(([, c]) => c))].sort().map((c) => [c, money.of(c) ?? c]));
      out[locale] = { countries, currencies };
    }
    return out;
  }, pairs);
  await b.close();
  const body = `// Generated once from Chrome's Intl.DisplayNames (spec 103) and committed: the server (Node) and the
// browser have different ICU data, so names computed on each side differed (« R.A.S. chinoise de Hong
// Kong » / « Hong Kong ») and broke hydration. Regenerate: node apps/web/scripts/gen-names.cjs.
export const NAMES: Record<'fr' | 'en', { countries: [string, string][]; currencies: Record<string, string> }> = ${JSON.stringify(data)};
`;
  fs.writeFileSync(require('path').resolve(__dirname, '../src/features/settings/names.gen.ts'), body);
  console.log('countries', data.fr.countries.length, 'currencies', Object.keys(data.fr.currencies).length, 'bytes', body.length, data.fr.countries.find((c) => c[0] === 'HK'));
})();
