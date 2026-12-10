// « Today » (spec 023): one page, shaped by the role. The manager sees decisions, cash, sites, photos
import { PaymentClaims } from '@/components/PaymentClaims.tsx';
import { MaterialRequests } from '@/components/MaterialRequests.tsx';
// and clients; the engineer sees weather, phases and what to review; the accountant sees what to
// collect and what to fix; the site lead is sent to the field app.
import { createFileRoute, getRouteApi, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  Camera, Check, CloudRain, FileText, FolderKanban, HardHat, Receipt, Sun, TriangleAlert, Users, Wallet, ClipboardCheck, CalendarClock,
} from 'lucide-react';
import { AlertList, alertsFor, waitingBySite } from '@/components/AlertList.tsx';
import { BuildingKey, Decisions, useDecisions, Village } from '@/components/Morning.tsx';
import { siteGroup } from '@/components/SiteLines.tsx';
import { useAssistant } from '@/components/Intelligence.tsx';
import { AreaChart, Legend, Sparkline } from '@/components/charts.tsx';
import { EmptyState, KpiTile, Panel, Progress, Seg, StatusChip, useRelative, type Shape } from '@/components/kit.tsx';
import { DateText, formatMoney, formatMoneyShort, Money } from '@/components/ui.tsx';
import { getDashboard } from '@/features/office/server.ts';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';
import { SitesMap } from '@/components/SitesMap.tsx';
import { usePhotoViewer } from '@/components/PhotoViewer.tsx';

export const Route = createFileRoute('/app/')({
  validateSearch: (search: Record<string, unknown>): { ask?: string } => (typeof search.ask === 'string' ? { ask: search.ask } : {}),
  loader: () => getDashboard(),
  component: Today,
});

const layout = getRouteApi('/app');
type Data = Awaited<ReturnType<typeof getDashboard>>;
const SITE_SHAPE: Record<string, Shape> = { active: 'progress', suspended: 'blocked', done: 'done', pending: 'todo' };

function Today() {
  const { t, locale, zone } = useI18n();
  const data = Route.useLoaderData();
  const { viewer } = layout.useLoaderData();
  const first = viewer.name.split(' ')[0];
  const dateLine = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: zone }).format(new Date());
  const role = data.role;
  const mine = alertsFor(data.alerts, role);
  const critical = mine.filter((alert) => alert.severity === 'critical').length;
  const kinds = new Set(mine.map((alert) => alert.kind)).size; // one decision per kind (components/Morning.tsx)
  const summary = !mine.length ? t('today.summaryNone') : mine.length === 1 ? t('today.summaryOne')
    : critical === 1 ? t('today.summaryCriticalOne', { n: mine.length }) : critical > 1 ? t('today.summaryCriticalMany', { n: mine.length, critical }) : t('today.summaryMany', { n: mine.length });
  return (
    <div className="stack loose">
      <div className="page-head">
        <div className="grow">
          <h1>{t('dashboard.hello', { name: first })}</h1>
          <p suppressHydrationWarning>{dateLine.charAt(0).toLocaleUpperCase() + dateLine.slice(1)}</p>
          {data.subscription.plan.code === 'free' && (role === 'owner' || role === 'admin') ? <FreePlanLine subscription={data.subscription} /> : null}
          {role === 'owner' || role === 'admin' ? (
            <p className="mn-phrase">{kinds
              ? <><b className={critical ? 'is-hot' : undefined}>{kinds === 1 ? t('morning.headOne') : t('morning.headMany', { n: kinds })}</b> {t('morning.headRest')}</>
              : <b>{t('morning.headNone')}</b>}</p>
          ) : role !== 'site_lead' ? (
            <p className={`today-summary ${critical ? 'is-bad' : mine.length ? 'is-warn' : 'is-ok'}`}>
              <i aria-hidden="true" />{summary}{mine.length ? <a href="#today-list">{t('today.summarySee')}</a> : null}
            </p>
          ) : null}
          {data.subscription.paymentDue ? <p className="error">{t('settings.paymentDue')} <a href="/app/settings">{t('settings.payNow')}</a></p> : null}
        </div>
      </div>
      {data.steps ? <FirstSteps steps={data.steps} orgId={data.settings.orgId} /> : null}
      {role === 'site_lead' ? <SiteLead data={data} /> : role === 'engineer' ? <Engineer data={data} /> : role === 'accountant' ? <Accountant data={data} /> : <Manager data={data} />}
    </div>
  );
}

