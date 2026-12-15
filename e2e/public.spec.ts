// The visitor: landing (both paths, spec 104), pricing in their country, demo, sign-up, call-back form, legal pages.
import { expect, test } from '@playwright/test';
import { fitsWidth, isMobile, shot } from './helpers.ts';

test('the landing reads well and fits the screen, for both visitors @visual', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('vos factures et vos clients');
  await expect(page.locator('.b-copy .b-fine')).toContainText('sans limite de durée');
  await expect(page.locator('.b-pain')).toHaveCount(4);
  await shot(page, info, '01-landing-owner');
  await fitsWidth(page);
  for (const part of ['.b-pains', '.b-morning', '.b-process', '.b-start', '.b-demo-band', '.b-free', '.b-faq']) {
    await page.locator(part).scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await shot(page, info, `02-landing${part.replace('.b', '')}`);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('radio', { name: /Je travaille sur un chantier/u }).click();
  await expect(page.locator('h1')).toContainText('même quand le réseau coupe');
  await expect(page.locator('.b-gestures li')).toHaveCount(4);
  await shot(page, info, '03-landing-site');
  await fitsWidth(page);
  // The visitor comes back as the same person.
  await page.reload();
  await expect(page.locator('h1')).toContainText('même quand le réseau coupe');
  expect(errors, 'JavaScript errors on the landing').toEqual([]);
});

test('pricing follows the country chosen', async ({ page }, info) => {
  await page.goto('/tarifs');
  const select = page.locator('.s-country select');
  await expect(select).toBeVisible();
  await select.selectOption('FR');
  await expect(select).toHaveValue('FR');
  await expect(page.locator('.s-plans article')).toHaveCount(4);
  await shot(page, info, '04-pricing');
  await fitsWidth(page);
});

test('the main actions lead somewhere', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('a[href="/signup"]').first()).toBeVisible();
  await expect(page.locator('a[href="/demo"]').first()).toBeVisible();
  await expect(page.locator('footer a[href="/tarifs#rappel"]')).toHaveCount(1);
  for (const path of ['/demo', '/signup', '/login', '/tarifs']) {
    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
  }
});

test('the call-back form asks only the name and a way to reach', async ({ page }, info) => {
  await page.goto('/tarifs#rappel', { waitUntil: 'networkidle' });
  const form = page.locator('#rappel form');
  await expect(form.locator('label i')).toHaveCount(2);
  await form.locator('input[name="name"]').fill('Test automatique (E2E)');
  await form.locator('input[name="reach"]').fill(`e2e-${Date.now()}@interco.struo.test`);
  await shot(page, info, '05-callback-filled');
  await form.locator('button[type="submit"]').click();
  await expect(page.locator('#rappel .s-sent')).toBeVisible();
  await shot(page, info, '06-callback-sent');
});

test('the legal pages open and fit @visual', async ({ page }, info) => {
  for (const path of ['/mentions-legales', '/confidentialite', '/cookies', '/conditions', '/traitement-donnees']) {
    // WebKit: the router finishes its first navigation after « load »; starting the next page before
    // that is reported as an interrupted navigation. Wait until the page has settled.
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.locator('.ed-doc-hero h1')).toBeVisible();
    await expect(page.locator('body')).toContainText('contact@kete.digital');
    await fitsWidth(page);
  }
  await page.goto('/confidentialite');
  await shot(page, info, '07-legal-privacy');
});

test('the office installs like an app, in the person’s language', async ({ request }) => {
  const fr = await (await request.get('/api/app/manifest', { headers: { 'accept-language': 'fr-FR' } })).json() as { start_url: string; display: string; lang: string; icons: unknown[] };
  expect(fr).toMatchObject({ start_url: '/app', display: 'standalone', lang: 'fr' });
  expect(fr.icons.length).toBeGreaterThan(1);
  const en = await (await request.get('/api/app/manifest', { headers: { 'accept-language': 'en-GB' } })).json() as { lang: string };
  expect(en.lang).toBe('en');
  expect((await request.get('/offline.html')).status()).toBe(200);
});

test('a click on a counted link reaches the audience before the page leaves', async ({ page }) => {
  // Staging has no Umami: a stand-in records what would be sent, across the navigation.
  await page.addInitScript(() => {
    (window as unknown as { umami: unknown }).umami = {
      track: (payload: (props: Record<string, unknown>) => Record<string, unknown>) => {
        const sent = typeof payload === 'function' ? payload({}) : { name: payload };
        localStorage.setItem('e2e-events', JSON.stringify([...JSON.parse(localStorage.getItem('e2e-events') ?? '[]'), sent]));
        return Promise.resolve();
      },
    };
  });
  await page.route('**/signup', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<p>signup</p>' }));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.locator('a[data-umami-event="lp-signup-hero"]').click();
  await page.waitForURL(/\/signup/u);
  const events = await page.evaluate(() => JSON.parse(localStorage.getItem('e2e-events') ?? '[]') as { name: string; url: string; referrer: string }[]);
  expect(events).toContainEqual(expect.objectContaining({ name: 'lp-signup-hero', url: '/', referrer: '' }));
});
