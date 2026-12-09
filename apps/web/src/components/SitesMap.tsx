// The map of the company's sites (spec 045): where each site is, its state at a glance (incident,
// to watch, up to date, done), a filter by state, and a card with the essentials of the chosen site.
// Leaflet and the OpenStreetMap tiles are loaded in the browser only; without coordinates a site is
// listed under the map with the way to add them.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, MapPin, TriangleAlert } from 'lucide-react';
import type { Map as LeafletMap, Marker } from 'leaflet';
import { Panel, Progress, useRelative } from './kit.tsx';
import { useI18n } from '@/i18n/index.tsx';
import type { SiteGroup } from './SiteLines.tsx';

export type MapSite = {
  id: string; code: string; name: string; status: string; progressPct: number; health: string;
  latitude: number | null; longitude: number | null; location: string | null; lastReportAt: string | null; openIncidents: number;
};
type State = 'bad' | 'warn' | 'ok' | 'done';
const STATE_OF: Record<SiteGroup, State> = { block: 'bad', watch: 'warn', ok: 'ok', done: 'done' };
/** Leaflet is a UMD bundle: depending on the bundler the API is the module or its default export. */
const loadLeaflet = async () => { const mod = await import('leaflet'); return ((mod as unknown as { default?: typeof mod }).default ?? mod); };

/**
 * Spec 095: the map no longer has its own rule. It takes each site's state from the one rule of the
 * sites list and the village (`siteGroup`, decision 0007), so the three views never disagree.
 */
