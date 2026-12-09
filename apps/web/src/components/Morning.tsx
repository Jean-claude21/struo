// The prepared morning (spec 094): what waits for the manager, already sorted, each with the one
// gesture that settles it; the money in four figures; the sites drawn as buildings against their
// plan. Struo prepares, the person decides: nothing here sends, pays or deletes by itself.
import type { SiteGroup } from './SiteLines.tsx';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import {
  CalendarClock, ChevronRight, ClipboardCheck, FileWarning, ListChecks, Receipt, TriangleAlert, Wallet, type LucideIcon,
} from 'lucide-react';
import type { Alert } from '@struo/core';
import { alertParams, alertTarget } from '@/components/AlertList.tsx';
import { SiteBuilding } from '@/components/SiteBuilding.tsx';
import { formatMoney, formatMoneyShort } from '@/components/ui.tsx';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';

type Tone = 'block' | 'watch' | 'calm';
interface Decision { key: string; tone: Tone; icon: LucideIcon; what: string; context: string; amount: string | null; action: string; href: string }

const ICON: Record<Alert['kind'], LucideIcon> = {
  invoice_overdue: Receipt, collection_gap: Wallet, document_expired: FileWarning, document_expiring: FileWarning, document_to_fix: FileWarning,
  milestone_late: CalendarClock, incident_open: TriangleAlert, reports_to_review: ClipboardCheck, task_late: ListChecks,
};

const RANK = { critical: 0, important: 1, info: 2 } as const;
const KIND_ORDER: Alert['kind'][] = ['incident_open', 'invoice_overdue', 'document_expired', 'reports_to_review', 'milestone_late', 'collection_gap', 'document_to_fix', 'document_expiring', 'task_late'];
const LINK: Partial<Record<Alert['kind'], string>> = {
  invoice_overdue: '/app/finance', document_expired: '/app/documents', document_expiring: '/app/documents', document_to_fix: '/app/documents',
  incident_open: '/app/field?tab=incidents', milestone_late: '/app/planning', collection_gap: '/app/projects', task_late: '/app/tasks',
};

/**
 * The alerts, said as decisions: one line per kind of thing to settle. A kind with one case names it;
 * a kind with several names the most urgent one and counts the rest. `overdueMinor` is the server's
 * total of overdue invoices (no sum is made here).
 */
