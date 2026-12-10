// Spec 096: every person is offered to install Struo on their device — owner, engineer, site lead,
// accountant, client in the portal. One component for the office, the field app and the portal.
//
// How each browser installs:
// - Chrome, Edge, Samsung Internet, Opera (Android and computer) fire `beforeinstallprompt`: one
//   button opens the browser's own install dialog.
// - iPhone and iPad never fire it: the person adds the page from the Share menu, so we say how.
// - Other browsers (Firefox on Android, Safari on a Mac…) install from their menu: we say where.
// - Firefox on a computer cannot install a site: nothing is offered there.
// Already installed (opened from its icon): nothing is shown. « Plus tard » hides it for 14 days.
import { Download, Share, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };
export type InstallMode = 'prompt' | 'ios' | 'menu' | 'installed' | 'unsupported' | 'unknown';

// The browser may fire the event before the page's code has loaded (the field app is split from the
// rest): a tiny script in <head> keeps it on `window` until this module takes it.
export const INSTALL_BOOT = `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__struoInstall=e});`;
let early: PromptEvent | null = null;
const listeners = new Set<(event: PromptEvent | null) => void>();
if (typeof window !== 'undefined') {
  early = (window as Window & { __struoInstall?: PromptEvent }).__struoInstall ?? null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    early = event as PromptEvent;
    listeners.forEach((listener) => listener(early));
  });
  window.addEventListener('appinstalled', () => {
    early = null;
    listeners.forEach((listener) => listener(null));
  });
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: window-controls-overlay)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  // iPadOS presents itself as a Mac: a Mac with a touch screen is an iPad.
  return /iphone|ipad|ipod/iu.test(navigator.userAgent) || (/macintosh/iu.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** How this device installs Struo, and the action that installs it when the browser offers one. */
export function useInstall(): { mode: InstallMode; install: () => Promise<void> } {
  const [event, setEvent] = useState<PromptEvent | null>(early);
  const [mode, setMode] = useState<InstallMode>('unknown');
  useEffect(() => {
    const update = (next: PromptEvent | null) => { setEvent(next); if (!next && isStandalone()) setMode('installed'); };
    listeners.add(update);
    if (isStandalone()) setMode('installed');
    else if (early) setMode('prompt');
    else if (isIos()) setMode('ios');
    else if (/firefox/iu.test(navigator.userAgent) && !/android/iu.test(navigator.userAgent)) setMode('unsupported');
    // Chromium fires the event within a few seconds of loading; without it, the browser installs from its menu.
    const late = window.setTimeout(() => setMode((current) => (current === 'unknown' ? (early ? 'prompt' : 'menu') : current)), 3500);
    return () => { listeners.delete(update); window.clearTimeout(late); };
  }, []);
  useEffect(() => { if (event) setMode('prompt'); }, [event]);
  const install = async () => {
    if (!event) return;
    await event.prompt().catch(() => undefined);
    const choice = await event.userChoice?.catch(() => undefined);
    early = null;
    setEvent(null);
    setMode(choice?.outcome === 'accepted' ? 'installed' : 'menu');
  };
  return { mode: event ? 'prompt' : mode, install };
}

const LATER_DAYS = 14;

/**
 * The offer itself: a small card, fixed at the bottom of the screen, above the field tabs. `scope`
 * keeps one « Plus tard » per space (office, field, one portal).
 */
export function InstallPrompt({ scope, textKey = 'install.text', iosKey = 'install.ios', className = '' }: { scope: string; textKey?: MessageKey; iosKey?: MessageKey; className?: string }) {
  const { t } = useI18n();
  const { mode, install } = useInstall();
  const [later, setLater] = useState(true);
  useEffect(() => {
    try {
      const at = Number(localStorage.getItem(`struo.install.${scope}`) ?? 0);
      setLater(Date.now() - at < LATER_DAYS * 86_400_000);
    } catch { setLater(false); }
  }, [scope]);
  const dismiss = () => { try { localStorage.setItem(`struo.install.${scope}`, String(Date.now())); } catch { /* private mode */ } setLater(true); };
  if (later || mode === 'installed' || mode === 'unsupported' || mode === 'unknown') return null;
  return (
    <aside className={`install-prompt ${className}`} aria-label={t('install.title')}>
      <div className="install-prompt-text">
        <b>{t('install.title')}</b>
        <span>{mode === 'ios' ? <><Share size={15} aria-hidden="true" className="install-prompt-share" /> {t(iosKey)}</> : mode === 'menu' ? t('install.menu') : t(textKey)}</span>
      </div>
      {mode === 'prompt' ? <button type="button" className="btn small install-prompt-go" onClick={() => void install()}><Download size={15} />{t('install.action')}</button> : null}
      <button type="button" className="icon-btn install-prompt-close" onClick={dismiss} aria-label={t('install.later')} title={t('install.later')}><X size={16} /></button>
    </aside>
  );
}
