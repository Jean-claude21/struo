// Public landing (spec 080, redrawn by spec 088): « Build your company as well as you build », written
// with the Kete Product Framework (docs/product/strategy-sheet.md). Spec 088 keeps the story and the
// words, and changes how it is shown: real product screens, cropped on what proves the point and
// readable; one signature moment (the day's signals arriving in the hero); motion that settles
// from a visible state and stops for people who asked for less motion; no generated photographs.
// Styles under `.ed2` (classes h-), header/footer `.ed`.
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, Camera, Check, FileCheck2, Plus, Minus, ShieldAlert, WalletCards, X } from 'lucide-react';
import { COUNTRY_COOKIE, sortedCountries } from '@/features/settings/countries.ts';
import { EdFooter, EdHeader } from '@/components/Editorial.tsx';
import { formatMoney } from '@/components/ui.tsx';
import { planWords } from '@/components/PlanWords.tsx';
import { getPlans, sendContactRequest } from '@/features/settings/server.ts';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';
import { trackEvent, trackSuccess } from '@/lib/audience.ts';

export const Route = createFileRoute('/')({
  loader: () => getPlans(),
  component: Landing,
});

const IMG = '/landing/ed';

/** The five roles, each with a real screen of the demo company (phones for the field and the client). */
const ROLES = [
  { key: 'owner', image: 'cap-owner-today', phone: false },
  { key: 'engineer', image: 'cap-engineer-field', phone: false },
  { key: 'site_lead', image: 'cap-field-home', phone: true },
  { key: 'accountant', image: 'cap-owner-finance', phone: false },
  { key: 'client', image: 'cap-client-home', phone: true },
] as const;
type RoleKey = (typeof ROLES)[number]['key'];

/** The four pillars, each shown by the part of a real screen that proves it. */
const PILLARS = [
  { key: 'f', image: 'crop-finance', phone: false },
  { key: 'o', image: 'crop-report', phone: false },
  { key: 'a', image: 'crop-attention', phone: false },
  { key: 'c', image: 'cap-client-home', phone: true },
] as const;

/** The kinds of signal Struo raises during a day (each one exists in the product). */
const SIGNALS = [
  { key: 's1', icon: Camera },
  { key: 's2', icon: WalletCards },
  { key: 's3', icon: ShieldAlert },
  { key: 's4', icon: FileCheck2 },
] as const;

// Starting value of one working hour per currency: an editable assumption, never a claim.
const HOURLY: Record<string, number> = {
  EUR: 15, USD: 18, GBP: 15, CAD: 25, CHF: 35, MAD: 80, TND: 15, DZD: 600, XOF: 2500, XAF: 2500,
  NGN: 3500, GHS: 60, KES: 600, RWF: 3500, CDF: 8000, GNF: 25000, MGA: 12000,
};

