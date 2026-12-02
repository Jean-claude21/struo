// Product screens for the landing (spec 088): real panels of the demo company, at 2x, saved as WebP
// (the browser encodes them, no image tool needed). Run against a local server with a fresh seed:
//   BASE=http://localhost:3000 node scripts/landing-captures.mjs apps/web/public/landing/ed
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const out = process.argv[2]; const base = process.env.BASE ?? 'http://localhost:3001';
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'fr-FR', reducedMotion: 'reduce' });
const p = await ctx.newPage();
const hide = '.demo-bar,.push-prompt,.feedback-fab{display:none!important} .page-enter,.page-enter *{animation:none!important}';
async function go(path) { await p.goto(base + path, { waitUntil: 'networkidle' }); await p.addStyleTag({ content: hide }); await p.waitForTimeout(1500); }
async function save(name, buffer) {
  const webp = await p.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.86).split(',')[1];
  }, buffer.toString('base64'));
  writeFileSync(`${out}/${name}.webp`, Buffer.from(webp, 'base64')); console.log(name);
}
const panel = (text) => p.locator('section.panel').filter({ has: p.locator('.panel-h h2', { hasText: text }) }).first();
async function union(name, locators, pad = 0) {
  const boxes = []; for (const l of locators) boxes.push(await l.boundingBox());
  const x = Math.min(...boxes.map((b) => b.x)) - pad, y = Math.min(...boxes.map((b) => b.y)) - pad;
  const r = Math.max(...boxes.map((b) => b.x + b.width)) + pad, btm = Math.max(...boxes.map((b) => b.y + b.height)) + pad;
  await save(name, await p.screenshot({ clip: { x, y, width: r - x, height: btm - y }, fullPage: true }));
}
await p.goto(`${base}/api/demo/start?role=owner`, { waitUntil: 'networkidle', timeout: 90000 });
await go('/app');
await save('cap-owner-today', await p.screenshot());
await union('crop-attention', [panel('À traiter')]);
await union('crop-cash', [panel('Trésorerie')]);
await go('/app/finance');
await union('crop-finance', [p.locator('.grid.kpis').first(), panel('Ancienneté')]);
await save('cap-owner-finance', await p.screenshot());
await go('/app/indicators');
await save('cap-owner-indicators', await p.screenshot());
await p.goto(`${base}/api/demo/start?role=engineer`, { waitUntil: 'networkidle', timeout: 90000 });
await go('/app/field');
await save('cap-engineer-field', await p.screenshot());
await union('crop-report', [p.locator('section.panel, .panel').nth(1)]);
await go('/app/planning');
await save('cap-engineer-planning', await p.screenshot());
await b.close();