// ---------------------------------------------------------------- shared blocks

function Sites({ data }: { data: Data }) {
  const { t } = useI18n();
  const sites = data.insights.sites.filter((site) => site.status !== 'done');
  return (
    <Panel title={t('today.sites')} actions={<Link to="/app/projects" className="btn ghost small">{t('ui.seeAll')}</Link>} flush>
      {sites.length ? sites.slice(0, 6).map((site) => (
        <Link key={site.id} to="/app/projects/$projectId" params={{ projectId: site.id }} className="row nowrap"
          style={{ padding: '.6rem 1rem', borderBottom: '1px solid var(--divider)', textDecoration: 'none', color: 'inherit', gap: '.75rem' }}>
          <span style={{ width: 52, height: 40, borderRadius: 6, overflow: 'hidden', background: 'var(--surface-2)', flexShrink: 0, display: 'grid', placeItems: 'center' }}>
            {site.coverId ? <img src={`/api/files/photo/${site.coverId}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" /> : <FolderKanban size={18} style={{ color: 'var(--ink-faint)' }} />}
          </span>
          <span className="grow" style={{ minWidth: 0 }}>
            <span className="trunc" style={{ display: 'block', fontWeight: 600 }}>{site.code} · {site.name}</span>
            <Progress value={site.progressPct} />
          </span>
          <span className="hide-m"><StatusChip shape={site.health === 'critical' ? 'late' : SITE_SHAPE[site.status] ?? 'todo'} label={t(`status.${site.status}` as MessageKey)} /></span>
        </Link>
      )) : <EmptyState icon={FolderKanban} title={t('app.empty')} />}
    </Panel>
  );
}

function Photos({ data }: { data: Data }) {
  const { t, locale, zone } = useI18n();
  const view = usePhotoViewer();
  const time = (value: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short', timeZone: zone }).format(new Date(value));
  return (
    <Panel title={t('today.photos')} actions={<Link to="/app/documents" className="btn ghost small">{t('ui.seeAll')}</Link>}>
      {data.insights.photos.length ? (
        <div className="photo-strip">
          {data.insights.photos.slice(0, 8).map((photo, index, shown) => (
            <a key={photo.id} className="photo-tile" href={`/api/files/photo/${photo.id}`}
              onClick={(event) => { event.preventDefault(); view(shown.map((item) => ({ url: `/api/files/photo/${item.id}`, title: item.projectCode, detail: `${item.author} · ${time(item.takenAt)}`, href: `/app/projects/${item.projectId}` })), index); }}>
              <img src={`/api/files/photo/${photo.id}`} alt="" loading="lazy" />
              <span className="cap">{photo.projectCode} · {time(photo.takenAt)}</span>
            </a>
          ))}
        </div>
      ) : <EmptyState icon={Camera} title={t('today.noPhotos')} />}
    </Panel>
  );
}

function Weather({ data }: { data: Data }) {
  const { t, locale } = useI18n();
  if (!data.weather.length) return null;
  return (
    <Panel title={t('today.weather')}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
        {data.weather.map((site) => {
          const tomorrow = site.days[1] ?? site.days[0];
          const wet = (day: { rain: number }) => day.rain >= data.rainLimit;
          return (
            <div key={site.projectId} className="card stack" style={{ gap: '.3rem', padding: '.75rem .9rem', borderColor: site.days.some(wet) ? 'var(--warn)' : undefined }}>
              <b className="small">{site.code}</b>
              <span className="faint xsmall trunc">{site.location}</span>
              {site.days.length ? site.days.map((day) => (
                <span key={day.date} className="row tight nowrap small">
                  {wet(day) ? <CloudRain size={15} style={{ color: 'var(--info)' }} /> : <Sun size={15} style={{ color: 'var(--warn)' }} />}
                  <span style={{ width: 34 }}>{new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${day.date}T12:00:00Z`))}</span>
                  <b>{day.max}°</b><span className="faint">{day.rain ? t('today.rain', { n: day.rain }) : t('today.noRain')}</span>
                </span>
              )) : <span className="faint xsmall">—</span>}
              {tomorrow ? <span className={`badge ${wet(tomorrow) ? 'warn' : 'ok'}`} style={{ alignSelf: 'flex-start' }}>{wet(tomorrow) ? t('today.pourNotAdvised') : t('today.pourAdvised')}</span> : null}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function Clients({ data }: { data: Data }) {
  const { t } = useI18n();
  const ago = useRelative();
  const events = data.insights.clientActivity;
  const key = (command: string) => (['message_post', 'milestone_client_sign', 'milestone_client_validate', 'portal_device_verified'].includes(command.replace('.', '_'))
    ? command.replace('.', '_') : 'other');
  return (
    <Panel title={t('today.clients')}>
      {events.length ? (
        <div className="feed lined">
          {events.slice(0, 6).map((event, index) => (
            <div key={index} className="feed-item">
              <Users size={16} style={{ color: 'var(--ink-faint)', marginTop: 3 }} />
              <span className="f-text">{t(`today.events.${key(event.command)}` as MessageKey, { client: event.clientName ?? '—' })}
                {event.projectId ? <> · <Link to="/app/projects/$projectId" params={{ projectId: event.projectId }}>{event.projectName}</Link></> : null}</span>
              <span className="f-time" suppressHydrationWarning>{ago(event.at)}</span>
            </div>
          ))}
        </div>
      ) : <p className="muted small" style={{ margin: 0 }}>{t('today.noClientActivity')}</p>}
    </Panel>
  );
}

// ---------------------------------------------------------------- shared v2 blocks (spec 089)

type Group = 'all' | 'money' | 'field' | 'docs';
const GROUP_OF: Record<string, Exclude<Group, 'all'>> = {
  invoice_overdue: 'money', collection_gap: 'money',
  document_expired: 'docs', document_expiring: 'docs', document_to_fix: 'docs',
  milestone_late: 'field', incident_open: 'field', reports_to_review: 'field', task_late: 'field',
};

/** « To handle today », filterable by kind (money, field, documents). */
function ToHandle({ data, id = 'today-list' }: { data: Data; id?: string }) {
  const { t } = useI18n();
  const [group, setGroup] = useState<Group>('all');
  const mine = alertsFor(data.alerts, data.role);
  const count = (g: Group) => (g === 'all' ? mine.length : mine.filter((alert) => GROUP_OF[alert.kind] === g).length);
  const shown = group === 'all' ? mine : mine.filter((alert) => GROUP_OF[alert.kind] === group);
  const groups = (['all', 'money', 'field', 'docs'] as const).filter((g) => g === 'all' || count(g) > 0);
  return (
    <Panel title={t('today.toHandle')} sub={mine.length ? String(mine.length) : undefined} id={id}
      actions={groups.length > 2 ? (
        <div className="chip-filter" role="tablist" aria-label={t('today.filter')}>
          {groups.map((g) => (
            <button key={g} type="button" role="tab" aria-selected={group === g} className={group === g ? 'on' : undefined} onClick={() => setGroup(g)}>
              {t(`today.groups.${g}` as MessageKey)} <span className="num">{count(g)}</span>
            </button>
          ))}
        </div>
      ) : undefined}>
      <AlertList alerts={shown} limit={6} />
    </Panel>
  );
}

// ---------------------------------------------------------------- manager (owner, admin)
//
// Spec 095: the page follows the manager's four morning questions, each fact in one place.
// 1. What must I decide? — client payments to confirm, then the prepared decisions.
// 2. Is the money fine? — cash in 30 days, what is owed (and how late), this week, margin; history.
// 3. How are my sites? — one block, three views of the same sites (buildings, map, photos),
//    every view using the one state rule; the field facts (reports, documents, crew) on top.
// 4. What else happened? — recent photos and the clients' activity (the assistant is in the top bar).

function Manager({ data }: { data: Data }) {
  const { t } = useI18n();
  const { ask } = Route.useSearch();
  const currency = data.settings.currencyCode;
  const mine = alertsFor(data.alerts, data.role);
  const decisions = useDecisions(mine, currency, data.finance?.overdueMinor ?? null);
  // The assistant lives in the top bar (Struo IA, Ctrl J); a link /app?ask=… opens it with the question.
  const assistant = useAssistant();
  useEffect(() => { if (ask) assistant.open(ask); }, [ask]); // eslint-disable-line react-hooks/exhaustive-deps
  // The decisions group the alerts by kind; every alert, one by one with its filters, stays one click away.
  const [detail, setDetail] = useState(false);
  return (
    <>
      <PaymentClaims claims={data.claims} canWrite={data.role !== 'engineer'} onDone={() => { window.location.reload(); }} compact />
      <section className="mn-section" aria-labelledby="mn-ready" id="today-list">
        <div className="mn-head"><h2 id="mn-ready">{t('morning.ready')} <span className="mn-count num">{decisions.length}</span></h2>
          <span className="mn-note">{t('morning.readyNote')}</span></div>
        <Decisions items={decisions} />
        {mine.length ? (
          <button type="button" className="btn ghost small mn-detail" aria-expanded={detail} aria-controls="today-detail" onClick={() => setDetail((open) => !open)}>
            {detail ? t('morning.detailHide') : t('morning.detailShow', { n: mine.length })}
          </button>
        ) : null}
        {detail ? <ToHandle data={data} id="today-detail" /> : null}
      </section>
      {data.finance ? <MoneyBlock data={data} /> : null}
      <SitesBlock data={data} alerts={mine} />
      <div className="grid-main">
        <Photos data={data} />
        <Clients data={data} />
      </div>
    </>
  );
}

/** Question 2: the money — four figures in one register, then where it comes from over 6 months. */
function MoneyBlock({ data }: { data: Data }) {
  const { t, locale } = useI18n();
  const f = data.finance!;
  const currency = data.settings.currencyCode;
  const short = (minor: number) => formatMoneyShort(locale, minor, currency);
  const money = (minor: number) => formatMoney(locale, minor, currency);
  const overdue = data.alerts.filter((alert) => alert.kind === 'invoice_overdue');
  const oldest = overdue.reduce<number | null>((max, alert) => Math.max(max ?? 0, Number(alert.params.days) || 0), null);
  const overduePct = f.receivableMinor > 0 ? Math.round((f.overdueMinor / f.receivableMinor) * 100) : 0;
  const history = data.insights.cash;
  const monthLabel = (month: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { month: 'short', timeZone: 'UTC' }).format(new Date(`${month}-15T12:00:00Z`));
  const cumulative = (values: number[]) => values.reduce<number[]>((acc, value) => [...acc, (acc.at(-1) ?? 0) + value], []);
  const collected = cumulative(history.map((item) => item.collected));
  const invoiced = cumulative(history.map((item) => item.invoiced));
  const cash = data.cash;
  const week = cash ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${cash.lowest.weekFrom}T12:00:00Z`)) : '';
  return (
    <section className="mn-section" aria-labelledby="mn-money">
      <div className="mn-head"><h2 id="mn-money">{t('morning.money')}</h2>
        <Link to="/app/finance" className="btn ghost small mn-all">{t('morning.seeFinance')}</Link></div>
      <div className="mn-register mn-money" aria-label={t('morning.money')}>
        {cash ? (
          <a href="/app/finance?tab=cash">
            <span className="r-l">{t('cash.in', { n: 30 })}</span>
            <span className="r-v num">{short(cash.d30)}<Sparkline values={cash.weeks} color="var(--data-1)" width={88} height={26} /></span>
            <span className={`r-c${cash.lowest.balanceMinor < 0 ? ' is-bad' : ''}`}>{cash.lowest.balanceMinor < 0 ? t('cash.lowestShort', { amount: short(cash.lowest.balanceMinor) }) : t('today.lowPoint', { amount: short(cash.lowest.balanceMinor), week })}</span>
          </a>
        ) : null}
        <a href="/app/finance">
          <span className="r-l">{t('dashboard.receivable')}</span>
          <span className="r-v num">{short(f.receivableMinor)}</span>
          <span className="k-split" aria-hidden="true"><i style={{ width: `${100 - overduePct}%` }} /><i className="bad" style={{ width: `${overduePct}%` }} /></span>
          <span className="r-c">{f.overdueMinor
            ? <><span className="is-bad">{t('today.overdueShort', { amount: short(f.overdueMinor) })}</span>{` · ${t(f.overdueCount === 1 ? 'morning.invoiceOne' : 'morning.invoices', { n: f.overdueCount })}`}{oldest ? `, ${t('morning.oldest', { days: oldest })}` : ''}</>
            : t('morning.nothingLate')}{f.dueSoonMinor ? <><br />{t('today.dueSoonShort', { amount: short(f.dueSoonMinor) })}</> : null}</span>
        </a>
        <a href="/app/finance?tab=payments">
          <span className="r-l">{t('morning.collectedWeek')}</span>
          <span className="r-v num">{short(f.collectedWeekMinor)}</span>
          <span className="r-c">{t('morning.last7')}</span>
        </a>
        <a href="/app/indicators">
          <span className="r-l">{t('today.projectedMargin')}</span>
          <span className={`r-v num${f.projectedMarginPct !== null && f.projectedMarginPct < 10 ? ' is-bad' : ''}`}>{f.projectedMarginPct === null ? '—' : `${f.projectedMarginPct} %`}</span>
          <span className="r-c">{t('today.currentMargin', { pct: f.marginPct ?? 0 })}</span>
        </a>
      </div>
      {history.length || data.insights.risk.length ? (
        <div className="grid-main">
          {history.length ? (
            <Panel title={t('today.cashTitle')} sub={t('today.cashSub', { amount: money(collected.at(-1) ?? 0) })}>
              <AreaChart labels={history.map((item) => monthLabel(item.month))} main={collected} compare={invoiced} locale={locale} label={t('today.cashTitle')}
                format={money} gap partial names={{ main: t('today.collected'), compare: t('today.invoiced'), gap: t('today.gapToCollect') }} height={180} />
              <Legend items={[{ label: t('today.collected'), color: 'var(--data-1)' }, { label: t('today.invoiced'), color: 'var(--ink-faint)', dashed: true }, { label: t('today.gapToCollect'), color: 'color-mix(in srgb, var(--bad) 30%, transparent)' }]} />
            </Panel>
          ) : <span />}
          {data.insights.risk.length ? (
            <Panel title={t('today.risk')} sub={t('today.riskSub')}>
              <div className="risk-list">
                {data.insights.risk.slice(0, 4).map((client) => (
                  <div key={client.clientId} className="risk-row">
                    <span className="trunc">{client.clientName}</span>
                    <Progress value={client.score} tone={client.score >= 60 ? 'bad' : client.score >= 30 ? 'warn' : 'ok'} label={false} />
                    <b className={`num ${client.score >= 60 ? 'bad-text' : client.score >= 30 ? 'warn-text' : ''}`}>{client.score}</b>
                  </div>
                ))}
              </div>
            </Panel>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** Each site's state by the one rule (decision 0007), for the village, the map and the list alike. */
function groupsOf(data: Data, alerts: Data['alerts']) {
  const waiting = waitingBySite(alerts);
  return new Map(data.insights.sites.map((site) => [site.id, siteGroup(site, site.status === 'pending' ? null : site.plannedPct, waiting.get(site.id))] as const));
}

type SitesView = 'buildings' | 'map' | 'photos';
const VIEW_KEY = 'struo.today.sitesView';

/** Question 3: the sites — one block, three views of the same sites, one state rule for all. */
function SitesBlock({ data, alerts }: { data: Data; alerts: Data['alerts'] }) {
  const { t } = useI18n();
  const [view, setView] = useState<SitesView>('buildings');
  // The last view chosen on this device, read after hydration (the server always draws the buildings).
  useEffect(() => {
    const saved = window.localStorage.getItem(VIEW_KEY);
    if (saved === 'map' || saved === 'photos') setView(saved);
  }, []);
  const choose = (next: SitesView) => { setView(next); try { window.localStorage.setItem(VIEW_KEY, next); } catch { /* private mode */ } };
  const waiting = waitingBySite(alerts);
  const groups = groupsOf(data, alerts);
  const open = data.insights.sites.filter((site) => site.status !== 'done');
  const rank: Record<string, number> = { block: 0, watch: 1, ok: 2, done: 3 };
  const sites = [...open].sort((a, b) => rank[groups.get(a.id)!]! - rank[groups.get(b.id)!]!
    || ((a.progressPct - (a.plannedPct ?? a.progressPct)) - (b.progressPct - (b.plannedPct ?? b.progressPct))));
  const expired = data.alerts.filter((alert) => alert.kind === 'document_expired');
  const reports = data.operations.reportsToReview;
  return (
    <section className="mn-section" aria-labelledby="mn-sites">
      <div className="mn-head">
        <h2 id="mn-sites">{t('morning.sites')} <span className="mn-count num">{open.length}</span></h2>
        <Seg label={t('morning.sitesView')} value={view} onChange={choose}
          items={[{ value: 'buildings', label: t('morning.viewBuildings') }, { value: 'map', label: t('morning.viewMap') }, { value: 'photos', label: t('morning.viewPhotos') }]} />
        <Link to="/app/projects" className="btn ghost small mn-all">{t('ui.seeAll')}</Link>
      </div>
      <p className="mn-facts">
        <a href="/app/field">{reports ? <b className="num">{t(reports === 1 ? 'morning.factReportOne' : 'morning.factReports', { n: reports })}</b> : t('morning.factNoReport')}</a>
        <span aria-hidden="true">·</span>
        <a href="/app/documents">{expired.length
          ? <><b className={`num${expired.length ? ' is-bad' : ''}`}>{expired.length} {t(expired.length === 1 ? 'morning.expiredDocOne' : 'morning.expiredDocs')}</b>{` (${String(expired[0]!.params.title ?? '')}${expired[0]!.params.project ? `, ${String(expired[0]!.params.project)}` : ''})`}</>
          : t('morning.allValid')}</a>
        <span aria-hidden="true">·</span>
        <a href="/app/crew">{t('morning.factCrew', { workers: data.crew.workers, sites: data.crew.sites })}</a>
      </p>
      {!sites.length ? <EmptyState icon={FolderKanban} title={t('app.empty')} /> : view === 'map' ? (
        <SitesMap sites={data.insights.sites} groups={groups} embedded />
      ) : view === 'photos' ? (
        <SitePhotos sites={sites} />
      ) : (
        <>
          <BuildingKey />
          <Village doneCount={data.insights.sites.length - open.length} sites={sites.map((site) => {
            const alert = waiting.get(site.id);
            return {
              id: site.id, code: site.code, name: site.name, status: site.status, health: site.health, group: groups.get(site.id)!,
              progressPct: site.progressPct, plannedPct: site.status === 'pending' ? null : site.plannedPct,
              collectedPct: data.role === 'engineer' ? null : site.collectedPct ?? null,
              waiting: alert ? t(`morning.pill.${alert.kind}` as MessageKey) : null,
            };
          })} />
        </>
      )}
    </section>
  );
}

/** The photo view of the sites: the latest photo of each, real progress against the planned share of time. */
function SitePhotos({ sites }: { sites: Data['insights']['sites'] }) {
  const { t } = useI18n();
  return (
    <div className="ts-cards">
      {sites.map((site) => {
        const planned = site.status === 'pending' ? null : site.plannedPct;
        const delta = planned === null ? null : site.progressPct - planned;
        const late = delta !== null && delta <= -3;
        return (
          <Link key={site.id} to="/app/projects/$projectId" params={{ projectId: site.id }} className="ts-card">
            <span className="sc-photo">
              {site.coverId ? <img src={`/api/files/photo/${site.coverId}`} alt="" loading="lazy" /> : <FolderKanban size={22} />}
              <StatusChip shape={SITE_SHAPE[site.status] ?? 'todo'} label={t(`status.${site.status}` as MessageKey)} />
            </span>
            <span className="sc-name"><span className="sc-code">{site.code}</span> <b className="trunc">{site.name}</b></span>
            <span className="sc-bar" aria-hidden="true">
              <i className={late ? 'late' : ''} style={{ width: `${site.progressPct}%` }} />
              {planned !== null && planned > 0 && planned < 100 ? <em style={{ left: `${planned}%` }} /> : null}
            </span>
            <span className="sc-foot">
              <span><b className="num">{site.progressPct} %</b>{planned !== null ? ` · ${t('today.planned', { pct: planned })}` : ''}</span>
              {delta !== null ? <span className={late ? 'warn-text' : ''}>{delta > 0 ? '+' : ''}{delta} pts</span> : null}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- engineer

function Engineer({ data }: { data: Data }) {
  const { t } = useI18n();
  const ops = data.operations;
  const sites = data.insights.sites.filter((site) => site.status === 'active' || site.status === 'suspended');
  const phaseNames = sites[0]?.phases.map((phase) => phase.name) ?? [];
  const late = data.alerts.filter((alert) => alert.kind === 'milestone_late').length;
  return (
    <>
      <div className="grid kpis">
        <KpiTile icon={ClipboardCheck} label={t('desk.inbox')} value={ops.reportsToReview} tone={ops.reportsToReview ? 'brand' : undefined} onClick={() => { window.location.href = '/app/field'; }} />
        <KpiTile icon={TriangleAlert} label={t('dashboard.openIncidents')} value={ops.openIncidents} tone={ops.openIncidents ? 'bad' : undefined} onClick={() => { window.location.href = '/app/field?tab=incidents'; }} />
        <KpiTile icon={CalendarClock} label={t('planning.late')} value={late} tone={late ? 'bad' : undefined} onClick={() => { window.location.href = '/app/planning'; }} />
        <KpiTile icon={Camera} label={t('dashboard.photosWeek')} value={ops.photosWeek} sub={`${t('dashboard.reportsWeek')} ${ops.reportsWeek}`} />
        <KpiTile icon={HardHat} label={t('crew.tile')} value={data.crew.workers} sub={t('crew.tileSub', { sites: data.crew.sites })} onClick={() => { window.location.href = '/app/crew'; }} />
      </div>
      <MaterialRequests canHandle showSite />
      <SitesMap sites={data.insights.sites} groups={groupsOf(data, alertsFor(data.alerts, data.role))} />
      <Weather data={data} />
      <div className="grid-main">
        <Panel title={t('today.phases')} flush>
          <div className="table-wrap" style={{ padding: '.75rem 1rem' }}>
            <div className="matrix" style={{ gridTemplateColumns: `minmax(140px, 1.4fr) repeat(${phaseNames.length}, minmax(70px, 1fr))` }}>
              <span />{phaseNames.map((name) => <span key={name} className="m-head">{name}</span>)}
              {sites.map((site) => (
                <Row key={site.id} site={site} />
              ))}
            </div>
          </div>
        </Panel>
        <ToHandle data={data} />
      </div>
      <Photos data={data} />
    </>
  );
}

function Row({ site }: { site: Data['insights']['sites'][number] }) {
  return (
    <>
      <Link to="/app/projects/$projectId" params={{ projectId: site.id }} className="trunc small" style={{ alignSelf: 'center', fontWeight: 600, color: 'inherit' }}>{site.code} · {site.name}</Link>
      {site.phases.map((phase) => (
        <span key={phase.name} className={`m-cell ${phase.progress >= 100 ? 'full' : ''}`} title={`${phase.name} ${phase.progress} %`}>
          <i style={{ width: `${phase.progress}%` }} /><span>{phase.progress}</span>
        </span>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- accountant

function Accountant({ data }: { data: Data }) {
  const { t, locale } = useI18n();
  const money = (minor: number) => formatMoney(locale, minor, data.settings.currencyCode);
  const thisMonth = data.insights.cash.at(-1)?.collected ?? 0;
  const aging = data.aging;
  const buckets = ['notDue', 'd30', 'd60', 'd90', 'd90plus'] as const;
  const colors = ['var(--age-0)', 'var(--age-1)', 'var(--age-2)', 'var(--age-3)', 'var(--age-4)'];
  const total = aging ? buckets.reduce((sum, bucket) => sum + aging[bucket].amount, 0) : 0;
  const docs = data.alerts.filter((alert) => alert.kind.startsWith('document_')).length;
  return (
    <>
      <div className="grid kpis">
        <KpiTile icon={Wallet} label={t('today.collectedMonth')} value={money(thisMonth)} tone="brand" onClick={() => { window.location.href = '/app/finance'; }} />
        <KpiTile icon={Receipt} label={t('dashboard.receivable')} value={data.finance ? money(data.finance.receivableMinor) : '—'} />
        <KpiTile icon={TriangleAlert} label={t('dashboard.overdue')} value={data.finance ? money(data.finance.overdueMinor) : '—'} tone={data.finance?.overdueMinor ? 'bad' : undefined} />
        <KpiTile icon={FileText} label={t('docs.toFix')} value={docs} tone={docs ? 'bad' : undefined} />
      </div>
      {aging ? (
        <Panel title={t('fin.agingTitle')} sub={money(total)}>
          <div className="stackbar" style={{ height: 14 }}>{buckets.map((bucket, index) => <i key={bucket} style={{ width: `${total ? (aging[bucket].amount / total) * 100 : 0}%`, background: colors[index] }} />)}</div>
          <div className="legend" style={{ marginTop: '.6rem' }}>{buckets.map((bucket, index) => <span key={bucket}><i style={{ ['--c' as string]: colors[index] }} />{t(`finance.aging.${bucket}`)} · <b>{money(aging[bucket].amount)}</b></span>)}</div>
        </Panel>
      ) : null}
      <PaymentClaims claims={data.claims} canWrite onDone={() => { window.location.reload(); }} compact />
      <div className="grid-main">
        <ToHandle data={data} />
        <Panel title={t('today.lastPayments')} flush>
          {data.payments.length ? data.payments.map((payment) => (
            <div key={payment.id} className="row nowrap small" style={{ padding: '.55rem 1rem', borderBottom: '1px solid var(--divider)' }}>
              <span className="grow trunc"><b>{payment.projectName}</b> · {t(`finance.methods.${payment.method as 'other'}`)}</span>
              <span className="faint"><DateText value={payment.receivedOn} /></span><b className="num"><Money minor={payment.amountMinor} currency={payment.currencyCode} /></b>
            </div>
          )) : <p className="muted small" style={{ padding: '1rem', margin: 0 }}>{t('app.empty')}</p>}
        </Panel>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- site lead

function SiteLead({ data }: { data: Data }) {
  const { t } = useI18n();
  return (
    <>
      <div className="card stack" style={{ alignItems: 'flex-start' }}>
        <HardHat size={32} style={{ color: 'var(--brand)' }} />
        <h2 style={{ margin: 0 }}>{t('today.myDay')}</h2>
        <p className="muted" style={{ margin: 0 }}>{t('today.fieldHint')}</p>
        <a href="/field" className="btn large"><HardHat size={18} />{t('today.openField')}</a>
      </div>
      <Weather data={data} />
      <Sites data={data} />
    </>
  );
}

/** Spec 097: the free plan has no end; the owner sees where the company stands against its limits. */
function FreePlanLine({ subscription }: { subscription: { plan: { maxProjects: number | null; maxUsers: number | null }; projects: number; users: number } }) {
  const { t } = useI18n();
  const { plan, projects, users } = subscription;
  const full = (plan.maxProjects !== null && projects >= plan.maxProjects) || (plan.maxUsers !== null && users >= plan.maxUsers);
  return (
    <p className={full ? 'notice small free-line' : 'muted small'}>
      {t('free.line', { projects, maxProjects: plan.maxProjects ?? '∞', users, maxUsers: plan.maxUsers ?? '∞' })}
      {full ? <> {t('free.atLimit')} <Link to="/app/settings" search={{ tab: 'subscription' }}>{t('free.seePlans')}</Link></> : null}
    </p>
  );
}

/**
 * Spec 098: the first day. Four steps read from what exists, each with the gesture that does it.
 * Gone once all are done, or when the owner hides it.
 */
function FirstSteps({ steps, orgId }: { steps: { site: boolean; lead: boolean; report: boolean; client: boolean }; orgId: string }) {
  const { t } = useI18n();
  const key = `struo.firstSteps.${orgId}`;
  const [hidden, setHidden] = useState(true);
  useEffect(() => { try { setHidden(localStorage.getItem(key) === 'hidden'); } catch { setHidden(false); } }, [key]);
  const items = [
    { done: steps.site, label: t('start.site'), hint: t('start.siteHint'), to: '/app/projects', search: { new: '1' } },
    { done: steps.lead, label: t('start.lead'), hint: t('start.leadHint'), to: '/app/team', search: { invite: 'site_lead' } },
    { done: steps.report, label: t('start.report'), hint: t('start.reportHint'), to: '/app/field', search: {} },
    { done: steps.client, label: t('start.client'), hint: t('start.clientHint'), to: '/app/projects', search: {} },
  ];
  const done = items.filter((item) => item.done).length;
  if (hidden || done === items.length) return null;
  const next = items.findIndex((item) => !item.done);
  return (
    <section className="card first-steps" aria-labelledby="first-steps-title">
      <div className="first-steps-head">
        <div>
          <h2 id="first-steps-title">{t('start.title')}</h2>
          <p className="muted small">{t('start.sub', { done, total: items.length })}</p>
        </div>
        <button type="button" className="btn ghost small" onClick={() => { try { localStorage.setItem(key, 'hidden'); } catch { /* private mode */ } setHidden(true); }}>{t('start.hide')}</button>
      </div>
      <ol className="first-steps-list">
        {items.map((item, index) => (
          <li key={item.label} className={item.done ? 'is-done' : index === next ? 'is-next' : ''}>
            <span className="first-steps-mark" aria-hidden="true">{item.done ? <Check size={14} /> : index + 1}</span>
            <span className="grow"><b>{item.label}</b>{item.done ? null : <span className="small muted">{item.hint}</span>}</span>
            {item.done ? <span className="small muted">{t('start.done')}</span> : (
              <Link to={item.to} search={item.search as never} className={`btn small ${index === next ? '' : 'secondary'}`}>{t('start.go')}</Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
