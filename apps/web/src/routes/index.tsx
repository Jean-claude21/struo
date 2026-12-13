// Public landing (spec 104, the validated mockup maquettes/struo-motion/landing-final.html, replacing
// spec 101's layout and keeping its content): the visitor says who they are, a building rises from a
// pencil plan to a finished block while they scroll (the Cliff House grammar: pinned stage, ten bars
// that wipe each state in, split title), and the real screen of their role lands on it. The owner then
// sees the morning screen, a site from plan to keys, the team's screens, the free plan; the people on
// site see four gestures and a way to show Struo to their boss. Spec 105 (mockup landing-v2.html):
// the owner's problems named with the screen that answers each, three steps to start, the demo band.
// Free plan line read from the plan
// itself; pricing and the call-back form live on /tarifs. Styles under `.bld` (classes b-).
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
const SHOT = '/landing/soft';
const BUILD = '/landing/build';
const STATES = ['plan', 'foundation', 'structure', 'built'] as const;

/** The three spots of the morning screen, placed on the capture (percent of the picture). */
const SPOTS = [
  { key: 'pay', x: 18.6, y: 25.2, w: 79.6, h: 21 },
  { key: 'urgent', x: 18.6, y: 53, w: 79.6, h: 8.5 },
  { key: 'late', x: 18.6, y: 61.3, w: 79.6, h: 9.6 },
] as const;

/** A site from plan to keys: the building's state beside each step (copy reused from spec 101). */
const STAGES: { k: MessageKey; t: MessageKey; p: MessageKey; img: (typeof STATES)[number] }[] = [
  { k: 'lp.build.s1k', t: 'lp.build.s1t', p: 'lp.build.s1', img: 'plan' },
  { k: 'lp.build.s2k', t: 'lp.build.s2t', p: 'lp.day.field', img: 'foundation' },
  { k: 'lp.build.s3k', t: 'lp.build.s3t', p: 'lp.day.office', img: 'structure' },
  { k: 'lp.build.s4k', t: 'lp.build.s4t', p: 'lp.morning.late', img: 'structure' },
  { k: 'lp.build.s5k', t: 'lp.build.s5t', p: 'lp.day.client', img: 'built' },
  { k: 'lp.build.s6k', t: 'lp.build.s6t', p: 'lp.build.s6', img: 'built' },
];

/** Spec 105: the owner's everyday problems, in their words, each with what Struo does and a real screen. */
const PAINS: { key: string; shot: string; y: string; alt: MessageKey }[] = [
  { key: 'p1', shot: 'field-phone', y: '0%', alt: 'lp.crew.fieldAlt' },
  { key: 'p2', shot: 'today-phone', y: '0%', alt: 'lp.morning.alt' },
  { key: 'p3', shot: 'relance-phone', y: '0%', alt: 'lp.v2.p3alt' },
  { key: 'p4', shot: 'portal-phone', y: '0%', alt: 'lp.day.clientAlt' },
];

/** The team and the client, each with their real screen (the owner's own screen is shown above). */
const ROLES = [
  { key: 'lead', shot: 'field-phone', phone: true, label: '' },
  { key: 'eng', shot: 'inbox-desktop', phone: false, label: 'struo · Terrain' },
  { key: 'client', shot: 'portal-phone', phone: true, label: '' },
] as const;

const arrow = <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>;
const shareHref = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

function Who({ who, pick }: { who: Who; pick: (role: Who) => void }) {
  const { t } = useI18n();
  const refs = useRef<Record<Who, HTMLButtonElement | null>>({ boss: null, crew: null });
  const onKey = (event: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const next: Who = who === 'boss' ? 'crew' : 'boss';
    pick(next);
    refs.current[next]?.focus();
  };
  return (
    <div className="b-who" role="radiogroup" aria-label={t('lp.who.label')}>
      {(['boss', 'crew'] as const).map((key) => (
        <button key={key} ref={(node) => { refs.current[key] = node; }} type="button" role="radio" aria-checked={who === key} tabIndex={who === key ? 0 : -1}
          onClick={() => pick(key)} onKeyDown={onKey}>
          <b>{t(`lp.who.${key}` as MessageKey)}</b><span>{t(`lp.who.${key}S` as MessageKey)}</span>
        </button>
      ))}
    </div>
  );
}

