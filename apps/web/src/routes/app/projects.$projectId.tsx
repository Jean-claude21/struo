import { can, sees } from '@struo/core/permissions';
import { SitePlace, placeFrom } from '@/components/SitePlace.tsx';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { DocumentDialog, ExpenseDialog, InvoiceDialog, MilestoneDialog, PaymentDialog, ReminderDialog, ReportCard } from '@/components/forms.tsx';
import { Badge, DateText, Empty, ErrorText, Field, formData, formatMoney, Kpi, Money, parseMoney, Progress, Tabs, todayIso, useAction } from '@/components/ui.tsx';
import {
  addPhase, archiveProject, createChangeOrder, createPortalLink, decideChangeOrder, getProjectPage, getSiteDay, invoiceChangeOrder, sendChangeOrder, postMessage, removePhase, resolveIncident, revokePortalLink,
  updateDocument, updateMilestone, updatePhase, updateProject,
} from '@/features/office/server.ts';
import { DocumentRows, InvoiceTable, MilestoneRows } from '@/components/tables.tsx';
import { ClientTab } from '@/components/ClientInvite.tsx';
import { Donut, HBars } from '@/components/charts.tsx';
import { Drawer, KpiTile, Panel, Progress as Bar, StatusChip } from '@/components/kit.tsx';
import { MoneyCell } from '@/components/cells.tsx';
import { EndHint } from '@/components/SiteBits.tsx';
import { plannedPct, siteGroup } from '@/components/SiteLines.tsx';
import { alertParams, alertTarget } from '@/components/AlertList.tsx';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';
import { NotesThread, TaskBoard } from '@/components/Work.tsx';
import { usePhotoViewer } from '@/components/PhotoViewer.tsx';
import { DayJournal } from '@/routes/print.journal.tsx';
import { ChevronLeft, ChevronRight, FileText, Pencil, Plus } from 'lucide-react';
import { ClientReportTab } from '@/components/ClientReportEditor.tsx';
import { MaterialRequests } from '@/components/MaterialRequests.tsx';

export const Route = createFileRoute('/app/projects/$projectId')({
  validateSearch: (search: Record<string, unknown>): { tab?: string; report?: string } => ({
    ...(typeof search.tab === 'string' ? { tab: search.tab } : {}), ...(typeof search.report === 'string' ? { report: search.report } : {}),
  }),
  loader: ({ params }) => getProjectPage({ data: { id: params.projectId } }),
  component: ProjectPage,
});

type Tab = 'overview' | 'report' | 'journal' | 'work' | 'changes' | 'labour' | 'field' | 'finance' | 'expenses' | 'documents' | 'planning' | 'portal' | 'messages';
type Data = Awaited<ReturnType<typeof getProjectPage>>;

function ProjectPage() {
  const { t, locale } = useI18n();
  const data = Route.useLoaderData();
  const { project } = data;
  const search = Route.useSearch();
  const [tab, setTab] = useState<Tab>(() => (search.tab === 'report' ? 'report' : 'overview'));
  const tabs: Tab[] = ['overview', 'report', 'journal', 'work', 'changes', ...(sees(data.role, 'crew') ? (['labour'] as Tab[]) : []), 'field', ...(sees(data.role, 'finance') ? (['finance'] as Tab[]) : []), 'expenses', 'documents', 'planning', 'portal', 'messages'];
  const cover = data.reports.flatMap((report) => report.photos)[0];
  const client = data.clients.find((candidate) => candidate.id === project.clientId) ?? null;
  const money = (minor: number) => formatMoney(locale, minor, project.currencyCode);
  const statusShape = project.status === 'done' ? 'done' : project.status === 'suspended' ? 'blocked' : project.status === 'active' ? 'progress' : 'todo';
  return (
    <div className="stack">
      <div className={`cover ${cover ? '' : 'plain'}`} style={cover ? { height: 210 } : undefined}>
        {cover ? <img src={`/api/files/photo/${cover.id}`} alt="" /> : null}
        <div className="c-over">
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="small" style={{ opacity: .85 }}>{project.code}{project.location ? ` · ${project.location}` : ''}</div>
              <h1 className="trunc">{project.name}</h1>
              <div className="row tight" style={{ marginTop: '.35rem' }}>
                <span className="badge" style={cover ? { background: 'rgba(255,255,255,.9)', color: '#2b2b2b' } : undefined}><StatusChip shape={statusShape} label={t(`status.${project.status}`)} /></span>
                {project.typeName ? <span className="badge" style={cover ? { background: 'rgba(255,255,255,.9)', color: '#2b2b2b' } : undefined}>{project.typeName}</span> : null}
                <Badge tone={project.health}>{t('sitex.money', { state: t(`status.${project.health}`).toLowerCase() })}</Badge>
                {project.clientName ? <span className="small" style={{ opacity: .9 }}>{project.clientName}</span> : null}
              </div>
              {project.startDate && project.endDate ? (
                <div className="small" style={{ opacity: .9, marginTop: '.3rem' }}>
                  <DateText value={project.startDate} /> → <DateText value={project.endDate} />
                  {project.status !== 'done' ? <> · <EndHint row={project} /></> : null}
                  {project.managerName ? ` · ${t('cards.lead')} ${project.managerName}` : ''}
                </div>
              ) : null}
            </div>
            <div style={{ minWidth: 200 }} className="hide-m">
              <div className="small" style={{ opacity: .85 }}>{t('projects.progress')}</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800 }}>{project.progressPct} %</div>
            </div>
          </div>
        </div>
      </div>
      <div className="grid kpi5">
        <KpiTile label={t('projects.budget')} value={money(project.budgetMinor)} sub={project.managerName ?? undefined} />
        {sees(data.role, 'finance') ? (
          <>
            <KpiTile label={t('dashboard.collected')} value={money(project.finance.collectedMinor)} sub={`${project.collectedPct} % · ${t('dashboard.invoiced')} ${project.finance.invoicedPct} %`} />
            <KpiTile label={t('expenses.spent')} value={money(project.finance.spentMinor)} sub={`${project.budgetMinor ? Math.round((project.finance.spentMinor / project.budgetMinor) * 100) : 0} % ${t('projects.budget').toLowerCase()}`} />
            <KpiTile label={t('dashboard.overdue')} value={money(project.finance.overdueMinor)} tone={project.finance.overdueMinor > 0 ? 'bad' : undefined} />
          </>
        ) : null}
        <KpiTile label={t('projects.compliance')} value={project.compliancePct === null ? '—' : `${project.compliancePct} %`} tone={(project.compliancePct ?? 100) < 75 ? 'bad' : undefined} />
      </div>
      <div className="site-shell">
      <SiteNav tabs={tabs} tab={tab} setTab={setTab} data={data} />
      <div className="site-main" key={tab}>
      {tab === 'overview' ? <><SiteHead data={data} setTab={setTab} /><Blockers data={data} /><Overview data={data} setTab={setTab} /></> : null}
      {tab === 'work' ? (
        <div className="grid-main">
          <TaskBoard tasks={data.tasks} members={data.members} projectId={project.id} role={data.role} userId={data.userId} milestones={data.milestones.map((milestone) => ({ id: milestone.id, name: milestone.name }))} phases={project.phases.map((phase) => ({ id: phase.id, name: phase.name }))} />
          <div className="stack">
            <MaterialRequests projectId={project.id} canHandle={can(data.role, 'field.review')} />
            <NotesThread projectId={project.id} notes={data.notes} />
          </div>
        </div>
      ) : null}
      {tab === 'report' ? <ClientReportTab projectId={project.id} initialId={search.report} /> : null}
      {tab === 'journal' ? <JournalTab projectId={project.id} /> : null}
      {tab === 'changes' ? <ChangesTab data={data} /> : null}
      {tab === 'labour' ? <LabourTab data={data} /> : null}
      {tab === 'field' ? <FieldTab data={data} /> : null}
      {tab === 'finance' ? <FinanceTab data={data} /> : null}
      {tab === 'expenses' ? <ExpensesTab data={data} /> : null}
      {tab === 'documents' ? <DocumentsTab data={data} /> : null}
      {tab === 'planning' ? <PlanningTab data={data} /> : null}
      {tab === 'portal' ? (
        <ClientTab projectId={project.id} projectName={project.name} companyName={data.companyName} links={data.links} canManage={can(data.role, 'portal.manage')}
          client={client ? { name: client.name, email: client.email, phone: client.phone } : null} />
      ) : null}
      {tab === 'messages' ? <MessagesTab data={data} /> : null}
      </div>
      </div>
    </div>
  );
}