export function SitesMap({ sites, groups, embedded }: { sites: MapSite[]; groups: Map<string, SiteGroup>; embedded?: boolean }) {
  const siteState = (site: MapSite): State => STATE_OF[groups.get(site.id) ?? (site.status === 'done' ? 'done' : 'ok')];
  const { t } = useI18n();
  const ago = useRelative();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const markers = useRef<Map<string, Marker>>(new Map());
  const [filter, setFilter] = useState<'all' | 'bad' | 'warn'>('all');
  const [chosen, setChosen] = useState<string | null>(null);
  const [ready, setReady] = useState(0);
  const placed = useMemo(() => sites.filter((site) => site.latitude !== null && site.longitude !== null), [sites]);
  const visible = placed.filter((site) => filter === 'all' || siteState(site) === filter);
  const count = (state: State) => placed.filter((site) => siteState(site) === state).length;
  const current = sites.find((site) => site.id === chosen) ?? null;

  // Build the map once, in the browser.
  useEffect(() => {
    let cancelled = false;
    void loadLeaflet().then((L) => {
      if (cancelled || !box.current || map.current) return;
      map.current = L.map(box.current, { scrollWheelZoom: false, attributionControl: true, zoomControl: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map.current);
      map.current.setView([0, 0], 2);
      setReady((value) => value + 1);
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; markers.current.clear(); };
  }, []);

  // Draw the markers of the filter and fit the view on them.
  useEffect(() => {
    if (!map.current) return;
    void loadLeaflet().then((L) => {
      const instance = map.current;
      if (!instance) return;
      const rank: Record<State, number> = { bad: 0, warn: 1, ok: 2, done: 3 };
      const safe = (text: string) => text.replace(/[<>&"]/gu, '');
      // Spec 090: sites closer than 30 px on screen are drawn as one numbered group; a click zooms in.
      const draw = () => {
        markers.current.forEach((marker) => marker.remove());
        markers.current.clear();
        const groups: { sites: MapSite[]; x: number; y: number }[] = [];
        for (const site of visible) {
          const point = instance.latLngToContainerPoint([site.latitude!, site.longitude!]);
          const near = groups.find((group) => Math.hypot(group.x - point.x, group.y - point.y) < 30);
          if (near) near.sites.push(site); else groups.push({ sites: [site], x: point.x, y: point.y });
        }
        for (const group of groups) {
          const worst = group.sites.map(siteState).sort((left, right) => rank[left] - rank[right])[0]!;
          const first = group.sites[0]!;
          if (group.sites.length === 1) {
            const icon = L.divIcon({
              className: '',
              html: `<span class="site-pin ${worst}${first.id === chosen ? ' on' : ''}"><i></i><b>${safe(first.code)}</b></span>`,
              iconSize: [18, 18], iconAnchor: [9, 9],
            });
            const marker = L.marker([first.latitude!, first.longitude!], { icon, title: `${first.code} · ${first.name}`, keyboard: true, riseOnHover: true })
              .on('click', () => setChosen(first.id)).on('keypress', () => setChosen(first.id)).addTo(instance);
            markers.current.set(first.id, marker);
          } else {
            const latitude = group.sites.reduce((sum, site) => sum + site.latitude!, 0) / group.sites.length;
            const longitude = group.sites.reduce((sum, site) => sum + site.longitude!, 0) / group.sites.length;
            const icon = L.divIcon({ className: '', html: `<span class="map-group ${worst}">${group.sites.length}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] });
            const marker = L.marker([latitude, longitude], { icon, title: group.sites.map((site) => site.code).join(', '), keyboard: true, riseOnHover: true })
              .on('click', () => instance.fitBounds(L.latLngBounds(group.sites.map((site) => [site.latitude!, site.longitude!] as [number, number])), { padding: [60, 60], maxZoom: 17 }))
              .addTo(instance);
            markers.current.set(`group-${first.id}`, marker);
          }
        }
      };
      if (visible.length) {
        const bounds = L.latLngBounds(visible.map((site) => [site.latitude!, site.longitude!] as [number, number]));
        instance.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      }
      instance.off('zoomend');
      instance.on('zoomend', draw);
      draw();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, filter, chosen, placed.length]);

  const missing = sites.filter((site) => site.status !== 'done' && (site.latitude === null || site.longitude === null));
  const label = (state: State) => t(`sitesMap.state.${state}`);
  return (
    <Panel title={embedded ? undefined : t('sitesMap.title')} sub={embedded ? undefined : t('sitesMap.sub')} flush
      actions={(
        <div className="seg" role="group" aria-label={t('sitesMap.filter')}>
          {(['all', 'bad', 'warn'] as const).map((value) => (
            <button key={value} type="button" className={filter === value ? 'on' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {value === 'all' ? t('sitesMap.all', { n: placed.length }) : `${label(value)} · ${count(value)}`}
            </button>
          ))}
        </div>
      )}>
      <div className="sites-map">
        <div ref={box} className="sites-map-canvas" role="region" aria-label={t('sitesMap.title')} />
        <aside className="sites-map-card" aria-live="polite">
          {current ? (
            <>
              <span className={`site-state ${siteState(current)}`}><i />{label(siteState(current))}</span>
              <h3>{current.code} · {current.name}</h3>
              {current.location ? <p className="muted small"><MapPin size={13} />{current.location}</p> : null}
              <Progress value={current.progressPct} label />
              <p className="small">{current.lastReportAt ? t('sitesMap.lastReport', { when: ago(current.lastReportAt) }) : t('sitesMap.noReport')}</p>
              {current.openIncidents ? <p className="small bad-text"><TriangleAlert size={14} />{t('sitesMap.incidents', { n: current.openIncidents })}</p> : null}
              <Link to="/app/projects/$projectId" params={{ projectId: current.id }} className="btn small secondary">{t('sitesMap.open')}<ArrowRight size={14} /></Link>
            </>
          ) : (
            <>
              <p className="muted small" style={{ margin: 0 }}>{t('sitesMap.pick')}</p>
              <ul className="sites-map-legend">
                {(['bad', 'warn', 'ok', 'done'] as const).map((state) => <li key={state}><span className={`site-state ${state}`}><i />{label(state)}</span><b>{count(state)}</b></li>)}
              </ul>
            </>
          )}
        </aside>
      </div>
      {missing.length ? <p className="faint xsmall" style={{ margin: 0, padding: '.6rem 1rem' }}>{t('sitesMap.missing', { n: missing.length, codes: missing.map((site) => site.code).join(', ') })}</p> : null}
    </Panel>
  );
}