function DeskFrame({ src, label, alt }: { src: string; label: string; alt: string }) {
  return (
    <div className="b-desk">
      <div className="b-bar" aria-hidden="true"><i /><i /><i /><em>{label}</em></div>
      <img src={src} width={2880} height={1800} alt={alt} loading="lazy" />
    </div>
  );
}
function PhoneFrame({ src, alt }: { src: string; alt: string }) {
  return <div className="b-phone"><img src={src} width={780} height={1688} alt={alt} loading="lazy" /></div>;
}
/** A two-line heading revealed line by line once in view. */
const Rv = ({ one, two, id }: { one: ReactNode; two?: ReactNode; id?: string }) => (
  <h2 className="b-rv" id={id}>
    <span className="b-ln"><span>{one}</span></span>
    {two ? <span className="b-ln"><span className="b-dim">{two}</span></span> : null}
  </h2>
);

function Landing() {
  const { t, locale } = useI18n();
  const en = locale === 'en' ? '-en' : '';
  const { plans } = Route.useLoaderData();
  const free = plans.find((plan) => plan.code === 'free');
  const limits = { projects: free?.maxProjects ?? 0, users: free?.maxUsers ?? 0 };
  const [who, setWho] = useState<Who>('boss');
  const [entered, setEntered] = useState(0);
  const [origin, setOrigin] = useState('');
  const root = useRef<HTMLDivElement>(null);
  // Come back as the same person; the link shared on WhatsApp points to this very site.
  useEffect(() => {
    setOrigin(window.location.origin);
    try { if (localStorage.getItem(ROLE_KEY) === 'crew') setWho('crew'); } catch { /* private mode */ }
  }, []);
  const pick = (role: Who) => {
    if (role === who) return;
    setWho(role);
    setEntered((n) => n + 1);
    trackEvent('lp-role', { role });
    try { localStorage.setItem(ROLE_KEY, role); } catch { /* private mode */ }
  };
  const share = shareHref(t('lp.free.shareText', { url: origin || '' }));
  const boss = who === 'boss';

  // One loop drives every scroll-bound moment; it reads the DOM, never React state, so scrolling
  // renders nothing. Reduced motion: everything shown at once, nothing pinned (CSS).
  useEffect(() => {
    const host = root.current; if (!host) return undefined;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const ease = (x: number) => (x < .5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
    const outExpo = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
    const progress = (el: Element) => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
    const one = <T extends Element>(s: string) => host.querySelector<T>(s);
    const all = <T extends Element>(s: string) => [...host.querySelectorAll<T>(s)];

    // reveal once in view (also what a role switch brings in)
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('b-in'); io.unobserve(e.target); } }), { threshold: .15 });
    const watch = () => all('.b-rv, .b-up').forEach((el) => { if (!el.classList.contains('b-in')) io.observe(el); });
    watch();
    const mo = new MutationObserver(watch); mo.observe(host, { childList: true, subtree: true });

    // hero: wipes at fixed points of the pin, then the role's screen lands on the finished building
    const WIPES = [.08, .25, .42], SPAN = .15, LAND = [.6, .78], BARS = 10;
    const MASKS = Array(BARS).fill('linear-gradient(#000,#000)').join(',');
    const POS = Array.from({ length: BARS }, (_, b) => `${(b / (BARS - 1)) * 100}% 0`).join(',');
    const setMask = (img: HTMLElement, sizes: string | null) => {
      const s = img.style as CSSStyleDeclaration & Record<string, string>;
      for (const prefix of ['mask', 'webkitMask']) {
        s[`${prefix}Image`] = sizes ? MASKS : '';
        s[`${prefix}Size`] = sizes ?? '';
        s[`${prefix}Position`] = sizes ? POS : '';
        s[`${prefix}Repeat`] = sizes ? 'no-repeat' : '';
      }
    };
    let shown = 0;
    const heroFrame = (p: number) => {
      let k = -1, q = 0;
      WIPES.forEach((w, i) => { if (p >= w) { k = i; q = clamp((p - w) / SPAN); } });
      const base = k >= 0 && q >= 1 ? k + 1 : Math.max(0, k);
      all<HTMLImageElement>('.b-plate').forEach((img, i) => {
        if (i <= base) { img.style.visibility = 'visible'; setMask(img, null); return; }
        if (i === base + 1 && k >= 0 && q > 0 && q < 1) {
          img.style.visibility = 'visible';
          setMask(img, Array.from({ length: BARS }, (_, b) => `${100 / BARS + .2}% ${ease(clamp((q - b * .04) / .58)) * 100}%`).join(','));
          return;
        }
        img.style.visibility = 'hidden'; setMask(img, null);
      });
      const stack = one<HTMLElement>('.b-plates'); if (stack) stack.style.transform = `scale(${1.05 - .05 * clamp(p / .6)})`;
      const land = outExpo(clamp((p - LAND[0]!) / (LAND[1]! - LAND[0]!)));
      const wash = one<HTMLElement>('.b-wash'); if (wash) wash.style.opacity = String(.32 * land);
      all<HTMLElement>('.b-land').forEach((el) => { el.style.opacity = land > 0 ? '1' : '0'; el.style.clipPath = `inset(${(1 - land) * 100}% 0 0 0 round 12px)`; el.style.translate = `0 ${(1 - land) * 40}px`; });
      const bounds = [0, WIPES[0]! + SPAN / 2, WIPES[1]! + SPAN / 2, WIPES[2]! + SPAN / 2, .6];
      all<HTMLElement>('.b-meter span').forEach((m, i) => {
        m.classList.toggle('b-on', p >= bounds[i]!);
        const bar = m.querySelector('i'); if (bar) bar.style.width = `${clamp((p - bounds[i]!) / (bounds[i + 1]! - bounds[i]!)) * 100}%`;
      });
      const hint = one<HTMLElement>('.b-hint'); if (hint) hint.style.opacity = p > .03 ? '0' : '1';
    };

    // morning: the note nearest the middle lights its spot (a click holds it a moment)
    let heldUntil = 0, lit = -1;
    const light = (i: number) => { if (i === lit) return; lit = i; all('.b-note').forEach((n, k) => n.classList.toggle('b-on', k === i)); all('.b-spot').forEach((s, k) => s.classList.toggle('b-on', k === i)); };
    const morningFrame = (now: number) => {
      const section = one('.b-morning'); if (!section) { lit = -1; return; }
      if (now < heldUntil) return;
      const r = section.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      const mid = innerHeight * (innerWidth <= 860 ? .72 : .5); let best = 0, bestD = Infinity;
      all('.b-note').forEach((n, k) => { const b = n.getBoundingClientRect(); const d = Math.abs(b.top + b.height / 2 - mid); if (d < bestD) { bestD = d; best = k; } });
      light(best);
    };

    // stages: one at a time, the building beside it
    let active = -1;
    const stageFrame = () => {
      const stages = all('.b-stage'); if (!stages.length) { active = -1; return; }
      const mid = innerHeight * .5; let best = 0, bestD = Infinity;
      stages.forEach((el, k) => { const r = el.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - mid); if (d < bestD) { bestD = d; best = k; } });
      if (best === active) return; active = best;
      stages.forEach((el, k) => el.classList.toggle('b-on', k === best));
      const img = stages[best]!.getAttribute('data-img');
      all('.b-pcard img').forEach((l) => l.classList.toggle('b-on', l.getAttribute('data-img') === img));
      const cap = one('.b-pcard .b-cap'); if (cap) cap.textContent = stages[best]!.getAttribute('data-cap') ?? '';
    };

    // roles: the leaving card turns away hard, the next waits on the right; the name decodes
    let current = -1, scrambleId = 0;
    const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=?';
    const scramble = (el: HTMLElement, text: string) => {
      const id = ++scrambleId; const start = performance.now(); const dur = reduce ? 0 : 600;
      const step = (now: number) => {
        if (id !== scrambleId) return;
        const x = clamp((now - start) / Math.max(1, dur));
        el.textContent = [...text].map((ch, i) => (ch === ' ' || ch === '’' || i / text.length < x ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
        if (x < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const rolesFrame = () => {
      const section = one('.b-roles'); if (!section) { current = -1; return; }
      const cards = all<HTMLElement>('.b-card'); const n = cards.length; if (!n) return;
      const p = reduce ? 0 : progress(section); const f = p * (n - 1);
      const i = clamp(Math.round(f), 0, n - 1);
      if (i !== current) {
        current = i; const card = cards[i]!;
        const name = one<HTMLElement>('.b-rname'); if (name) scramble(name, card.dataset.name ?? '');
        const what = one('.b-rwhat'); if (what) what.textContent = card.dataset.what ?? '';
        const more = one('.b-rmore'); if (more) more.textContent = card.dataset.more ?? '';
        all('.b-rdots u').forEach((d, k) => d.classList.toggle('b-on', k === i));
      }
      const bar = one<HTMLElement>('.b-rprog i'); if (bar) bar.style.width = `${p * 100}%`;
      const phone = innerWidth <= 860;
      cards.forEach((c, k) => {
        const d = k - f, a = clamp(Math.abs(d), 0, 1.4);
        const x = d < 0 ? d * 34 : d * 62, ry = d < 0 ? -d * 55 : -d * 38;
        c.style.transform = `translateX(${x}%) translateZ(${-a * 260}px) rotateY(${ry}deg)`;
        c.style.opacity = String(d < 0 ? clamp(1 + d * 2.6) : clamp(1.15 - a * (phone ? 1.6 : 1)));
        c.style.zIndex = String(10 - Math.round(a * 4));
      });
    };

    // clicks: a note holds its spot; the arrows move between roles
    const onClick = (event: Event) => {
      const target = event.target as Element;
      const note = target.closest<HTMLElement>('.b-note');
      if (note) { heldUntil = performance.now() + 2500; light(Number(note.dataset.spot)); return; }
      const go = target.closest<HTMLElement>('[data-go]'); const section = one<HTMLElement>('.b-roles');
      if (go && section) {
        const n = all('.b-card').length; const i = clamp(current + Number(go.dataset.go), 0, n - 1);
        scrollTo({ top: section.offsetTop + (section.offsetHeight - innerHeight) * (i / (n - 1)) + 2, behavior: reduce ? 'auto' : 'smooth' });
      }
    };
    host.addEventListener('click', onClick);

    // closing band: washed out, then clean as it enters; the photo nearly still
    const bandFrame = () => {
      const band = one('.b-band'); if (!band) return;
      const enter = clamp(1 - band.getBoundingClientRect().top / innerHeight);
      const wash = one<HTMLElement>('.b-band-wash'); if (wash) wash.style.opacity = String(reduce ? 0 : (1 - outExpo(enter)) * .85);
      const img = one<HTMLElement>('.b-band-img'); if (img) img.style.translate = `0 ${reduce ? 0 : (1 - enter) * -6}%`;
    };

    let frame = 0;
    const loop = (now: number) => {
      const hero = one('.b-hero');
      if (hero) {
        // damped scrub with a speed cap: the build eases toward the scroll and never skips a state
        const target = reduce ? 1 : progress(hero);
        shown += clamp((target - shown) * .14, -.014, .014);
        if (Math.abs(target - shown) < .0005) shown = target;
        heroFrame(shown);
      }
      morningFrame(now); stageFrame(); rolesFrame(); bandFrame();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); io.disconnect(); mo.disconnect(); host.removeEventListener('click', onClick); };
  }, []);

  return (
    <div className="soft bld" data-role={who} ref={root}>
      <SiteHeader float action={boss
        ? <a className="s-btn s-main" href="/signup" data-umami-event="lp-signup-nav">{t('lp.tryFree')}</a>
        : <a className="s-btn s-main" href="/login" data-umami-event="lp-login-crew-nav">{t('lp.openApp')}</a>} />
      <main>
        <section className="b-hero" aria-labelledby="hero-title">
          <div className="b-stick">
            <div className="b-plates" aria-hidden="true">
              {STATES.map((state, i) => (
                <img key={state} className="b-plate" src={`${BUILD}/${state}.webp`} width={1536} height={1024} alt="" fetchPriority={i === 0 ? 'high' : 'low'} />
              ))}
            </div>
            <div className="b-wash" aria-hidden="true" />
            <div className="b-scrim" aria-hidden="true" />
            <div className="b-copy">
              <Who who={who} pick={pick} />
              <h1 id="hero-title" className={entered ? 'b-split b-enter' : 'b-split'} key={`h-${who}-${entered}`}>
                <span className="b-l1">{t(`lp.${who}.title1` as MessageKey)}</span> <span className="b-l2">{t(`lp.${who}.title2` as MessageKey)}</span>
              </h1>
              {boss ? (
                <>
                  <p className="b-lead">{t('lp.boss.lead')}</p>
                  <p className="b-lead-short">{t('lp.boss.leadShort')}</p>
                  <div className="b-cta">
                    <a className="b-btn" href="/signup" data-umami-event="lp-signup-hero">{t('lp.free.create')} {arrow}</a>
                    <a className="b-sub" href="/demo" data-umami-event="lp-demo-hero">{t('lp.v2.demoNoAccount')}</a>
                  </div>
                  {free ? <p className="b-fine b-keep">{t('lp.v2.freeLine', limits)} <a href="/tarifs" data-umami-event="lp-prices-hero">{t('lp.v2.pricesLink')}</a></p> : null}
                </>
              ) : (
                <>
                  <p className="b-lead">{t('lp.crew.lead')}</p>
                  <p className="b-lead-short">{t('lp.crew.leadShort')}</p>
                  <div className="b-cta">
                    <a className="b-btn" href="/login" data-umami-event="lp-login-crew">{t('lp.crew.signIn')} {arrow}</a>
                    <a className="b-sub" href="/api/demo/start?role=site_lead" data-umami-event="lp-demo-crew-hero">{t('lp.crew.tryDemo')}</a>
                  </div>
                  <p className="b-fine b-keep">{t('lp.crew.fineBefore')} <a href={share} target="_blank" rel="noopener noreferrer" data-umami-event="lp-share-hero">{t('lp.crew.fineLink')}</a>.</p>
                </>
              )}
            </div>
            {boss ? (
              <div className="b-land" aria-hidden="true">
                <div className="b-only-desk"><DeskFrame src={`${SHOT}/today-desktop${en}.webp`} label={t('lp.morning.screen')} alt="" /></div>
                <div className="b-only-phone"><PhoneFrame src={`${SHOT}/today-phone${en}.webp`} alt="" /></div>
              </div>
            ) : (
              <div className="b-land b-land-phone" aria-hidden="true"><PhoneFrame src={`${SHOT}/field-phone${en}.webp`} alt="" /></div>
            )}
            <div className="b-meter" aria-hidden="true">
              {(['plan', 'foundation', 'structure', 'built'] as const).map((m) => <span key={m}>{t(`lp.build.meter.${m}` as MessageKey)}<i /></span>)}
            </div>
            <div className="b-hint" aria-hidden="true"><b />{t('lp.build.scroll')}</div>
          </div>
        </section>

        {boss ? (
          <>
            <section className="b-pains" aria-labelledby="pains-title">
              <div className="b-head">
                <Rv id="pains-title" one={t('lp.v2.painsTitle')} />
                <p className="b-up">{t('lp.v2.painsLead')}</p>
              </div>
              <ol className="b-pain-list">
                {PAINS.map((pain) => (
                  <li key={pain.key} className="b-pain b-up">
                    <q>{t(`lp.v2.${pain.key}q` as MessageKey)}</q>
                    <div className="b-ans"><b>{t(`lp.v2.${pain.key}t` as MessageKey)}</b><span>{t(`lp.v2.${pain.key}` as MessageKey)}</span></div>
                    <div className="b-pshot">
                      <div className="b-phone"><img src={`${SHOT}/${pain.shot}${en}.webp`} width={780} height={1688} alt={t(pain.alt)} loading="lazy" style={{ objectPosition: `50% ${pain.y}` }} /></div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="b-morning" aria-labelledby="morning-title">
              <div className="b-head">
                <Rv id="morning-title" one={t('lp.build.morningTitle1')} two={t('lp.build.morningTitle2')} />
                <p className="b-up">{t('lp.build.morningLead')}</p>
              </div>
              <div className="b-morning-grid">
                <div className="b-notes">
                  {SPOTS.map(({ key }, i) => (
                    <button key={key} type="button" className="b-note" data-spot={i}>
                      <b><i aria-hidden="true" />{t(`lp.morning.${key}T` as MessageKey)}</b><span>{t(`lp.morning.${key}` as MessageKey)}</span>
                    </button>
                  ))}
                </div>
                <div className="b-screen">
                  <div className="b-desk">
                    <div className="b-bar" aria-hidden="true"><i /><i /><i /><em>{t('lp.morning.screen')}</em></div>
                    <div className="b-shotwrap">
                      <img src={`${SHOT}/today-desktop${en}.webp`} width={2880} height={1800} alt={t('lp.morning.alt')} loading="lazy" />
                      {SPOTS.map((spot) => <i key={spot.key} className="b-spot" style={{ left: `${spot.x}%`, top: `${spot.y}%`, width: `${spot.w}%`, height: `${spot.h}%` }} />)}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="b-process b-night" data-night aria-labelledby="process-title">
              <div className="b-head">
                <Rv id="process-title" one={t('lp.day.title1')} two={t('lp.day.title2')} />
                <p className="b-up">{t('lp.build.processLead')}</p>
              </div>
              <div className="b-proc">
                <div>
                  {STAGES.map((stage) => (
                    <div key={stage.k} className="b-stage" data-img={stage.img} data-cap={t(stage.k).split(' · ')[0]}>
                      <span className="b-k">{t(stage.k)}</span><h3>{t(stage.t)}</h3><p>{t(stage.p)}</p>
                      <figure><img src={`${BUILD}/${stage.img}.webp`} width={1536} height={1024} alt="" loading="lazy" /></figure>
                    </div>
                  ))}
                </div>
                <div className="b-pcol">
                  <div className="b-pcard">
                    {STATES.map((state) => <img key={state} data-img={state} src={`${BUILD}/${state}.webp`} width={1536} height={1024} alt="" loading="lazy" />)}
                    <div className="b-cap" />
                  </div>
                </div>
              </div>
            </section>

            <section className="b-roles b-night" data-night aria-label={t('lp.build.rolesLede')}>
              <div className="b-stick b-roles-in">
                <div className="b-rtext">
                  <p className="b-lede">{t('lp.build.rolesLede')} <i className="b-rdots">{ROLES.map((r) => <u key={r.key} />)}</i></p>
                  <h2 className="b-rname">{t(`lp.build.${ROLES[0].key}Name` as MessageKey)}</h2>
                  <p className="b-rwhat">{t(`lp.build.${ROLES[0].key}What` as MessageKey)}</p>
                  <p className="b-rmore">{t(`lp.build.${ROLES[0].key}More` as MessageKey)}</p>
                  <a className="b-demo" href="/demo" data-umami-event="lp-demo-roles">{t('lp.demo')} {arrow}</a>
                </div>
                <div className="b-cards">
                  {ROLES.map((r) => (
                    <div key={r.key} className="b-card" data-name={t(`lp.build.${r.key}Name` as MessageKey)} data-what={t(`lp.build.${r.key}What` as MessageKey)} data-more={t(`lp.build.${r.key}More` as MessageKey)}>
                      {r.phone
                        ? <PhoneFrame src={`${SHOT}/${r.shot}${en}.webp`} alt={t(`lp.build.${r.key}Name` as MessageKey)} />
                        : <DeskFrame src={`${SHOT}/${r.shot}${en}.webp`} label={r.label} alt={t(`lp.build.${r.key}Name` as MessageKey)} />}
                    </div>
                  ))}
                </div>
                <div className="b-arrows">
                  <button type="button" data-go="-1" aria-label={t('lp.build.prev')}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" /></svg></button>
                  <button type="button" data-go="1" aria-label={t('lp.build.next')}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M7.5 4l6 6-6 6" /></svg></button>
                </div>
                <div className="b-rprog" aria-hidden="true"><i /></div>
              </div>
            </section>
          </>
        ) : (
          <section className="b-pocket" aria-labelledby="pocket-title">
            <div className="b-pocket-grid">
              <div className="b-pocket-img b-up">
                <div className="b-photo"><img src="/landing/hero-site-lead.webp" alt={t('lp.crew.photoAlt')} loading="lazy" /></div>
                <div className="b-on-photo"><PhoneFrame src={`${SHOT}/field-phone${en}.webp`} alt={t('lp.crew.fieldAlt')} /></div>
              </div>
              <div className="b-pocket-text">
                <Rv id="pocket-title" one={t('lp.pocket.title1')} two={t('lp.pocket.title2')} />
                <p className="b-pocket-lead b-up">{t('lp.pocket.lead')}</p>
                <ul className="b-gestures">
                  <li className="b-up"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg><div><b>{t('lp.pocket.g1t')}</b><span>{t('lp.pocket.g1')}</span></div></li>
                  <li className="b-up"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg><div><b>{t('lp.pocket.g2t')}</b><span>{t('lp.pocket.g2')}</span></div></li>
                  <li className="b-up"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10" /></svg><div><b>{t('lp.pocket.g3t')}</b><span>{t('lp.pocket.g3')}</span></div></li>
                  <li className="b-up"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0" /><path d="M3 3l18 18" /></svg><div><b>{t('lp.pocket.g4t')}</b><span>{t('lp.pocket.g4')}</span></div></li>
                </ul>
              </div>
            </div>
          </section>
        )}

        <section className="b-start" aria-labelledby="start-title">
          <div className="b-head">
            {boss
              ? <Rv id="start-title" one={t('lp.v2.startTitle1')} two={t('lp.v2.startTitle2')} />
              : <Rv id="start-title" one={t('lp.v2.crewStartTitle1')} two={t('lp.v2.crewStartTitle2')} />}
            <p className="b-up">{t(boss ? 'lp.v2.startLead' : 'lp.v2.crewStartLead')}</p>
          </div>
          <ol className="b-steps">
            {(boss ? ['st1', 'st2', 'st3'] : ['cs1', 'cs2', 'cs3']).map((step, i) => (
              <li key={step} className="b-up"><i>{i + 1}</i><b>{t(`lp.v2.${step}t` as MessageKey)}</b><span>{t(`lp.v2.${step}` as MessageKey, limits)}</span></li>
            ))}
          </ol>
        </section>

        {boss ? (
          <section className="b-demo-band" aria-labelledby="demo-title">
            <div className="b-demo-in">
              <div>
                <Rv id="demo-title" one={t('lp.v2.demoTitle1')} two={t('lp.v2.demoTitle2')} />
                <p className="b-up">{t('lp.v2.demoLead')}</p>
                <div className="b-cta b-up">
                  <a className="b-btn" href="/demo" data-umami-event="lp-demo-band">{t('lp.demo')} {arrow}</a>
                  <span className="b-fine">{t('lp.v2.demoNoData')}</span>
                </div>
              </div>
              <div className="b-demo-shots b-up" aria-hidden="true">
                <DeskFrame src={`${SHOT}/inbox-desktop${en}.webp`} label="struo · Terrain" alt="" />
                <PhoneFrame src={`${SHOT}/portal-phone${en}.webp`} alt="" />
              </div>
            </div>
          </section>
        ) : null}

        {free ? (
          <section className="b-free b-night" data-night aria-labelledby="free-title">
            <div className="b-free-grid">
              {boss ? <Rv id="free-title" one={t('lp.free.title1')} two={t('lp.free.title2')} /> : <Rv id="free-title" one={t('lp.free.crewTitle1')} two={t('lp.free.crewTitle2')} />}
              <div className="b-up">
                <p className="b-free-lead">{boss ? t('lp.free.lead', limits) : t('lp.free.crewLead', limits)}</p>
                <div className="b-cta">
                  {boss ? (
                    <>
                      <a className="b-btn" href="/signup" data-umami-event="lp-signup-free">{t('lp.free.create')} {arrow}</a>
                      <a className="b-sub" href="/demo" data-umami-event="lp-demo-free">{t('lp.demo')}</a>
                    </>
                  ) : <a className="b-btn" href={share} target="_blank" rel="noopener noreferrer" data-umami-event="lp-share-free">{t('lp.free.send')}</a>}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <section className="b-faq" aria-labelledby="faq-title">
          <div className="b-faq-grid">
            <Rv id="faq-title" one={t('lp.faq.title')} />
            <div className="b-qs b-up">
              {(boss ? [1, 2, 3, 4] : [1, 4]).map((n) => (
                <details key={n}><summary>{t(`lp.faq.q${n}` as MessageKey)}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg></summary><p>{t(`lp.faq.a${n}` as MessageKey)}</p></details>
              ))}
            </div>
          </div>
        </section>

        {boss ? (
          <section className="b-band" aria-labelledby="band-title">
            <div className="b-band-img" style={{ backgroundImage: `url(${BUILD}/built.webp)` }} />
            <div className="b-band-shade" />
            <div className="b-band-wash" />
            <div className="b-band-in">
              <h2 className="b-rv" id="band-title"><span className="b-ln"><span>{t('lp.build.bandTitle1')}</span></span><span className="b-ln"><span><em>{t('lp.build.bandTitle2')}</em></span></span></h2>
              <div className="b-cta b-up">
                <a className="b-btn" href="/signup" data-umami-event="lp-signup-band">{t('lp.free.create')} {arrow}</a>
                <a className="b-sub" href="/tarifs#rappel" data-umami-event="lp-callback-band">{t('lp.nav.callback')}</a>
              </div>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}
