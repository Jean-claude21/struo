// Public landing (spec 101, the validated « soft » mockup, maquettes/struo-ux/landing-soft.html):
// few words, the visitor says who they are and sees their path, the real product carries the proof.
// The owner sees the morning screen and a day from site to client; the people on site see their
// phone and four actions. Free plan line read from the plan itself. Pricing lives on /tarifs, the
// call-back form there too. Styles under `.soft` (classes s-).
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { SiteFooter, SiteHeader } from '@/components/Site.tsx';
import { getPlans } from '@/features/settings/server.ts';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';
import { trackEvent } from '@/lib/audience.ts';

export const Route = createFileRoute('/')({
  loader: () => getPlans(),
  component: Landing,
});

type Who = 'boss' | 'crew';
const ROLE_KEY = 'struo.landing.role';
const IMG = '/landing/soft';

/** The three spots of the morning screen, placed on the capture (percent of the picture). */
const SPOTS = [
  { key: 'pay', x: 18.6, y: 25.2, w: 79.6, h: 21 },
  { key: 'urgent', x: 18.6, y: 53, w: 79.6, h: 8.5 },
  { key: 'late', x: 18.6, y: 61.3, w: 79.6, h: 9.6 },
] as const;

function Who({ who, pick }: { who: Who; pick: (role: Who) => void }) {
  const { t } = useI18n();
  const refs = useRef<Record<Who, HTMLButtonElement | null>>({ boss: null, crew: null });
  const choices: { key: Who; icon: ReactNode }[] = [
    { key: 'boss', icon: <path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6" /> },
    { key: 'crew', icon: <path d="M4 16a8 8 0 0 1 16 0M2 16h20v3H2zM12 8V5" /> },
  ];
  const onKey = (event: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const next: Who = who === 'boss' ? 'crew' : 'boss';
    pick(next);
    refs.current[next]?.focus();
  };
  return (
    <div className="s-who" role="radiogroup" aria-label={t('lp.who.label')}>
      {choices.map(({ key, icon }) => (
        <button key={key} ref={(node) => { refs.current[key] = node; }} type="button" role="radio" aria-checked={who === key} tabIndex={who === key ? 0 : -1}
          onClick={() => pick(key)} onKeyDown={onKey}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>
          <span><b>{t(`lp.who.${key}` as MessageKey)}</b><small>{t(`lp.who.${key}S` as MessageKey)}</small></span>
        </button>
      ))}
    </div>
  );
}

/** The owner's morning: the real screen, three notes that light their spot. */
function Morning() {
  const { t, locale } = useI18n();
  const en = locale === 'en' ? '-en' : '';
  const [lit, setLit] = useState<string | null>(null);
  const shot = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = shot.current;
    if (!node || !('IntersectionObserver' in window)) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) setLit((now) => now ?? 'pay'); }, { threshold: 0.4 });
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  return (
    <div className="s-morning">
      <figure className={`s-shot s-desk s-annotated${lit ? ' s-lit' : ''}`} ref={shot}>
        <div className="s-bar" aria-hidden="true"><i /><i /><i /><span>{t('lp.morning.screen')}</span></div>
        <div className="s-pic">
          <picture>
            <source media="(max-width: 860px)" srcSet={`${IMG}/today-phone${en}.webp`} width={780} height={1688} />
            <img src={`${IMG}/today-desktop${en}.webp`} width={2880} height={1800} alt={t('lp.morning.alt')} fetchPriority="high" />
          </picture>
          {SPOTS.map((spot) => (
            <i key={spot.key} className={`s-spot${lit === spot.key ? ' s-on' : ''}`}
              style={{ ['--x' as string]: `${spot.x}%`, ['--y' as string]: `${spot.y}%`, ['--w' as string]: `${spot.w}%`, ['--h' as string]: `${spot.h}%` }} />
          ))}
        </div>
      </figure>
      <ol className="s-notes" aria-label={t('lp.morning.label')} onPointerLeave={() => setLit('pay')}>
        {SPOTS.map(({ key }) => (
          <li key={key} tabIndex={0} className={lit === key ? 's-on' : undefined} onPointerEnter={() => setLit(key)} onFocus={() => setLit(key)}>
            <b>{t(`lp.morning.${key}T` as MessageKey)}</b> {t(`lp.morning.${key}` as MessageKey)}
          </li>
        ))}
      </ol>
    </div>
  );
}

const shareHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

function Landing() {
  const { t, locale } = useI18n();
  const en = locale === 'en' ? '-en' : '';
  const { plans } = Route.useLoaderData();
  const free = plans.find((plan) => plan.code === 'free');
  const limits = { projects: free?.maxProjects ?? 0, users: free?.maxUsers ?? 0 };
  const [who, setWho] = useState<Who>('boss');
  // Spec 103: the wipe-in plays when the visitor switches role, not at the first paint (it held the
  // title at opacity 0 while a phone loaded, which delayed the largest paint).
  const [switched, setSwitched] = useState(false);
  const [origin, setOrigin] = useState('');
  // Come back as the same person; the link shared on WhatsApp points to this very site.
  useEffect(() => {
    setOrigin(window.location.origin);
    try { if (localStorage.getItem(ROLE_KEY) === 'crew') setWho('crew'); } catch { /* private mode */ }
  }, []);
  const pick = (role: Who) => {
    if (role === who) return;
    setWho(role);
    setSwitched(true);
    trackEvent('lp-role', { role });
    try { localStorage.setItem(ROLE_KEY, role); } catch { /* private mode */ }
  };
  const share = shareHref(t('lp.free.shareText', { url: origin || '' }));
  const boss = who === 'boss';
  return (
    <div className="soft" data-role={who} data-switched={switched ? '' : undefined}>
      <SiteHeader action={boss
        ? <a className="s-btn s-main" href="/signup" data-umami-event="lp-signup-nav">{t('lp.tryFree')}</a>
        : <a className="s-btn s-main" href="/login" data-umami-event="lp-login-crew-nav">{t('lp.openApp')}</a>} />
      <main>
        <section className="s-hero" aria-labelledby="hero-title">
          <div className="s-hero-text">
            <h1 id="hero-title" key={`h-${who}`}>
              {t(`lp.${who}.title1` as MessageKey)} <em>{t(`lp.${who}.title2` as MessageKey)}</em>
            </h1>
            <Who who={who} pick={pick} />
            {boss ? (
              <div className="s-lead-block" key="lead-boss">
                <p className="s-lead">{t('lp.boss.lead')}</p>
                <div className="s-actions">
                  <a className="s-btn s-main s-big" href="/signup" data-umami-event="lp-signup-hero">{t('lp.tryFree')}</a>
                  <a className="s-btn s-line s-big" href="/demo" data-umami-event="lp-demo-hero">{t('lp.demo')}</a>
                </div>
                {free ? <p className="s-fine">{t('lp.trial.free', limits)}.</p> : null}
              </div>
            ) : (
              <div className="s-lead-block" key="lead-crew">
                <p className="s-lead">{t('lp.crew.lead')}</p>
                <div className="s-actions">
                  <a className="s-btn s-main s-big" href="/login" data-umami-event="lp-login-crew">{t('lp.crew.signIn')}</a>
                  <a className="s-btn s-line s-big" href={share} target="_blank" rel="noopener noreferrer" data-umami-event="lp-share-hero">{t('lp.crew.share')}</a>
                </div>
                <p className="s-fine">{t('lp.crew.fine')}</p>
              </div>
            )}
          </div>
          <div className="s-stage" key={`stage-${who}`}>
            {boss ? <Morning /> : (
              <div className="s-crew-stage">
                <figure className="s-photo"><img src="/landing/hero-site-lead.webp" alt={t('lp.crew.photoAlt')} /></figure>
                <figure className="s-shot s-phone"><img src={`${IMG}/field-phone${en}.webp`} width={780} height={1688} alt={t('lp.crew.fieldAlt')} /></figure>
              </div>
            )}
          </div>
        </section>

        {boss ? (
          <section className="s-day" aria-labelledby="day-title">
            <h2 id="day-title" className="s-head">{t('lp.day.title1')} <span>{t('lp.day.title2')}</span></h2>
            <div className="s-day-row">
              <article>
                <figure className="s-shot s-phone s-small"><img src={`${IMG}/field-phone${en}.webp`} width={780} height={1688} alt={t('lp.day.fieldAlt')} loading="lazy" /></figure>
                <h3>{t('lp.day.fieldT')}</h3><p>{t('lp.day.field')}</p>
              </article>
              <article>
                <figure className="s-shot s-crop"><img src={`${IMG}/inbox-desktop${en}.webp`} width={2880} height={1800} alt={t('lp.day.officeAlt')} loading="lazy" /></figure>
                <h3>{t('lp.day.officeT')}</h3><p>{t('lp.day.office')}</p>
              </article>
              <article>
                <figure className="s-shot s-phone s-small"><img src={`${IMG}/portal-phone${en}.webp`} width={780} height={1688} alt={t('lp.day.clientAlt')} loading="lazy" /></figure>
                <h3>{t('lp.day.clientT')}</h3><p>{t('lp.day.client')}</p>
              </article>
            </div>
          </section>
        ) : (
          <section className="s-pocket" aria-labelledby="pocket-title">
            <h2 id="pocket-title" className="s-head">{t('lp.pocket.title1')} <span>{t('lp.pocket.title2')}</span></h2>
            <ul className="s-gestures">
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg><b>{t('lp.pocket.g1t')}</b><span>{t('lp.pocket.g1')}</span></li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg><b>{t('lp.pocket.g2t')}</b><span>{t('lp.pocket.g2')}</span></li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10" /></svg><b>{t('lp.pocket.g3t')}</b><span>{t('lp.pocket.g3')}</span></li>
              <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0" /><path d="M3 3l18 18" /></svg><b>{t('lp.pocket.g4t')}</b><span>{t('lp.pocket.g4')}</span></li>
            </ul>
          </section>
        )}

        {free ? (
          <section className="s-free" aria-labelledby="free-title">
            {boss ? (
              <div className="s-free-in">
                <h2 id="free-title">{t('lp.free.title1')} <em>{t('lp.free.title2')}</em></h2>
                <p>{t('lp.free.lead', limits)}</p>
                <div className="s-actions">
                  <a className="s-btn s-light s-big" href="/signup" data-umami-event="lp-signup-free">{t('lp.free.create')}</a>
                  <a className="s-btn s-ghost s-big" href="/demo" data-umami-event="lp-demo-free">{t('lp.demo')}</a>
                </div>
              </div>
            ) : (
              <div className="s-free-in">
                <h2 id="free-title" className="s-smaller">{t('lp.free.crewTitle1')} <em>{t('lp.free.crewTitle2')}</em></h2>
                <p>{t('lp.free.crewLead', limits)}</p>
                <div className="s-actions">
                  <a className="s-btn s-light s-big" href={share} target="_blank" rel="noopener noreferrer" data-umami-event="lp-share-free">{t('lp.free.send')}</a>
                </div>
              </div>
            )}
          </section>
        ) : null}

        <section className="s-faq" aria-labelledby="faq-title">
          <h2 id="faq-title">{t('lp.faq.title')}</h2>
          <div className="s-qs">
            {(boss ? [1, 2, 3, 4] : [1, 4]).map((n) => (
              <details key={n}><summary>{t(`lp.faq.q${n}` as MessageKey)}</summary><p>{t(`lp.faq.a${n}` as MessageKey)}</p></details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
