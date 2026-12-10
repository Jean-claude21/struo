// Pricing (spec 101): moved off the landing. The free plan first, then the paid plans at the
// visitor's country price (never converted, « on quote » until the founder turns prices on), and the
// call-back form (spec 045). Same « soft » look as the landing.
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { SiteFooter, SiteHeader } from '@/components/Site.tsx';
import { formatMoney } from '@/components/ui.tsx';
import { planWords } from '@/components/PlanWords.tsx';
import { COUNTRY_COOKIE, sortedCountries } from '@/features/settings/countries.ts';
import { getPlans, sendContactRequest } from '@/features/settings/server.ts';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';
import { trackEvent, trackSuccess } from '@/lib/audience.ts';

export const Route = createFileRoute('/tarifs')({
  loader: () => getPlans(),
  head: () => ({ meta: [{ title: 'Struo · Tarifs' }] }),
  component: Pricing,
});

function CountryPick({ country }: { country: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  // Country names come from Intl, which the server and the browser may spell differently: the full
  // list is built in the browser, the server renders only the current country.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const countries = useMemo(() => (mounted ? sortedCountries(locale) : sortedCountries(locale).filter((item) => item.code === country)), [locale, mounted, country]);
  const choose = async (code: string) => {
    trackEvent('lp-country', { country: code });
    document.cookie = `${COUNTRY_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
    await router.invalidate();
  };
  return (
    <label className="s-country">{t('lp.country')}
      <select value={country} onChange={(event) => void choose(event.target.value)}>
        {countries.map((item) => <option key={item.code} value={item.code} suppressHydrationWarning>{item.name} · {item.currency}</option>)}
      </select>
    </label>
  );
}

function CallBack() {
  const { t } = useI18n();
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    setState('sending');
    try {
      await sendContactRequest({ data: { name: text('name'), company: text('company') || null, reach: text('reach'), activeSites: text('sites') ? Number(text('sites')) : null, message: '', website: text('website') } });
      setState('sent');
      trackSuccess('contact-sent');
    } catch {
      setState('error');
      trackEvent('contact-error');
    }
  };
  if (state === 'sent') return <p className="s-sent" role="status"><Check size={18} aria-hidden="true" />{t('lp.final.sent')}</p>;
  return (
    <form className="s-form" onSubmit={(event) => void submit(event)}>
      <label><span>{t('lp.final.name')} <i aria-hidden="true">*</i></span><input name="name" required aria-required="true" maxLength={120} autoComplete="name" /></label>
      <label><span>{t('lp.final.company')}</span><input name="company" maxLength={160} autoComplete="organization" /></label>
      <label><span>{t('lp.final.reach')} <i aria-hidden="true">*</i></span><input name="reach" required aria-required="true" minLength={3} maxLength={160} autoComplete="tel" /></label>
      <label><span>{t('lp.final.sites')}</span><input name="sites" type="number" min={0} max={10000} inputMode="numeric" /></label>
      <input name="website" tabIndex={-1} autoComplete="off" className="s-trap" aria-hidden="true" />
      <p className="s-req"><i aria-hidden="true">*</i> {t('lp.final.required')}</p>
      {state === 'error' ? <p className="s-error" role="alert">{t('lp.final.error')}</p> : null}
      <button type="submit" className="s-btn s-main s-big" disabled={state === 'sending'} data-umami-event="lp-contact">{state === 'sending' ? t('lp.final.sending') : t('lp.final.send')}</button>
    </form>
  );
}

function Pricing() {
  const { t, locale } = useI18n();
  const { plans, currency, country } = Route.useLoaderData();
  const free = plans.find((plan) => plan.code === 'free');
  const paid = plans.filter((plan) => plan.code !== 'free');
  const priced = paid.some((plan) => plan.priceMinor > 0 && plan.code !== 'enterprise');
  const tagline = (code: string, fallback: string) => (['starter', 'pro', 'enterprise'].includes(code) ? t(`lp.pricing.${code}` as MessageKey) : fallback);
  const limitLines = (plan: (typeof plans)[number]) => [
    plan.maxUsers ? t('landing.users', { n: plan.maxUsers }) : t('landing.usersUnlimited'),
    plan.maxProjects ? t('landing.projects', { n: plan.maxProjects }) : t('landing.projectsUnlimited'),
  ];
  return (
    <div className="soft">
      <SiteHeader />
      <main>
        <section className="s-pricing" aria-labelledby="pricing-title">
          <div className="s-pricing-head">
            <h1 id="pricing-title">{t('lp.pricing.title1')} <em>{t('lp.pricing.title2')}</em></h1>
            <p className="s-lead">{priced ? t('lp.pricing.leadPriced', { currency }) : t('lp.pricing.leadQuote')}</p>
            <CountryPick country={country} />
          </div>
          <div className="s-plans">
            {free ? (
              <article>
                <span className="s-plan-name">{t('lp.freePlan')}</span>
                <h2>{new Intl.NumberFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { style: 'currency', currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(0)} <small>{t('lp.pricing.perMonth')}</small></h2>
                <p>{t('lp.freeTag')}</p>
                <ul>{[t('lp.allFeatures'), ...limitLines(free)].map((line) => <li key={line}><Check size={15} aria-hidden="true" />{line}</li>)}</ul>
                <a className="s-btn s-main" href="/signup" data-umami-event="lp-plan-free">{t('lp.free.create')}</a>
              </article>
            ) : null}
            {paid.map((plan) => {
              const words = planWords(plan, locale);
              const price = plan.priceMinor > 0 && plan.code !== 'enterprise';
              return (
                <article key={plan.code} className={words.highlight ? 's-featured' : undefined}>
                  <span className="s-plan-name">{words.name}{words.highlight ? <b>{t('lp.offer.recommended')}</b> : null}</span>
                  <h2>{price ? <>{formatMoney(locale, plan.priceMinor, plan.currencyCode)} <small>{t('lp.pricing.perMonth')}</small></> : t('lp.pricing.onQuote')}</h2>
                  <p>{tagline(plan.code, words.tagline)}</p>
                  <ul>
                    {words.highlight ? <li><Check size={15} aria-hidden="true" />{t('lp.pricing.setup')}</li> : null}
                    {limitLines(plan).map((line) => <li key={line}><Check size={15} aria-hidden="true" />{line}</li>)}
                    {plan.code === 'enterprise' ? <li><Check size={15} aria-hidden="true" />{t('lp.pricing.dedicated')}</li> : null}
                  </ul>
                  <a className="s-btn s-line" href="#rappel" data-umami-event={`lp-plan-${plan.code}`}>{t('lp.pricing.talk')}</a>
                </article>
              );
            })}
          </div>
          <ul className="s-risk">{t('lp.pricing.risk').split('|').map((item) => <li key={item}><Check size={15} aria-hidden="true" />{item}</li>)}</ul>
        </section>

        <section className="s-callback" id="rappel" aria-labelledby="callback-title">
          <div>
            <h2 id="callback-title">{t('lp.final.formTitle')}</h2>
            <p className="s-lead">{t('lp.final.lead')}</p>
            <a className="s-under" href="/demo" data-umami-event="lp-demo-pricing">{t('lp.demo')}</a>
          </div>
          <CallBack />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
