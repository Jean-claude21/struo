// The sites as lines (spec 094): grouped by what they ask of the manager — blocking, to watch, on
// track, finished — each drawn at its real progress, with the reason in one line and the gap to the
// plan in words. The grouping reads the same alerts as the morning page (one rule, shared).
import { Link } from '@tanstack/react-router';
import type { Alert } from '@struo/core';
import { alertParams } from '@/components/AlertList.tsx';
import { SiteBuilding } from '@/components/SiteBuilding.tsx';
import { DateText } from '@/components/ui.tsx';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';

export interface SiteLine {
  id: string; code: string; name: string; status: string; health: string; clientName: string | null;
  progressPct: number; collectedPct: number; startDate: string | null; endDate: string | null;
}
export type SiteGroup = 'block' | 'watch' | 'ok' | 'done';

/** Share of the planned time already spent (0–100), or null without dates. */
export function plannedPct(site: Pick<SiteLine, 'startDate' | 'endDate'>): number | null {
  if (!site.startDate || !site.endDate) return null;
  const start = new Date(`${site.startDate}T12:00:00Z`).getTime();
  const end = new Date(`${site.endDate}T12:00:00Z`).getTime();
  if (end <= start) return null;
  return Math.max(0, Math.min(100, Math.round(((Date.now() - start) / (end - start)) * 100)));
}

const BLOCKING = new Set<Alert['kind']>(['incident_open', 'document_expired']);

/**
 * The one rule for a site's state (decision 0007), shared by the sites list, the village and the map:
 * only a stop, an open imprévu or an expired document blocks; lateness or anything waiting puts it
 * under watch. `planned` is the share of the planned time already spent (null when not started).
 */
export function siteGroup(site: { status: string; health: string; progressPct: number }, planned: number | null, alert: Alert | undefined): SiteGroup {
  if (site.status === 'done') return 'done';
  // `health` measures money (overdue balance), and money never blocks a site: it puts it under watch.
  if (site.status === 'suspended' || (alert?.severity === 'critical' && BLOCKING.has(alert.kind))) return 'block';
  if (site.health === 'critical') return 'watch';
  if ((planned !== null && site.progressPct < planned - 3) || alert) return 'watch';
  return 'ok';
}

export function groupOf(site: SiteLine, alert: Alert | undefined): SiteGroup {
  return siteGroup(site, site.status === 'pending' ? null : plannedPct(site), alert);
}

export function SiteLines({ sites, waiting }: { sites: SiteLine[]; waiting: Map<string, Alert> }) {
  const { t, locale } = useI18n();
  const groups: SiteGroup[] = ['block', 'watch', 'ok', 'done'];
  const byGroup = new Map<SiteGroup, SiteLine[]>(groups.map((group) => [group, []]));
  for (const site of sites) byGroup.get(groupOf(site, waiting.get(site.id)))!.push(site);
  return (
    <div className="sl-groups">
      {groups.filter((group) => byGroup.get(group)!.length).map((group) => (
        <section key={group} className={`sl-group is-${group}`} aria-labelledby={`sl-${group}`}>
          <h2 id={`sl-${group}`}>{t(`sitelines.group.${group}` as MessageKey)} <span className="mn-count num">{byGroup.get(group)!.length}</span></h2>
          <ul>
            {byGroup.get(group)!.map((site) => {
              const planned = site.status === 'pending' ? null : plannedPct(site);
              const delta = planned === null ? null : site.progressPct - planned;
              const late = delta !== null && delta <= -3 && site.status !== 'done';
              const alert = waiting.get(site.id);
              return (
                <li key={site.id}>
                  <Link to="/app/projects/$projectId" params={{ projectId: site.id }} className="sl-line">
                    <SiteBuilding size="line" progressPct={site.progressPct} late={late} />
                    <span className="sl-name"><span className="h-code">{site.code}</span><b>{site.name}</b><small>{site.clientName ?? '—'}</small></span>
                    <span className="sl-why">{alert
                      ? <span className={group === 'block' ? 'is-bad' : 'is-warn'}>{t(`waiting.${alert.kind}` as MessageKey, alertParams(alert, t as never, locale))}</span>
                      : <span className="sl-calm">{site.status === 'done' ? t('sitelines.delivered') : t('sitelines.nothing')}</span>}</span>
                    <span className="sl-progress">
                      <span className="sl-bar" aria-hidden="true"><i className={late ? 'late' : ''} style={{ width: `${site.progressPct}%` }} />{planned !== null && planned > 0 && planned < 100 ? <em style={{ left: `${planned}%` }} /> : null}</span>
                      <span><b className="num">{site.progressPct} %</b> <span className={late ? (group === 'block' ? 'is-bad' : 'is-warn') : ''}>{site.status === 'pending' ? t('morning.notStarted')
                        : delta === null ? '' : late ? t('morning.behind', { n: -delta }) : site.status === 'done' ? '' : t('morning.onPlan')}</span></span>
                    </span>
                    <span className="sl-end">{site.endDate ? <>{t(site.status === 'done' ? 'sitelines.ended' : 'sitelines.ends')} <DateText value={site.endDate} /></> : '—'}
                      <small>{t('morning.collectedPct', { pct: site.collectedPct })}</small></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