// Spec 089: the site's own menu, grouped by meaning, with what waits in each part; a switch shows
// the site as its client sees it.
const SITE_GROUPS: { id: string; key: MessageKey; tabs: Tab[] }[] = [
  { id: 'site', key: 'siteNav.site', tabs: ['overview', 'planning', 'work', 'documents'] },
  { id: 'field', key: 'siteNav.field', tabs: ['field', 'journal', 'labour'] },
  { id: 'money', key: 'siteNav.money', tabs: ['finance', 'expenses', 'changes'] },
  { id: 'client', key: 'siteNav.client', tabs: ['portal', 'report', 'messages'] },
];
const tabLabel = (t: (key: MessageKey) => string, value: Tab) => (value === 'portal' ? t('clientInvite.tab') : value === 'labour' ? t('crew.tab') : value === 'changes' ? t('changes.tab') : value === 'journal' ? t('journal.tab') : value === 'report' ? t('clientReport.tab') : t(`projects.tabs.${value}` as MessageKey));

function SiteNav({ tabs, tab, setTab, data }: { tabs: Tab[]; tab: Tab; setTab: (tab: Tab) => void; data: Data }) {
  const { t } = useI18n();
  const toReview = data.reports.filter((report) => report.status === 'submitted').length;
  const overdue = data.invoices.filter((invoice) => invoice.status === 'issued' && invoice.overdueDays > 0 && invoice.balanceMinor > 0).length;
  const docs = data.alerts.filter((alert) => alert.kind.startsWith('document_')).length;
  const count: Partial<Record<Tab, number>> = { field: toReview, finance: overdue, documents: docs };
  const clientView = tab === 'portal';
  return (
    <nav className="site-nav" aria-label={data.project.name}>
      <div className="seg site-view" role="radiogroup" aria-label={t('siteNav.view')}>
        <button type="button" role="radio" aria-checked={!clientView} className={clientView ? '' : 'on'} onClick={() => setTab('overview')}>{t('siteNav.office')}</button>
        <button type="button" role="radio" aria-checked={clientView} className={clientView ? 'on' : ''} onClick={() => setTab('portal')}>{t('siteNav.clientView')}</button>
      </div>
      {SITE_GROUPS.map((group) => {
        const items = group.tabs.filter((value) => tabs.includes(value));
        if (!items.length) return null;
        return (
          <div key={group.id} className="site-group">
            <span className="site-group-h">{t(group.key)}</span>
            {items.map((value) => (
              <button key={value} type="button" className={`site-link ${tab === value ? 'active' : ''}`} aria-current={tab === value ? 'page' : undefined} onClick={() => setTab(value)}>
                <span className="grow trunc">{tabLabel(t, value)}</span>
                {count[value] ? <span className="n-badge">{count[value]}</span> : null}
              </button>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

/**
 * The answer to « is this site on track? » in one sentence: its state by the shared rule (decision
 * 0007, same as Today and the sites list), done against the time elapsed, what waits for validation
 * and the next milestone.
 */
function SiteHead({ data, setTab }: { data: Data; setTab: (tab: Tab) => void }) {
  const { t, locale } = useI18n();
  const { project } = data;
  const planned = project.status === 'pending' ? null : plannedPct(project);
  const group = siteGroup(project, planned, data.alerts[0]);
  const delta = planned === null ? null : project.progressPct - planned;
  const toReview = data.reports.filter((report) => report.status === 'submitted').length;
  const next = data.milestones.find((milestone) => milestone.status === 'late') ?? data.milestones.find((milestone) => milestone.status !== 'done');
  const date = (value: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' }).format(new Date(`${value}T12:00:00`));
  return (
    <p className="mn-phrase site-head">
      <b className={group === 'block' ? 'is-hot' : undefined}>{t(`sitex.${group}` as MessageKey)}</b>{' '}
      {group === 'done' ? null : planned === null ? t('sitex.notStarted') : (
        <>{t('sitex.progress', { done: project.progressPct, planned })}{delta !== null && delta < -3 ? t('sitex.behind', { n: -delta }) : t('sitex.onPlan')}</>
      )}{' '}
      {toReview ? <><button type="button" className="link-btn" onClick={() => setTab('field')}>{t(toReview === 1 ? 'sitex.toReviewOne' : 'sitex.toReview', { n: toReview })}</button>. </> : null}
      {next && group !== 'done' ? (next.status === 'late' ? t('sitex.nextLate', { name: next.name, n: next.delayDays }) : t('sitex.next', { name: next.name, date: date(next.plannedOn) })) : null}
    </p>
  );
}

/** What blocks this site, and what else is open: the site's alerts, most pressing first. */
function Blockers({ data }: { data: Data }) {
  const { t, locale } = useI18n();
  if (!data.alerts.length) return null;
  const [first, ...others] = data.alerts;
  const text = (alert: (typeof data.alerts)[number]) => t(`waiting.${alert.kind}` as MessageKey, alertParams(alert, t as never, locale));
  return (
    <div className="blockers">
      <article className={`blocker ${first!.severity}`}>
        <span className={`badge ${first!.severity}`}>{t(`alerts.severity.${first!.severity}` as MessageKey)}</span>
        <h2>{text(first!)}</h2>
        <a className="btn small" href={alertTarget(first!)}>{t('app.open')}</a>
      </article>
      {others.length ? (
        <aside className="also-open">
          <b>{t('siteNav.alsoOpen', { n: others.length })}</b>
          {others.slice(0, 4).map((alert, index) => (
            <a key={`${alert.kind}-${index}`} href={alertTarget(alert)} className="also-row" title={text(alert)}><span className={`dot ${alert.severity}`} /><span className="also-text">{text(alert)}</span></a>
          ))}
        </aside>
      ) : null}
    </div>
  );
}

function Overview({ data, setTab }: { data: Data; setTab: (tab: Tab) => void }) {
  const { t, locale } = useI18n();
  const { project } = data;
  const [editingPhase, setEditingPhase] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const canWrite = can(data.role, 'projects.write');
  const { run, error, busy, setError } = useAction();
  const money = (minor: number) => formatMoney(locale, minor, project.currencyCode);
  const journal = data.reports.slice(0, 6);
  // Spec 047: every photo of the site in one viewer, newest report first.
  const view = usePhotoViewer();
  const when = (value: string) => new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  const viewerPhotos = data.reports.flatMap((report) => report.photos.map((photo) => ({
    id: photo.id, url: `/api/files/photo/${photo.id}`, title: [project.code, report.phaseName].filter(Boolean).join(' · '),
    detail: `${report.authorName} · ${when(photo.takenAt)}`, latitude: report.latitude, longitude: report.longitude,
  })));
  const openPhoto = (id: string) => (event: { preventDefault: () => void }) => { event.preventDefault(); view(viewerPhotos, Math.max(0, viewerPhotos.findIndex((item) => item.id === id))); };
  const upcoming = data.milestones.filter((milestone) => milestone.status !== 'done').slice(0, 5);
  const openIncidents = data.incidents.filter((incident) => incident.status !== 'resolved');
  const photos = data.reports.flatMap((report) => report.photos);
  const toReview = data.reports.filter((report) => report.status === 'submitted').length;
  return (
    <div className="stack">
      <div className="grid-3">
        <Panel title={t('projects.progress')}>
          <div className="row nowrap" style={{ gap: '1rem' }}>
            <Donut size={130} thickness={14} label={`${project.progressPct} %`} segments={[{ value: project.progressPct, color: 'var(--data-1)' }, { value: 100 - project.progressPct, color: 'transparent' }]}
              center={<b>{project.progressPct} %</b>} />
            <div className="stack grow" style={{ gap: '.45rem' }}>
              {project.phases.map((phase) => (
                <div key={phase.id} className="stack" style={{ gap: 2 }}>
                  <span className="xsmall muted">{phase.name}</span><Progress value={phase.progressPct} />
                </div>
              ))}
            </div>
          </div>
        </Panel>
        {sees(data.role, 'finance') ? (
          <Panel title={t('projects.budget')}>
            <HBars format={money} items={[
              { label: t('projects.budget'), value: project.budgetMinor, color: 'var(--ink-faint)' },
              { label: t('expenses.spent'), value: project.finance.spentMinor, color: 'var(--warn)' },
              { label: t('dashboard.invoiced'), value: project.finance.invoicedNetMinor, color: 'var(--info)' },
              { label: t('dashboard.collected'), value: project.finance.collectedMinor, color: 'var(--ok)' },
            ]} />
          </Panel>
        ) : null}
        <div className="stack">
        <Panel title={t('projects.compliance')} sub={project.compliancePct === null ? '' : `${project.compliancePct} %`}>
          <div className="stack" style={{ gap: '.45rem' }}>
            {data.documents.filter((document) => document.required).map((document) => (
              <div key={document.id} className="row nowrap small"><span className="grow trunc">{document.title}</span>
                <StatusChip shape={document.status === 'valid' ? 'done' : document.status === 'pending' ? 'progress' : document.status === 'missing' ? 'todo' : 'late'} label={t(`documents.statuses.${document.status}`)} /></div>
            ))}
          </div>
        </Panel>
        <Panel title={t('families.contractPanel')}>
          {data.documents.some((document) => document.family === 'contract') ? (
            <div className="stack" style={{ gap: '.45rem' }}>
              {data.documents.filter((document) => document.family === 'contract').map((document) => (
                <div key={document.id} className="row nowrap small"><FileText size={15} />
                  {document.hasFile ? <a className="grow trunc" href={`/api/files/document/${document.id}`} target="_blank" rel="noreferrer">{document.title}</a> : <span className="grow trunc">{document.title}</span>}
                  {document.issuedOn ? <span className="faint"><DateText value={document.issuedOn} /></span> : null}</div>
              ))}
            </div>
          ) : <p className="muted small" style={{ margin: 0 }}>{t('families.contractNone')}</p>}
        </Panel>
        </div>
      </div>
      {journal.length ? (
        <Panel title={t('field.reports')} sub={toReview ? t('sitex.reportsWaiting', { n: toReview }) : undefined}
          actions={data.reports.length > journal.length ? <button type="button" className="btn ghost small" onClick={() => setTab('field')}>{t('sitex.allReports', { n: data.reports.length })}</button> : undefined}>
          <div className="timeline-v">
            {journal.map((report) => (
              <div key={report.id} className="tv-item" style={{ ['--c' as string]: report.status === 'validated' ? 'var(--ok)' : report.status === 'rejected' ? 'var(--bad)' : 'var(--brand)' }}>
                <div className="row tight small"><b>{report.authorName}</b><span className="faint"><DateText value={report.takenAt} time /></span>
                  <span className={`badge ${report.status === 'validated' ? 'ok' : report.status === 'rejected' ? 'bad' : 'warn'}`}>{t(`field.${report.status === 'validated' ? 'validated' : report.status === 'rejected' ? 'rejected' : 'submitted'}`)}</span>
                  {report.phaseName && report.progressPct !== null ? <span className="badge brand">{report.phaseName} {report.progressPct} %</span> : null}</div>
                {report.note ? <p style={{ margin: '.25rem 0' }}>{report.note}</p> : null}
                {report.photos.length ? (
                  <div className="row tight">{report.photos.slice(0, 4).map((photo) => (
                    <a key={photo.id} href={`/api/files/photo/${photo.id}`} onClick={openPhoto(photo.id)}><img src={`/api/files/photo/${photo.id}`} alt="" style={{ width: 84, height: 64, objectFit: 'cover', borderRadius: 6 }} loading="lazy" /></a>
                  ))}</div>
                ) : null}
              </div>
            ))}
          </div>
        </Panel>
      ) : null}
      <div className="grid-3">
        <Panel title={t('site.nextSteps')} sub={t('site.nextStepsSub')}>
          {upcoming.length ? (
            <div className="stack" style={{ gap: '.5rem' }}>
              {upcoming.map((milestone) => (
                <div key={milestone.id} className="row nowrap small">
                  <span className={`gx-ms-mini ${milestone.status === 'late' ? 'late' : 'pending'}`} aria-hidden />
                  <span className="grow trunc">{milestone.name}</span>
                  {milestone.status === 'late' ? <span className="badge bad">+{milestone.delayDays} j</span> : <span className="faint xsmall"><DateText value={milestone.plannedOn} /></span>}
                </div>
              ))}
            </div>
          ) : <p className="muted small" style={{ margin: 0 }}>{t('site.noNextSteps')}</p>}
        </Panel>
        <Panel title={t('field.incidents')} sub={t('site.openIncidents', { n: openIncidents.length })}>
          {openIncidents.length ? (
            <div className="stack" style={{ gap: '.5rem' }}>
              {openIncidents.slice(0, 4).map((incident) => (
                <div key={incident.id} className="stack" style={{ gap: 2 }}>
                  <span className="row tight small"><span className={`badge ${incident.priority === 'critical' ? 'bad' : incident.priority === 'important' ? 'warn' : ''}`}>{t(`field.priorities.${incident.priority}` as MessageKey)}</span>
                    <span className="faint xsmall"><DateText value={incident.createdAt} /></span></span>
                  <span className="small trunc">{incident.description}</span>
                </div>
              ))}
            </div>
          ) : <p className="muted small" style={{ margin: 0 }}>{t('site.noIncidents')}</p>}
          {openIncidents.length > 4 ? <button type="button" className="btn ghost small" style={{ marginTop: '.5rem' }} onClick={() => setTab('field')}>{t('sitex.allIncidents', { n: openIncidents.length })}</button> : null}
        </Panel>
        <Panel title={t('site.photos')} sub={t('site.photosSub', { n: photos.length })}>
          {photos.length ? (
            <div className="site-gallery">
              {photos.slice(0, 6).map((photo) => (
                <a key={photo.id} href={`/api/files/photo/${photo.id}`} onClick={openPhoto(photo.id)}><img src={`/api/files/photo/${photo.id}`} alt="" loading="lazy" /></a>
              ))}
            </div>
          ) : <p className="muted small" style={{ margin: 0 }}>{t('site.noPhotos')}</p>}
        </Panel>
      </div>
      <Panel title={t('projects.phases')} sub={t('site.phasesSub', { done: project.phases.filter((phase) => phase.progressPct >= 100).length, n: project.phases.length })} flush
        actions={canWrite ? <button type="button" className="btn secondary small" onClick={() => setEditOpen(true)}><Pencil size={14} />{t('site.editSite')}</button> : undefined}>
        {project.phases.map((phase, index) => {
          const editing = editingPhase === phase.id;
          const state = phase.progressPct >= 100 ? 'done' : phase.progressPct > 0 ? 'running' : 'next';
          return (
            <div key={phase.id} className={`phase-row ${editing ? 'editing' : ''}`}>
              <span className="phase-n">{String(index + 1).padStart(2, '0')}</span>
              <span className="phase-main">
                <b>{phase.name}</b>
                <span className="cell-bar"><i className={state === 'done' ? 'done' : ''} style={{ width: `${phase.progressPct}%` }} /></span>
              </span>
              <span className="phase-state">
                <span className={`badge ${state === 'done' ? 'ok' : state === 'running' ? 'info' : ''}`}>{t(`site.phaseState.${state}` as MessageKey)}</span>
                <span className="cell-sub num">{phase.progressPct} %</span>
              </span>
              <span className="phase-budget">{phase.budgetMinor ? <MoneyCell minor={phase.budgetMinor} currency={project.currencyCode} strong /> : <span className="faint">—</span>}</span>
              {canWrite ? (
                <button type="button" className="icon-btn" aria-label={t('site.editPhase', { name: phase.name })} aria-expanded={editing} onClick={() => setEditingPhase(editing ? null : phase.id)}><Pencil size={15} /></button>
              ) : <span />}
              {editing ? (
                <div className="phase-edit">
                  <label className="field">{t('projects.phaseBudget')}
                    <input defaultValue={phase.budgetMinor ? String(phase.budgetMinor / 10 ** (new Intl.NumberFormat('en', { style: 'currency', currency: project.currencyCode }).resolvedOptions().maximumFractionDigits ?? 0)) : ''} inputMode="decimal"
                      onBlur={(event) => {
                        const value = event.target.value ? parseMoney(event.target.value, project.currencyCode) : 0;
                        if (value === null) return setError(t('errors.invalid_amount'));
                        if (value !== phase.budgetMinor) void run(() => updatePhase({ data: { id: phase.id, patch: { budgetMinor: value } } }));
                      }} />
                  </label>
                  <label className="field">{t('projects.progress')}
                    <span className="row nowrap">
                      <input type="range" min={0} max={100} step={5} defaultValue={phase.progressPct} aria-label={phase.name}
                        onChange={(event) => { const label = event.currentTarget.nextElementSibling; if (label) label.textContent = `${event.currentTarget.value} %`; }}
                        onMouseUp={(event) => void run(() => updatePhase({ data: { id: phase.id, patch: { progressPct: Number(event.currentTarget.value) } } }))}
                        onTouchEnd={(event) => void run(() => updatePhase({ data: { id: phase.id, patch: { progressPct: Number(event.currentTarget.value) } } }))}
                        onKeyUp={(event) => void run(() => updatePhase({ data: { id: phase.id, patch: { progressPct: Number(event.currentTarget.value) } } }))} />
                      <span className="small nowrap">{phase.progressPct} %</span>
                    </span>
                  </label>
                  <button type="button" className="btn ghost small danger-text" onClick={() => run(() => removePhase({ data: { id: phase.id } }))}>{t('app.remove')}</button>
                </div>
              ) : null}
            </div>
          );
        })}
        {canWrite ? (
          <form className="row phase-add" onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const v = formData(form);
            const done = await run(() => addPhase({ data: { projectId: project.id, name: v.name ?? '' } }));
            if (done !== undefined) form.reset();
          }}>
            <input name="name" placeholder={t('projects.phaseName')} required style={{ maxWidth: 260 }} />
            <button className="btn secondary small" disabled={busy}><Plus size={14} />{t('projects.addPhase')}</button>
          </form>
        ) : null}
        <div style={{ padding: '0 1rem' }}><ErrorText error={error} /></div>
      </Panel>
      {canWrite ? <Drawer open={editOpen} onClose={() => setEditOpen(false)} title={t('site.editSite')} wide><ProjectEdit data={data} /></Drawer> : null}
    </div>
  );
}

function ProjectEdit({ data }: { data: Data }) {
  const { t } = useI18n();
  const { project } = data;
  const { run, error, busy, setError } = useAction();
  const decimals = new Intl.NumberFormat('en', { style: 'currency', currency: project.currencyCode }).resolvedOptions().maximumFractionDigits ?? 0;
  return (
    <section className="card">
      <h2>{t('app.edit')}</h2>
      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          const v = formData(event.currentTarget);
          const budgetMinor = v.budget ? parseMoney(v.budget, project.currencyCode) : 0;
          if (budgetMinor === null) return setError(t('errors.invalid_amount'));
          await run(() =>
            updateProject({
              data: {
                id: project.id,
                patch: {
                  name: v.name, code: v.code, status: v.status, typeId: v.typeId || null, clientId: v.clientId || null, managerId: v.managerId || null,
                  location: v.location || null, ...placeFrom(v), startDate: v.startDate || null, endDate: v.endDate || null, budgetMinor, description: v.description || null,
                },
              },
            }),
          );
        }}
      >
        <div className="form-grid">
          <Field label={t('projects.name')}>
            <input name="name" defaultValue={project.name} required />
          </Field>
          <Field label={t('projects.code')}>
            <input name="code" defaultValue={project.code} required />
          </Field>
          <Field label={t('app.status')}>
            <select name="status" defaultValue={project.status}>
              {(['pending', 'active', 'suspended', 'done'] as const).map((status) => (
                <option key={status} value={status}>
                  {t(`status.${status}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('projects.type')}>
            <select name="typeId" defaultValue={project.typeId ?? ''}>
              <option value="">{t('app.none')}</option>
              {data.configuration.projectTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('projects.client')}>
            <select name="clientId" defaultValue={project.clientId ?? ''}>
              <option value="">{t('app.none')}</option>
              {data.clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('projects.manager')}>
            <select name="managerId" defaultValue={project.managerId ?? ''}>
              <option value="">{t('app.none')}</option>
              {data.members.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`${t('projects.budget')} (${project.currencyCode})`}>
            <input name="budget" defaultValue={project.budgetMinor ? String(project.budgetMinor / 10 ** decimals) : ''} inputMode="decimal" />
          </Field>
          <Field label={t('projects.location')}>
            <input name="location" defaultValue={project.location ?? ''} />
          </Field>
          <div className="span-all"><SitePlace initial={project.latitude !== null && project.longitude !== null ? { latitude: project.latitude, longitude: project.longitude } : null} /></div>
          <Field label={t('projects.start')}>
            <input name="startDate" type="date" defaultValue={project.startDate ?? ''} />
          </Field>
          <Field label={t('projects.end')}>
            <input name="endDate" type="date" defaultValue={project.endDate ?? ''} />
          </Field>
        </div>
        <Field label={t('projects.description')}>
          <textarea name="description" defaultValue={project.description ?? ''} />
        </Field>
        <ErrorText error={error} />
        <div className="pair">
          <button
            type="button"
            className="btn danger"
            onClick={async () => {
              if (!window.confirm(t('projects.archive'))) return;
              const done = await run(() => archiveProject({ data: { id: project.id } }), { reload: false });
              if (done !== undefined) window.location.href = '/app/projects';
            }}
          >
            {t('projects.archive')}
          </button>
          <button className="btn" disabled={busy}>
            {t('app.save')}
          </button>
        </div>
      </form>
    </section>
  );
}

function FieldTab({ data }: { data: Data }) {
  const { t } = useI18n();
  const { run, error } = useAction();
  const canReview = can(data.role, 'field.review');
  return (
    <div className="grid-2">
      <section className="stack">
        <h2>{t('field.reports')}</h2>
        {data.reports.length ? data.reports.map((report) => <ReportCard key={report.id} report={report} canReview={canReview} />) : <Empty text={t('field.noReports')} />}
      </section>
      <section className="card">
        <h2>{t('field.incidents')}</h2>
        {data.incidents.length ? (
          data.incidents.map((incident) => (
            <div key={incident.id} className="alert-row">
              <Badge tone={incident.status === 'open' ? incident.priority : 'ok'}>{t(`field.priorities.${incident.priority as 'info'}`)}</Badge>
              <div className="grow">
                <strong>{t(`field.kinds.${incident.kind as 'other'}`)}</strong> — {incident.description}
                <div className="muted small">
                  <DateText value={incident.createdAt} time /> · {incident.authorName}
                </div>
              </div>
              {incident.status === 'open' && canReview ? (
                <button type="button" className="btn secondary small" onClick={() => run(() => resolveIncident({ data: { id: incident.id } }))}>
                  {t('field.resolve')}
                </button>
              ) : null}
            </div>
          ))
        ) : (
          <Empty />
        )}
        <ErrorText error={error} />
      </section>
    </div>
  );
}

function FinanceTab({ data }: { data: Data }) {
  const { t } = useI18n();
  const { project } = data;
  const canWrite = can(data.role, 'finance.write');
  return (
    <div className="stack">
      {canWrite ? (
        <div className="row">
          <InvoiceDialog projectId={project.id} />
          <PaymentDialog projectId={project.id} currency={project.currencyCode} invoices={data.invoices} />
        </div>
      ) : null}
      <InvoiceTable invoices={data.invoices} canWrite={canWrite} />
      <section className="card">
        <h2>{t('finance.payments')}</h2>
        {data.payments.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('app.date')}</th>
                  <th>{t('finance.invoice')}</th>
                  <th>{t('finance.method')}</th>
                  <th>{t('finance.reference')}</th>
                  <th className="right">{t('app.amount')}</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <DateText value={payment.receivedOn} />
                    </td>
                    <td>{payment.invoiceNumber ?? '—'}</td>
                    <td>{t(`finance.methods.${payment.method as 'other'}`)}</td>
                    <td>{payment.reference ?? '—'}</td>
                    <td className="right">
                      <Money minor={payment.amountMinor} currency={payment.currencyCode} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty />
        )}
      </section>
    </div>
  );
}

function ExpensesTab({ data }: { data: Data }) {
  const { t } = useI18n();
  const { project } = data;
  return (
    <div className="stack">
      {can(data.role, 'expenses.write') ? (
        <div className="row">
          <ExpenseDialog projectId={project.id} currency={project.currencyCode} />
        </div>
      ) : null}
      <section className="card table-wrap">
        {data.expenses.length ? (
          <table>
            <thead>
              <tr>
                <th>{t('app.date')}</th>
                <th>{t('expenses.category')}</th>
                <th>{t('expenses.label')}</th>
                <th>{t('expenses.supplier')}</th>
                <th className="right">{t('app.amount')}</th>
              </tr>
            </thead>
            <tbody>
              {data.expenses.map((expense) => (
                <tr key={expense.id}>
                  <td>
                    <DateText value={expense.spentOn} />
                  </td>
                  <td>{t(`expenses.categories.${expense.category as 'other'}`)}</td>
                  <td>{expense.label}</td>
                  <td>{expense.supplier ?? '—'}</td>
                  <td className="right">
                    <Money minor={expense.amountMinor} currency={expense.currencyCode} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty text={t('expenses.noExpenses')} />
        )}
      </section>
    </div>
  );
}

function DocumentsTab({ data }: { data: Data }) {
  const canWrite = can(data.role, 'documents.write');
  return (
    <div className="stack">
      {canWrite ? (
        <div className="row">
          <DocumentDialog projectId={data.project.id} docTypes={data.configuration.docTypes} />
        </div>
      ) : null}
      <section className="card">
        <DocumentRows documents={data.documents} canWrite={canWrite} />
      </section>
    </div>
  );
}

function PlanningTab({ data }: { data: Data }) {
  const canWrite = can(data.role, 'planning.write');
  return (
    <div className="stack">
      {canWrite ? (
        <div className="row">
          <MilestoneDialog projectId={data.project.id} />
        </div>
      ) : null}
      <section className="card">
        <MilestoneRows milestones={data.milestones} canWrite={canWrite} />
      </section>
    </div>
  );
}

function PortalTab({ data }: { data: Data }) {
  const { t, locale } = useI18n();
  const { run, error, busy } = useAction();
  const [created, setCreated] = useState<string | null>(null);
  const canManage = can(data.role, 'portal.manage');
  return (
    <section className="card stack">
      <h2>{t('portalAdmin.title')}</h2>
      <p className="muted">{t('portalAdmin.help')}</p>
      {canManage ? (
        <form
          className="row"
          onSubmit={async (event) => {
            event.preventDefault();
            const v = formData(event.currentTarget);
            const link = await run(() => createPortalLink({ data: { projectId: data.project.id, label: v.label || undefined } }));
            if (link) setCreated(link.url);
          }}
        >
          <input name="label" placeholder={t('portalAdmin.label')} style={{ maxWidth: 320 }} />
          <button className="btn" disabled={busy}>
            {t('portalAdmin.create')}
          </button>
        </form>
      ) : null}
      {created ? (
        <div className="notice ok stack">
          <span>{t('portalAdmin.linkCreated')}</span>
          <div className="secret">{created}</div>
          <div className="row">
            <button type="button" className="btn secondary small" onClick={() => void navigator.clipboard.writeText(created)}>
              {t('app.copy')}
            </button>
            <a className="btn secondary small" href={created} target="_blank" rel="noreferrer">
              {t('app.open')}
            </a>
          </div>
        </div>
      ) : null}
      <ErrorText error={error} />
      {data.links.map((link) => (
        <div key={link.id} className="alert-row">
          <span className="grow">
            {link.label ?? '—'}{' '}
            <span className="muted small">
              {link.lastSeenAt ? t('portalAdmin.lastSeen', { date: new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(link.lastSeenAt)) }) : t('portalAdmin.never')}
            </span>
          </span>
          {link.revokedAt ? (
            <Badge tone="bad">{t('portalAdmin.revoked')}</Badge>
          ) : canManage ? (
            <button type="button" className="btn danger small" onClick={() => run(() => revokePortalLink({ data: { id: link.id } }))}>
              {t('portalAdmin.revoke')}
            </button>
          ) : null}
        </div>
      ))}
    </section>
  );
}

function MessagesTab({ data }: { data: Data }) {
  const { t } = useI18n();
  const { run, error, busy } = useAction();
  return (
    <section className="card stack">
      <h2>{t('messages.title')}</h2>
      {data.messages.length ? (
        data.messages.map((message) => (
          <div key={message.id} className={`message ${message.authorKind === 'team' ? 'mine' : ''}`}>
            <div className="small muted">
              {message.authorName} · {message.authorKind === 'team' ? t('messages.team') : t('messages.clientSide')} · <DateText value={message.createdAt} time />
            </div>
            <div style={{ whiteSpace: 'pre-wrap' }}>{message.body}</div>
          </div>
        ))
      ) : (
        <Empty text={t('messages.none')} />
      )}
      {can(data.role, 'messages.write') ? (
        <form
          className="row"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const body = String(new FormData(form).get('body') ?? '');
            const done = await run(() => postMessage({ data: { projectId: data.project.id, body } }));
            if (done !== undefined) form.reset();
          }}
        >
          <input name="body" required placeholder={t('messages.placeholder')} className="grow" style={{ flex: 1 }} />
          <button className="btn" disabled={busy}>
            {t('messages.send')}
          </button>
        </form>
      ) : null}
      <ErrorText error={error} />
    </section>
  );
}

/** Spec 047: the site's labour from the ticked presences, and its subcontractors. */
function LabourTab({ data }: { data: Data }) {
  const { t, locale } = useI18n();
  const money = (minor: number, currency = data.project.currencyCode) => formatMoney(locale, minor, currency);
  const labour = data.labour;
  return (
    <div className="grid-main">
      <Panel title={t('crew.labourTitle')} sub={t('crew.labourSub')}>
        {labour ? (
          <div className="stack">
            <div className="grid kpis">
              <KpiTile label={t('crew.labourDays')} value={labour.days} />
              <KpiTile label={t('crew.labourPeople')} value={labour.workers} />
              {data.canRates && labour.costMinor !== null ? <KpiTile label={t('crew.labourCost')} value={money(labour.costMinor)} tone="brand" /> : null}
            </div>
            {data.canRates && labour.daysWithoutRate ? <p className="small bad-text" style={{ margin: 0 }}>{t('crew.labourMissing', { n: labour.daysWithoutRate })}</p> : null}
            <Link to="/app/crew" className="btn secondary small" style={{ alignSelf: 'flex-start' }}>{t('crew.title')}</Link>
          </div>
        ) : <p className="muted small" style={{ margin: 0 }}>{t('crew.labourNone')}</p>}
      </Panel>
      <Panel title={t('crew.tabs.subcontracts')} flush>
        {data.subcontracts.length ? (
          <div className="table-wrap"><table><tbody>{data.subcontracts.map((item) => (
            <tr key={item.id}>
              <td><b>{item.name}</b>{item.trade ? <div className="small muted">{item.trade}</div> : null}</td>
              <td style={{ width: '30%' }}><Progress value={item.progressPct} /></td>
              <td className="right small">{t('crew.paid')} {money(item.paidMinor, item.currencyCode)} / {money(item.agreedMinor, item.currencyCode)}</td>
            </tr>
          ))}</tbody></table></div>
        ) : <p className="muted small" style={{ margin: 0, padding: '1rem' }}>{t('crew.noSubcontracts')}</p>}
      </Panel>
    </div>
  );
}

/** Spec 048: extra work with its price, accepted by the client, then invoiced. */
function ChangesTab({ data }: { data: Data }) {
  const { t, locale } = useI18n();
  const { run, error, busy } = useAction();
  const [deciding, setDeciding] = useState<string | null>(null);
  const money = (minor: number) => formatMoney(locale, minor, data.project.currencyCode);
  const writer = data.role !== 'site_lead';
  const canInvoice = can(data.role, 'finance.write');
  const due = () => todayIso(30);
  const c = data.contract;
  const shape = { draft: 'todo', sent: 'review', accepted: 'done', refused: 'late' } as const;
  return (
    <div className="stack">
      <div className="grid kpis">
        <KpiTile label={t('changes.budget')} value={money(c.budgetMinor)} />
        <KpiTile label={t('changes.accepted')} value={money(c.acceptedMinor)} sub={c.daysAdded ? t('changes.daysAdded', { n: c.daysAdded }) : undefined} />
        <KpiTile label={t('changes.pending')} value={money(c.pendingMinor)} tone={c.pendingMinor ? 'bad' : undefined} />
        <KpiTile label={t('changes.total')} value={money(c.totalMinor)} tone="brand" />
      </div>
      <Panel title={t('changes.title')} sub={t('changes.sub')}>
        <div className="stack">
          {writer ? (
            <form className="task-add" style={{ padding: 0, border: 0 }} onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const v = formData(form);
              const amount = parseMoney(v.amount ?? '', data.project.currencyCode);
              if (!amount) return;
              const done = await run(() => createChangeOrder({ data: { projectId: data.project.id, title: v.title, description: v.description || null, amountMinor: amount, daysAdded: Number(v.days || 0) } }));
              if (done !== undefined) form.reset();
            }}>
              <input name="title" required maxLength={200} placeholder={t('changes.titleField')} aria-label={t('changes.titleField')} />
              <input name="description" maxLength={4000} placeholder={t('changes.description')} aria-label={t('changes.description')} />
              <input name="amount" required inputMode="decimal" placeholder={t('changes.amount', { currency: data.project.currencyCode })} aria-label={t('changes.amount', { currency: data.project.currencyCode })} />
              <input name="days" type="number" min={0} max={3650} placeholder={t('changes.days')} aria-label={t('changes.days')} />
              <button type="submit" className="btn small" disabled={busy}>{t('changes.add')}</button>
            </form>
          ) : null}
          <ErrorText error={error} />
          {data.changeOrders.length ? (
            <div className="table-wrap"><table>
              <thead><tr><th>{t('changes.number')}</th><th>{t('changes.titleField')}</th><th className="right">{t('changes.amountShort')}</th><th>{t('app.status')}</th><th /></tr></thead>
              <tbody>{data.changeOrders.map((order) => (
                <tr key={order.id}>
                  <td className="num">{order.number}</td>
                  <td><b>{order.title}</b>{order.description ? <div className="small muted">{order.description}</div> : null}{order.daysAdded ? <div className="small muted">{t('changes.daysAdded', { n: order.daysAdded })}</div> : null}</td>
                  <td className="right num">{money(order.amountMinor)}</td>
                  <td><StatusChip shape={shape[order.status]} label={t(`changes.statuses.${order.status}`)} />{order.decidedBy ? <div className="small muted">{order.decidedBy}</div> : null}</td>
                  <td className="right">
                    <div className="row tight" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      {writer && order.status === 'draft' ? <button type="button" className="btn secondary small" disabled={busy} onClick={() => void run(() => sendChangeOrder({ data: { id: order.id } }))}>{t('changes.send')}</button> : null}
                      {writer && (order.status === 'draft' || order.status === 'sent') ? (deciding === order.id ? (
                        <form className="row tight nowrap" onSubmit={async (event) => {
                          event.preventDefault();
                          const v = formData(event.currentTarget);
                          const done = await run(() => decideChangeOrder({ data: { id: order.id, accept: v.verdict === 'accept', decidedBy: v.name ?? '' } }));
                          if (done !== undefined) setDeciding(null);
                        }}>
                          <input name="name" required maxLength={120} placeholder={t('changes.decidedBy')} aria-label={t('changes.decidedBy')} style={{ width: 150 }} />
                          <select name="verdict" aria-label={t('app.status')} style={{ width: 'auto' }}><option value="accept">{t('changes.statuses.accepted')}</option><option value="refuse">{t('changes.statuses.refused')}</option></select>
                          <button type="submit" className="btn small" disabled={busy}>{t('app.save')}</button>
                        </form>
                      ) : <button type="button" className="btn ghost small" onClick={() => setDeciding(order.id)}>{t('changes.answer')}</button>) : null}
                      {canInvoice && order.status === 'accepted' && !order.invoiceId ? <button type="button" className="btn small" disabled={busy} onClick={() => void run(() => invoiceChangeOrder({ data: { id: order.id, dueOn: due() } }))}>{t('changes.invoice')}</button> : null}
                      {order.invoiceId ? <span className="badge ok">{t('changes.invoiced')}</span> : null}
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <p className="muted small" style={{ margin: 0 }}>{t('changes.none')}</p>}
        </div>
      </Panel>
    </div>
  );
}

/** Spec 048: one page per day of the site, from what is already recorded. */
function JournalTab({ projectId }: { projectId: string }) {
  const { t } = useI18n();
  const [day, setDay] = useState(() => todayIso());
  const [journal, setJournal] = useState<Awaited<ReturnType<typeof getSiteDay>> | null>(null);
  useEffect(() => { let live = true; setJournal(null); void getSiteDay({ data: { projectId, day } }).then((value) => { if (live) setJournal(value); }); return () => { live = false; }; }, [projectId, day]);
  const shift = (days: number) => { const date = new Date(`${day}T12:00:00`); date.setDate(date.getDate() + days); setDay(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`); };
  return (
    <Panel title={t('journal.title')} actions={(
      <div className="row tight">
        <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label={t('journal.prev')}><ChevronLeft size={16} /></button>
        <input type="date" value={day} onChange={(event) => setDay(event.target.value)} aria-label={t('journal.day')} style={{ width: 'auto' }} />
        <button type="button" className="icon-btn" onClick={() => shift(1)} aria-label={t('journal.next')}><ChevronRight size={16} /></button>
        <a className="btn secondary small" href={`/print/journal?project=${projectId}&day=${day}`} target="_blank" rel="noreferrer">{t('journal.print')}</a>
      </div>
    )}>
      {journal ? <DayJournal data={journal} /> : <p className="muted">…</p>}
    </Panel>
  );
}

/** Spec 049: what the client receives, previewed in the company's look, then sent or printed. */