const calm = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Elements marked `data-reveal` settle in once, when they enter the screen. Visible by default. */
function useReveal() {
  useEffect(() => {
    const root = document.querySelector('.ed2');
    if (!root || calm() || !('IntersectionObserver' in window)) return;
    const nodes = [...root.querySelectorAll<HTMLElement>('[data-reveal]')];
    const fold = window.innerHeight * 0.92;
    for (const node of nodes) if (node.getBoundingClientRect().top > fold) node.classList.add('h-wait');
    root.classList.add('h-motion');
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('h-wait');
        watch.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    for (const node of nodes) watch.observe(node);
    // A fast scroll can jump over an element without it ever intersecting: reveal what is passed.
    let frame = 0;
    const sweep = () => {
      frame = 0;
      for (const node of root.querySelectorAll<HTMLElement>('[data-reveal].h-wait')) {
        if (node.getBoundingClientRect().top < window.innerHeight) { node.classList.remove('h-wait'); watch.unobserve(node); }
      }
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(sweep); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { watch.disconnect(); window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, []);
}

/** A number that rolls to its new value (instantly for people who asked for less motion). */
function Rolling({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (calm()) { setShown(value); from.current = value; return; }
    const start = performance.now(); const a = from.current; let frame = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 650);
      const eased = 1 - 2 ** (-10 * k);
      const next = a + (value - a) * (k === 1 ? 1 : eased);
      setShown(next); from.current = next;
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{format(shown)}</>;
}

/** A range whose filled part follows the value. */
function Slider({ label, value, min, max, step = 1, shown, onChange }: { label: string; value: number; min: number; max: number; step?: number; shown: string; onChange: (n: number) => void }) {
  return (
    <label className="h-slider">
      <span>{label}</span><output>{shown}</output>
      <input type="range" min={min} max={max} step={step} value={value} style={{ ['--p' as string]: `${((value - min) / (max - min)) * 100}%` }} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

/** The visitor's own estimate, in their currency. */
function Calculator({ currency, country }: { currency: string; country: string }) {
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
  const [people, setPeople] = useState(3);
  const [hours, setHours] = useState(5.5);
  const [cost, setCost] = useState(HOURLY[currency] ?? 15);
  const [share, setShare] = useState(25);
  useEffect(() => setCost(HOURLY[currency] ?? 15), [currency]);
  const win = ((people * hours * 52) / 12) * (share / 100);
  const [used, setUsed] = useState(false);
  useEffect(() => { if (!used && (people !== 3 || hours !== 5.5 || share !== 25)) { setUsed(true); trackEvent('lp-calc-used'); } }, [people, hours, share, used]);
  const tag = locale === 'en' ? 'en-GB' : 'fr-FR';
  const number = (value: number, digits = 0) => value.toLocaleString(tag, { maximumFractionDigits: digits });
  // A monthly estimate is rounded: cents would pretend to a precision it does not have.
  const money = (value: number) => new Intl.NumberFormat(tag, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value).replace(/ /gu, ' ');
  return (
    <form className="h-calculator" onSubmit={(event) => event.preventDefault()}>
      <div className="ed-calc-result" aria-live="polite">
        <span>{t('lp.cost.result')}</span>
        <strong><Rolling value={win * cost} format={money} /></strong>
        <b>{t('lp.cost.hoursUnit', { n: number(win) })}</b>
        <p>{t('lp.cost.fine')}</p>
      </div>
      <div className="h-calc-inputs">
        <label className="h-select">{t('lp.cost.country')}<select className="ed-country" value={country} onChange={(event) => void choose(event.target.value)}>
          {countries.map((item) => <option key={item.code} value={item.code} suppressHydrationWarning>{item.name} · {item.currency}</option>)}
        </select></label>
        <Slider label={t('lp.cost.people')} value={people} min={1} max={30} shown={String(people)} onChange={setPeople} />
        <Slider label={t('lp.cost.hours')} value={hours} min={1} max={20} step={0.5} shown={t('lp.cost.hoursUnit', { n: number(hours, 1) })} onChange={setHours} />
        <Slider label={t('lp.cost.share')} value={share} min={10} max={60} step={5} shown={`${share} %`} onChange={setShare} />
        <label className="h-number">{t('lp.cost.hourCost', { currency })}<input type="number" min={0} step="any" inputMode="decimal" value={cost} onChange={(event) => setCost(Math.max(0, Number(event.target.value) || 0))} /></label>
      </div>
    </form>
  );
}

/** The call-back request (spec 045): only the name and a way to reach are required. */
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
  if (state === 'sent') return <div className="h-final-form"><h3>{t('lp.final.formTitle')}</h3><p className="h-sent" role="status"><Check size={18} aria-hidden="true" />{t('lp.final.sent')}</p></div>;
  return (
    <form className="h-final-form" onSubmit={(event) => void submit(event)}>
      <h3>{t('lp.final.formTitle')}</h3>
      <label><span>{t('lp.final.name')} <i aria-hidden="true">*</i></span><input name="name" required aria-required="true" maxLength={120} autoComplete="name" /></label>
      <label><span>{t('lp.final.company')}</span><input name="company" maxLength={160} autoComplete="organization" /></label>
      <label><span>{t('lp.final.reach')} <i aria-hidden="true">*</i></span><input name="reach" required aria-required="true" minLength={3} maxLength={160} autoComplete="tel" /></label>
      <label><span>{t('lp.final.sites')}</span><input name="sites" type="number" min={0} max={10000} inputMode="numeric" /></label>
      <input name="website" tabIndex={-1} autoComplete="off" className="ed-trap" aria-hidden="true" />
      <p className="h-req"><i aria-hidden="true">*</i> {t('lp.final.required')}</p>
      {state === 'error' ? <p className="ed-error" role="alert">{t('lp.final.error')}</p> : null}
      <button type="submit" disabled={state === 'sending'} data-umami-event="lp-contact">{state === 'sending' ? t('lp.final.sending') : t('lp.final.send')}{state === 'sending' ? null : <ArrowRight size={18} aria-hidden="true" />}</button>
      <a className="h-small" href="#equipe">{t('lp.final.demoFirst')}</a>
    </form>
  );
}

/** A real screen in a light window frame. */
function Screen({ src, alt, label, className = '', eager = false }: { src: string; alt: string; label?: string; className?: string; eager?: boolean }) {
  return (
    <figure className={`h-screen ${className}`}>
      {label ? <div className="h-screen-bar"><i /><i /><i /><span>{label}</span></div> : null}
      <img src={`${IMG}/${src}.webp`} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
    </figure>
  );
}

function Phone({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  return <figure className={`h-phone ${className}`}><img src={`${IMG}/${src}.webp`} alt={alt} loading="lazy" decoding="async" /></figure>;
}

/** The hero's signature moment: the kinds of signal a company's day raises, arriving one by one. */
function Signals() {
  const { t } = useI18n();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (calm()) return;
    const timer = window.setInterval(() => setTick((n) => n + 1), 2600);
    return () => window.clearInterval(timer);
  }, []);
  const shown = [0, 1, 2].map((offset) => ({ ...SIGNALS[(tick + offset) % SIGNALS.length]!, n: tick + offset }));
  return (
    <div className="h-signals" aria-hidden="true">
      {shown.reverse().map((signal, index) => (
        <div key={signal.n} className={`h-signal h-signal-${index}`}>
          <span><signal.icon size={16} /></span>
          <p>{t(`lp.hero.${signal.key}` as MessageKey)}</p>
        </div>
      ))}
    </div>
  );
}

/** « One company, five views »: the role switcher, which turns by itself until the visitor picks. */
function Roles() {
  const { t } = useI18n();
  const [role, setRole] = useState<RoleKey>('owner');
  const [auto, setAuto] = useState(true);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = box.current;
    if (!node || calm()) { setAuto(false); return; }
    const watch = new IntersectionObserver(([entry]) => setSeen(Boolean(entry?.isIntersecting)), { threshold: 0.4 });
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!auto || !seen) return;
    const timer = window.setTimeout(() => {
      const index = ROLES.findIndex((item) => item.key === role);
      setRole(ROLES[(index + 1) % ROLES.length]!.key);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [auto, seen, role]);
  const pick = (key: RoleKey) => { setAuto(false); setRole(key); };
  const shown = ROLES.find((item) => item.key === role)!;
  return (
    <section className="h-team" id="equipe" ref={box}>
      <div className="h-head" data-reveal><h2>{t('lp.team.title1')} <em>{t('lp.team.title2')}</em></h2><p>{t('lp.team.lead')}</p></div>
      <div className="h-roles" role="tablist" aria-label={t('lp.nav.team')}>
        {ROLES.map((item) => (
          <button key={item.key} type="button" role="tab" id={`role-${item.key}`} aria-controls="role-panel" aria-selected={item.key === role}
            className={`h-role${item.key === role ? ' h-active' : ''}${item.key === role && auto && seen ? ' h-running' : ''}`} onClick={() => pick(item.key)}>
            <b>{t(`lp.team.${item.key}` as MessageKey)}</b><small>{t(`lp.team.${item.key}S` as MessageKey)}</small><i aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="h-role-screen" id="role-panel" role="tabpanel" aria-labelledby={`role-${role}`} onPointerEnter={() => setAuto(false)}>
        <div className={`h-role-visual${shown.phone ? ' h-is-phone' : ''}`} key={role}>
          {shown.phone ? <Phone src={shown.image} alt={t(`lp.team.${role}T` as MessageKey)} /> : <Screen src={shown.image} alt={t(`lp.team.${role}T` as MessageKey)} />}
        </div>
        <div className="h-role-text" key={`${role}-text`}>
          <p>{t(`lp.team.${role}` as MessageKey)}</p>
          <h3>{t(`lp.team.${role}T` as MessageKey)}</h3>
          <a href={`/api/demo/start?role=${role}`} data-umami-event={`lp-role-${role}`}>{t('lp.team.open')} <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}

/** The four pillars: the text scrolls, the screen stays and changes with it (stacked on phones). */
function Pillars() {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
    }, { rootMargin: '-45% 0px -45% 0px' });
    for (const node of items.current) if (node) watch.observe(node);
    return () => watch.disconnect();
  }, []);
  const visual = (pillar: (typeof PILLARS)[number]) => (pillar.phone
    ? <Phone src={pillar.image} alt={t(`lp.pillars.${pillar.key}t` as MessageKey)} />
    : <Screen src={pillar.image} alt={t(`lp.pillars.${pillar.key}t` as MessageKey)} label={t(`lp.pillars.${pillar.key}s` as MessageKey)} />);
  return (
    <section className="h-pillars" id="piliers">
      <div className="h-head" data-reveal><h2>{t('lp.pillars.title1')} <em>{t('lp.pillars.title2')}</em></h2><p>{t('lp.pillars.lead')}</p></div>
      <div className="h-story">
        <div className="h-story-text">
          {PILLARS.map((pillar, index) => (
            <article key={pillar.key} data-index={index} ref={(node) => { items.current[index] = node; }} className={index === active ? 'h-on' : undefined}>
              <span>{t(`lp.pillars.${pillar.key}` as MessageKey)}</span>
              <h3>{t(`lp.pillars.${pillar.key}t` as MessageKey)}</h3>
              <p>{t(`lp.pillars.${pillar.key}b` as MessageKey)}</p>
              <div className="h-story-inline">{visual(pillar)}</div>
            </article>
          ))}
        </div>
        <div className="h-story-stage" aria-hidden="true">
          {PILLARS.map((pillar, index) => <div key={pillar.key} className={`h-stage-item${index === active ? ' h-on' : ''}${pillar.phone ? ' h-is-phone' : ''}`}>{visual(pillar)}</div>)}
        </div>
      </div>
    </section>
  );
}

function Headline({ one, two, as: Tag = 'h2' }: { one: string; two: string; as?: 'h1' | 'h2' }): ReactNode {
  return <Tag>{one} <em>{two}</em></Tag>;
}

function Landing() {
  const { t, locale } = useI18n();
  const { plans, currency, country, trial } = Route.useLoaderData();
  const list = (key: MessageKey) => t(key).split('|');
  const paid = plans.filter((plan) => plan.code !== 'trial');
  const priced = paid.some((plan) => plan.priceMinor > 0 && plan.code !== 'enterprise');
  const tagline = (code: string, fallback: string) => (['starter', 'pro', 'enterprise'].includes(code) ? t(`lp.pricing.${code}` as MessageKey) : fallback);
  useReveal();
  useEffect(() => {
    const seen = new Set<string>();
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || seen.has(entry.target.id)) continue;
        seen.add(entry.target.id);
        trackEvent(entry.target.id === 'tarifs' ? 'lp-pricing-seen' : 'lp-proof-seen');
      }
    }, { threshold: 0.35 });
    for (const id of ['equipe', 'tarifs']) { const node = document.getElementById(id); if (node) watch.observe(node); }
    return () => watch.disconnect();
  }, []);
  // The header turns solid once the page leaves the hero.
  useEffect(() => {
    const nav = document.querySelector('.ed2 .ed-nav');
    if (!nav) return;
    const update = () => nav.classList.toggle('h-stuck', window.scrollY > 40);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  const words = t('lp.hero.title1').split(' ');
  return (
    <div className="ed ed2">
      <EdHeader />
      <main>
        {/* Accroche : la promesse, puis la journée d'une entreprise qui remonte en signaux */}
        <section className="h-hero">
          <div className="h-hero-copy">
            <h1>
              <span className="h-words">{words.map((word, index) => <span key={index} style={{ ['--i' as string]: index }}>{word}</span>).flatMap((node, index) => (index ? [' ', node] : [node]))}</span>
              <em style={{ ['--i' as string]: words.length }}>{t('lp.hero.title2')}</em>
            </h1>
            <p className="h-hero-lead">{t('lp.hero.lead')}</p>
            <div className="h-hero-actions">
              <a className="h-button h-button-orange" href="#rappel" data-umami-event="lp-call-hero">{t('lp.hero.call')} <ArrowRight size={18} aria-hidden="true" /></a>
              <a className="h-under-link" href="#equipe" data-umami-event="lp-demo-hero">{t('lp.hero.demo')} <ArrowUpRight size={16} aria-hidden="true" /></a>
            </div>
            {trial.public ? <a className="h-trial-link" href="/signup" data-umami-event="lp-trial-hero">{t('lp.trial.link', { n: trial.days })} <ArrowRight size={15} aria-hidden="true" /></a> : null}
            <ul className="h-reassure">{list('lp.hero.reassure').map((item) => <li key={item}><Check size={14} aria-hidden="true" />{item}</li>)}</ul>
          </div>
          <div className="h-hero-visual">
            <Screen src="cap-owner-today" alt={t('lp.hero.officeAlt')} label={t('lp.hero.screen')} className="h-hero-screen" eager />
            <Signals />
          </div>
        </section>

        <div className="h-ticker" aria-hidden="true">
          <div>{[0, 1].map((copy) => <span key={copy} className="h-ticker-run">{list('lp.ticker').map((word) => <span key={word}>{word}<i /></span>)}</span>)}</div>
        </div>

        {/* Problème */}
        <section className="h-problem" id="probleme">
          <div className="h-split h-split-top">
            <div className="h-problem-head" data-reveal>
              <h2>{t('lp.problem.title1')} <em>{t('lp.problem.title2')}</em></h2>
              <p className="h-quote">{t('lp.problem.caption')}</p>
            </div>
            <div className="h-pains">
              {([1, 2, 3, 4] as const).map((n) => <article key={n} data-reveal style={{ ['--d' as string]: `${n * 70}ms` }}><h3>{t(`lp.problem.p${n}t` as MessageKey)}</h3><p>{t(`lp.problem.p${n}b` as MessageKey)}</p></article>)}
            </div>
          </div>
        </section>

        {/* Enjeux : l'estimation du visiteur */}
        <section className="h-cost" id="calcul">
          <div className="h-cost-copy" data-reveal>
            <h2>{t('lp.cost.title1')} <em>{t('lp.cost.title2')}</em></h2>
            <p>{t('lp.cost.lead1')} <strong>{t('lp.cost.leadStrong')}</strong> {t('lp.cost.lead2')}</p>
            <small>{t('lp.cost.source')}</small>
          </div>
          <Calculator currency={currency} country={country} />
        </section>

        {/* Transformation */}
        <section className="h-transform">
          <div data-reveal><Headline one={t('lp.transform.title1')} two={t('lp.transform.title2')} /></div>
          <div className="h-before-after">
            <article className="h-before" data-reveal>
              <p className="h-tag">{t('lp.transform.before')}</p>
              <ul>{([1, 2, 3, 4] as const).map((n) => <li key={n}><X size={16} aria-hidden="true" />{t(`lp.transform.b${n}` as MessageKey)}</li>)}</ul>
            </article>
            <article className="h-after" data-reveal style={{ ['--d' as string]: '120ms' }}>
              <p className="h-tag">{t('lp.transform.after')}</p>
              <ul>{([1, 2, 3, 4] as const).map((n) => <li key={n}><Check size={16} aria-hidden="true" />{t(`lp.transform.a${n}` as MessageKey)}</li>)}</ul>
              <Screen src="crop-cash" alt={t('lp.transform.afterAlt')} />
            </article>
          </div>
        </section>

        <Pillars />
        <Roles />

        {/* Différenciation : le terrain sans réseau */}
        <section className="h-field">
          <div className="h-field-copy" data-reveal>
            <h2>{t('lp.field.title1')} <em>{t('lp.field.title2')}</em></h2>
            <p>{t('lp.field.lead')}</p>
            <ul className="h-diff">{([1, 2, 3, 4, 5] as const).map((n) => <li key={n}><b>{t(`lp.field.d${n}b` as MessageKey)}</b> {t(`lp.field.d${n}` as MessageKey)}</li>)}</ul>
          </div>
          <div className="h-field-visual" data-reveal>
            <Phone src="cap-field-home" alt={t('lp.field.alt')} className="h-float" />
          </div>
        </section>

        {/* Offre : la mise en ordre en 30 jours */}
        <section className="h-offer" id="offre">
          <div className="h-head" data-reveal><h2>{t('lp.offer.title1')} <em>{t('lp.offer.title2')}</em></h2><p>{t('lp.offer.lead')}</p></div>
          <div className="h-timeline" data-reveal>
            <div className="h-line" aria-hidden="true"><span>{t('lp.offer.start')}</span><i /><span>{t('lp.offer.end')}</span></div>
            <ol className="h-steps">
              {([1, 2, 3, 4, 5] as const).map((n) => (
                <li key={n} style={{ ['--d' as string]: `${200 + n * 110}ms` }}><i aria-hidden="true" /><h3>{t(`lp.offer.s${n}t` as MessageKey)}</h3><p>{t(`lp.offer.s${n}b` as MessageKey)}</p><b>{t(`lp.offer.s${n}s` as MessageKey)}</b></li>
              ))}
            </ol>
          </div>
        </section>

        {/* Preuve */}
        <section className="h-proof" id="preuve">
          <div className="h-split">
            <div data-reveal>
              <h2>{t('lp.proof.title1')} <em>{t('lp.proof.title2')}</em></h2>
              <p className="h-lead">{t('lp.proof.lead')}</p>
              <a className="h-under-link h-dark-link" href="#equipe">{t('lp.proof.open')} <ArrowUpRight size={16} aria-hidden="true" /></a>
            </div>
            <div data-reveal><Screen src="crop-report" alt={t('lp.proof.alt')} label={t('lp.proof.screen')} /></div>
          </div>
        </section>

        {/* Tarifs */}
        <section className="h-pricing" id="tarifs">
          <div className="h-head" data-reveal><h2>{t('lp.pricing.title1')} <em>{t('lp.pricing.title2')}</em></h2><p>{priced ? t('lp.pricing.leadPriced', { currency }) : t('lp.pricing.leadQuote')}</p></div>
          <div className="h-plans">
            {paid.map((plan, index) => {
              const words = planWords(plan, locale);
              const price = plan.priceMinor > 0 && plan.code !== 'enterprise';
              return (
                <article key={plan.code} className={words.highlight ? 'h-featured' : undefined} data-reveal style={{ ['--d' as string]: `${index * 90}ms` }}>
                  {words.highlight ? <b>{t('lp.offer.recommended')}</b> : null}
                  <span>{words.name}</span>
                  <h3>{price ? <>{formatMoney(locale, plan.priceMinor, plan.currencyCode)} <small>{t('lp.pricing.perMonth')}</small></> : t('lp.pricing.onQuote')}</h3>
                  <p>{tagline(plan.code, words.tagline)}</p>
                  <ul>
                    {words.highlight ? <li><Check size={15} aria-hidden="true" />{t('lp.pricing.setup')}</li> : null}
                    <li><Check size={15} aria-hidden="true" />{plan.maxUsers ? t('landing.users', { n: plan.maxUsers }) : t('landing.usersUnlimited')}</li>
                    <li><Check size={15} aria-hidden="true" />{plan.maxProjects ? t('landing.projects', { n: plan.maxProjects }) : t('landing.projectsUnlimited')}</li>
                    {plan.code === 'enterprise' ? <li><Check size={15} aria-hidden="true" />{t('lp.pricing.dedicated')}</li> : null}
                  </ul>
                  <a href="#rappel" data-umami-event={`lp-plan-${plan.code}`}>{t('lp.pricing.talk')}</a>
                  {trial.public && plan.code !== 'enterprise' ? <a className="h-small" href="/signup" data-umami-event={`lp-trial-${plan.code}`}>{t('lp.trial.short', { n: trial.days })}</a> : null}
                </article>
              );
            })}
          </div>
          <ul className="h-risk">{[...(trial.public ? [t('lp.trial.free', { n: trial.days })] : []), ...list('lp.pricing.risk')].map((item) => <li key={item}><Check size={15} aria-hidden="true" />{item}</li>)}</ul>
        </section>

        {/* Objections */}
        <section className="h-faq" id="questions">
          <div className="h-split h-split-top">
            <div data-reveal><h2>{t('lp.faq.title1')} <em>{t('lp.faq.title2')}</em></h2></div>
            <div className="h-answers">
              {([1, 2, 3, 4, 5, 6] as const).map((n) => <details key={n} open={n === 1}><summary>{t(`lp.faq.q${n}` as MessageKey)}<span aria-hidden="true"><Plus size={18} className="h-plus" /><Minus size={18} className="h-minus" /></span></summary><p>{t(`lp.faq.a${n}` as MessageKey)}</p></details>)}
            </div>
          </div>
        </section>

        {/* Conversion */}
        <section className="h-final" id="rappel">
          <div className="h-final-copy" data-reveal>
            <Headline one={t('lp.final.title1')} two={t('lp.final.title2')} />
            <p>{t('lp.final.lead')}</p>
            <ul className="h-final-points">{list('lp.hero.reassure').map((item) => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>
          </div>
          <CallBack />
        </section>
      </main>
      <EdFooter />
    </div>
  );
}
