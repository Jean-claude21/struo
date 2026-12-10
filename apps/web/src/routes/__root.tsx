/// <reference types="vite/client" />
import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from '@tanstack/react-router';
import { trackPage, watchClicks } from '@/lib/audience.ts';
import { useEffect, type ReactNode } from 'react';
import { DemoBar } from '@/components/DemoBar.tsx';
import { ToastProvider } from '@/components/kit.tsx';
import { getShell } from '@/features/shell/server.ts';
import { THEME_BOOT } from '@/lib/theme.ts';
import { INSTALL_BOOT } from '@/components/InstallPrompt.tsx';
import { initBrowserMonitoring } from '@/lib/monitor.ts';
import { I18nProvider, translate } from '@/i18n/index.tsx';
import appCss from '@/styles.css?url';
import { PhotoViewerProvider } from '@/components/PhotoViewer.tsx';

export const Route = createRootRoute({
  loader: () => getShell(),
  head: ({ loaderData }) => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: `Struo — ${translate(loaderData?.locale ?? 'fr', 'app.tagline')}` },
      { name: 'description', content: translate(loaderData?.locale ?? 'fr', 'landing.heroSub') },
      { name: 'theme-color', content: '#f8f7f1' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/icon-192.png' },
    ],
  }),
  shellComponent: Shell,
  component: () => <Outlet />,
  notFoundComponent: NotFound,
});

function Shell({ children }: { children: ReactNode }) {
  const data = Route.useLoaderData();
  const locale = data?.locale ?? 'fr';
  const userId = data?.viewer?.userId;
  const path = useRouterState({ select: (state) => state.location.pathname });
  // The demo bar (spec 042) on every page of a demo company: office, field app, client space.
  const demo = data?.viewer?.demo && data.viewer.company && path !== '/' ? data.viewer : null;
  const demoRole = path.startsWith('/portal') ? 'client' : path.startsWith('/field') ? 'site_lead' : (demo?.company?.role ?? 'owner');
  useEffect(() => { void initBrowserMonitoring(data?.monitoring, userId); }, [data?.monitoring, userId]);
  // The script loads after the page: give it a moment on the first view.
  useEffect(() => { const handle = window.setTimeout(() => trackPage(path), 400); return () => window.clearTimeout(handle); }, [path]);
  useEffect(() => watchClicks(), []);
  return (
    <html lang={locale}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <script dangerouslySetInnerHTML={{ __html: INSTALL_BOOT }} />
        <HeadContent />
        {data?.monitoring?.umami ? (
          // Audience analytics without cookies (spec 041): public pages only, by path, and named clicks (spec 055).
          <script defer src={data.monitoring.umami.src} data-website-id={data.monitoring.umami.id} data-domains={data.monitoring.umami.domain} data-auto-track="false" />
        ) : null}
      </head>
      <body>
        <I18nProvider locale={locale} zone={data?.viewer?.company?.timeZone ?? 'UTC'}>
          <ToastProvider>
            <PhotoViewerProvider>
              {demo ? <DemoBar role={demoRole} expiresAt={demo.demo?.expiresAt ?? null} /> : null}
              {children}
            </PhotoViewerProvider>
          </ToastProvider>
        </I18nProvider>
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <div className="public">
      <h1>404</h1>
      <a href="/">Struo</a>
    </div>
  );
}
