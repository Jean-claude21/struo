// Spec 101: the public site's header and footer (landing, pricing), in the « soft » look of the
// validated mockup: the Assise mark, few links, one orange action. Styles under `.soft`.
import { Link, getRouteApi } from '@tanstack/react-router';
import { useEffect, useState, type ReactNode } from 'react';
import { BrandMark } from './BrandMark.tsx';
import { LanguageSwitch } from './PublicHeader.tsx';
import { useI18n } from '@/i18n/index.tsx';

const root = getRouteApi('__root__');

/**
 * The header: the mark, sign-in, and the page's main action (or the way back in for a signed-in visitor).
 * `float` (spec 104, the landing): a floating bar over the full-bleed hero, dark over the dark sections.
 */
export function SiteHeader({ action, float }: { action?: ReactNode; float?: boolean }) {
  const { t } = useI18n();
  const { viewer } = root.useLoaderData();
  const [moved, setMoved] = useState(false);
  const [night, setNight] = useState(false);
  useEffect(() => {
    const update = () => {
      setMoved(window.scrollY > 8);
      if (float) setNight([...document.querySelectorAll('[data-night]')].some((el) => { const r = el.getBoundingClientRect(); return r.top <= 40 && r.bottom >= 40; }));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [float]);
  return (
    <header className={`s-top${moved ? ' s-moved' : ''}${float ? ' s-float' : ''}${night ? ' s-night' : ''}`}>
      <a className="s-logo" href="/" aria-label={t('lp.home')}><BrandMark size={26} onDark={night} /><span>struo</span></a>
      <nav className="s-top-links" aria-label={t('lp.navLabel')}>
        <a className="s-quiet s-hide-phone" href="/tarifs">{t('lp.nav.pricing')}</a>
        {viewer
          ? <Link className="s-btn s-main" to="/app">{t('nav.dashboard')}</Link>
          : <>
              <Link className="s-quiet s-hide-phone" to="/login" data-umami-event="lp-login-nav">{t('landing.signIn')}</Link>
              {action ?? <a className="s-btn s-main" href="/signup" data-umami-event="lp-signup-nav">{t('lp.tryFree')}</a>}
            </>}
      </nav>
    </header>
  );
}

export function SiteFooter() {
  const { t } = useI18n();
  const { viewer } = root.useLoaderData();
  return (
    <footer className="s-foot">
      <a className="s-logo s-small" href="/"><BrandMark size={20} /><span>struo</span></a>
      <nav aria-label={t('lp.footer.tagline')}>
        <a href="/tarifs">{t('lp.nav.pricing')}</a>
        <a href="/tarifs#rappel" data-umami-event="lp-callback-footer">{t('lp.nav.callback')}</a>
        {viewer ? null : <Link to="/login">{t('landing.signIn')}</Link>}
        <a href="/mentions-legales">{t('legal.nav.notice')}</a>
        <a href="/confidentialite">{t('legal.nav.privacy')}</a>
        <LanguageSwitch />
      </nav>
    </footer>
  );
}