export function useDecisions(alerts: Alert[], currency: string, overdueMinor: number | null): Decision[] {
  const { t, locale } = useI18n();
  const byKind = new Map<Alert['kind'], Alert[]>();
  for (const alert of alerts) byKind.set(alert.kind, [...(byKind.get(alert.kind) ?? []), alert]);
  const lines = [...byKind].map(([kind, list]) => {
    const top = list[0]!; // listAlerts sorts by severity, then weight
    const params = alertParams(top, t as never, locale);
    const severity = list.reduce((worst, alert) => (RANK[alert.severity] < RANK[worst] ? alert.severity : worst), top.severity);
    const tone: Tone = severity === 'critical' ? 'block' : severity === 'important' ? 'watch' : 'calm';
    const many = list.length > 1;
    const amount = kind === 'invoice_overdue'
      ? (many ? (overdueMinor === null ? null : formatMoney(locale, overdueMinor, currency))
        : typeof top.params.amount === 'number' ? formatMoney(locale, top.params.amount, typeof top.params.currency === 'string' ? top.params.currency : currency) : null)
      : null;
    return {
      severity, kind,
      item: {
        key: kind, tone, icon: ICON[kind] ?? TriangleAlert, amount,
        what: many ? t(`morning.many.${kind}` as MessageKey, { n: list.length }) : t(`morning.what.${kind}` as MessageKey, params),
        context: many ? t('morning.first', { text: t(`morning.what.${kind}` as MessageKey, params) }) : t(`morning.context.${kind}` as MessageKey, params),
        action: t(`morning.${many ? 'actionMany' : 'action'}.${kind}` as MessageKey),
        href: many ? LINK[kind] ?? alertTarget(top) : alertTarget(top),
      } satisfies Decision,
    };
  });
  return lines
    .sort((a, b) => RANK[a.severity] - RANK[b.severity] || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
    .map((line) => line.item);
}

/** The decisions list: one filled button, on the first line; the others are outlined. */
export function Decisions({ items, limit = 6, id }: { items: Decision[]; limit?: number; id?: string }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  if (!items.length) return <p className="mn-empty">{t('morning.nothing')}</p>;
  const shown = all ? items : items.slice(0, limit);
  return (
    <>
      <ul className="mn-decisions" id={id}>
        {shown.map((item, index) => {
          const Icon = item.icon;
          return (
            <li key={item.key} className={`is-${item.tone}`}>
              <span className="mn-ico" aria-hidden="true"><Icon size={16} /></span>
              <span className="mn-what">{item.what}</span>
              {item.amount ? <span className="mn-amount num">{item.amount}</span> : null}
              <span className="mn-ctx">{item.context}</span>
              <span className="mn-act">
                <a href={item.href} className={`btn small ${index === 0 ? '' : 'secondary'}`}>{item.action}</a>
              </span>
            </li>
          );
        })}
      </ul>
      {items.length > limit ? (
        <button type="button" className="btn ghost small mn-more" onClick={() => setAll(!all)}>
          {all ? t('morning.less') : t('morning.more', { n: items.length - limit })}
        </button>
      ) : null}
    </>
  );
}

export interface RegisterFigures {
  currency: string;
  overdueMinor: number; overdueCount: number; oldestDays: number | null;
  collectedWeekMinor: number;
  reportsToReview: number; openIncidents: number;
  expired: { count: number; first: string | null; project: string | null };
}

/** Four figures, each a link to where it is handled. */
export function Register({ f }: { f: RegisterFigures }) {
  const { t, locale } = useI18n();
  const short = (minor: number) => formatMoneyShort(locale, minor, f.currency);
  return (
    <div className="mn-register" aria-label={t('morning.registerLabel')}>
      <a href="/app/finance">
        <span className="r-l">{t('morning.overdue')}</span>
        <span className="r-v num">{short(f.overdueMinor)}</span>
        <span className="r-c">{f.overdueCount
          ? <><span className="is-bad">{t(f.overdueCount === 1 ? 'morning.invoiceOne' : 'morning.invoices', { n: f.overdueCount })}</span>{f.oldestDays ? `, ${t('morning.oldest', { days: f.oldestDays })}` : ''}</>
          : t('morning.nothingLate')}</span>
      </a>
      <a href="/app/finance?tab=payments">
        <span className="r-l">{t('morning.collectedWeek')}</span>
        <span className="r-v num">{short(f.collectedWeekMinor)}</span>
        <span className="r-c">{t('morning.last7')}</span>
      </a>
      <a href="/app/field">
        <span className="r-l">{t('morning.reports')}</span>
        <span className="r-v num">{f.reportsToReview}</span>
        <span className="r-c">{f.openIncidents ? t(f.openIncidents === 1 ? 'morning.incidentOne' : 'morning.incidents', { n: f.openIncidents }) : t('morning.noIncident')}</span>
      </a>
      <a href="/app/documents">
        <span className="r-l">{t('morning.compliance')}</span>
        <span className="r-v num">{f.expired.count}<small>{t(f.expired.count === 1 ? 'morning.expiredDocOne' : 'morning.expiredDocs')}</small></span>
        <span className="r-c">{f.expired.first ? <><span className="is-bad">{f.expired.first}</span>{f.expired.project ? ` · ${f.expired.project}` : ''}</> : t('morning.allValid')}</span>
      </a>
    </div>
  );
}

export interface VillageSite {
  id: string; code: string; name: string; status: string; health: string;
  progressPct: number; plannedPct: number | null; collectedPct: number | null; waiting: string | null;
  /** The site's state by the one rule (siteGroup, decision 0007). */
  group: SiteGroup;
}

/** The sites, each drawn at its real progress; the part being built is hatched when it runs late. */
export function Village({ sites, doneCount }: { sites: VillageSite[]; doneCount: number }) {
  const { t } = useI18n();
  return (
    <>
      <ul className="mn-village">
        {sites.map((site) => {
          const delta = site.plannedPct === null ? null : site.progressPct - site.plannedPct;
          const late = delta !== null && delta <= -3;
          const gap = site.status === 'pending' || site.plannedPct === null ? t('morning.notStarted') : late ? t('morning.behind', { n: -delta! }) : t('morning.onPlan');
          const tone = site.group === 'block' ? 'block' : site.group === 'watch' ? 'watch' : 'calm';
          return (
            <li key={site.id}>
              <Link to="/app/projects/$projectId" params={{ projectId: site.id }} className="mn-house">
                <SiteBuilding progressPct={site.progressPct} late={late} label={t('morning.drawn', { name: site.name, pct: site.progressPct, gap })} />
                <span className="h-name"><span className="h-code">{site.code}</span>{site.name}</span>
                <span className="h-line"><b className="num">{site.progressPct} %</b><span className={late ? (tone === 'block' ? 'is-bad' : 'is-warn') : ''}>{gap}</span></span>
                <span className="h-foot">
                  <span className={`mn-pill is-${tone}`}>{site.waiting ?? t(`status.${site.status}` as MessageKey)}</span>
                  {site.collectedPct !== null ? <span className="h-paid">{t('morning.collectedPct', { pct: site.collectedPct })}</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
        {doneCount ? (
          <li className="mn-done">
            <Link to="/app/projects" search={{ status: 'done' } as never}>
              <b className="num">{doneCount}</b><span>{t(doneCount === 1 ? 'morning.doneSiteOne' : 'morning.doneSites')}</span>
              <span className="d-see">{t('morning.seeDone')}<ChevronRight size={14} /></span>
            </Link>
          </li>
        ) : null}
      </ul>
    </>
  );
}

/** The key: what is solid, dashed and hatched on the drawings. */
export function BuildingKey() {
  const { t } = useI18n();
  return (
    <span className="mn-key" aria-hidden="true">
      <span><i className="k-done" />{t('morning.keyDone')}</span>
      <span><i className="k-rest" />{t('morning.keyRest')}</span>
      <span><i className="k-late" />{t('morning.keyLate')}</span>
    </span>
  );
}
