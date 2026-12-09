import { can } from '@struo/core/permissions';
import { createFileRoute, Link, useRouter } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { ClipboardCheck, FileSignature, HardHat, Inbox, PackageCheck, TriangleAlert } from 'lucide-react';
import { Avatar, Drawer, EmptyState, MenuItem, MenuSep, Modal, PageHeader, Panel, Seg, StatusChip, useRelative, useToast, type Shape } from '@/components/kit.tsx';
import { DateText } from '@/components/ui.tsx';
import { Board } from '@/components/views/Board.tsx';
import { getFieldDesk, reviewReport, updateIncident } from '@/features/office/server.ts';
import { useI18n } from '@/i18n/index.tsx';
import { ReportInbox, type Incident, type Report } from '@/components/ReportInbox.tsx';

export const Route = createFileRoute('/app/field')({
  validateSearch: (search: Record<string, unknown>): { report?: string; tab?: string } => ({
    ...(typeof search.report === 'string' ? { report: search.report } : {}),
    ...(typeof search.tab === 'string' ? { tab: search.tab } : {}),
  }),
  loader: () => getFieldDesk(),
  component: FieldDesk,
});

type Tab = 'inbox' | 'incidents' | 'checklists' | 'deliveries' | 'signatures';
const PRIORITY_COLOR: Record<string, string> = { critical: 'var(--bad)', important: 'var(--warn)', info: 'var(--info)' };
const ISTATUS_SHAPE: Record<string, Shape> = { open: 'todo', in_progress: 'progress', resolved: 'done' };

function FieldDesk() {
  const { t } = useI18n();
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const router = useRouter();
  const toast = useToast();
  const ago = useRelative();
  const canReview = can(data.role, 'field.review');
  const pending = data.reports.filter((report) => report.status === 'submitted');
  const [collapsedCols, setCollapsedCols] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>((search.tab as Tab | undefined) ?? 'inbox');
  const [showAll, setShowAll] = useState(Boolean(search.report));
  const list = showAll ? data.reports : pending;
  const issueCount = pending.filter((report) => data.incidents.some((incident) => incident.reportId === report.id && incident.status !== 'resolved')).length;
  const [asking, setAsking] = useState<Report | null>(null);
  const [note, setNote] = useState('');
  const [openIncident, setOpenIncident] = useState<Incident | null>(null);

  const review = async (report: Report, decision: 'validated' | 'rejected', reviewNote?: string) => {
    try {
      await reviewReport({ data: { id: report.id, decision, note: reviewNote } });
      toast({ text: t(decision === 'validated' ? 'desk.validated' : 'desk.rejected') });
      await router.invalidate();
    } catch {
      toast({ text: t('errors.generic'), kind: 'err' });
    }
  };

  const saveIncident = async (incident: Incident, patch: Record<string, unknown>, text = t('desk.saved')) => {
    try { await updateIncident({ data: { id: incident.id, patch } }); toast({ text }); await router.invalidate(); }
    catch { toast({ text: t('errors.generic'), kind: 'err' }); }
  };
  const openIncidents = data.incidents.filter((incident) => incident.status !== 'resolved');
  // The same count as « Décider de N imprévus » on Today: open, critical or important, no decision yet.
  const toDecide = data.incidents.filter((incident) => incident.status === 'open' && incident.priority !== 'info').length;
  const currentIncident = openIncident ? data.incidents.find((incident) => incident.id === openIncident.id) ?? null : null;

  const tabs = useMemo(() => [
    { value: 'inbox' as const, label: `${t('desk.inbox')} · ${pending.length}`, icon: Inbox },
    { value: 'incidents' as const, label: toDecide ? t('desk.incidentsToDecide', { n: toDecide }) : t('desk.incidents'), icon: TriangleAlert },
    { value: 'checklists' as const, label: t('desk.checklists'), icon: ClipboardCheck },
    { value: 'deliveries' as const, label: t('desk.deliveries'), icon: PackageCheck },
    { value: 'signatures' as const, label: t('desk.signatures'), icon: FileSignature },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [pending.length, openIncidents.length, toDecide]);

  return (
    <div className="stack loose">
      <PageHeader title={t('field.title')} text={pending.length
        ? t(issueCount ? 'inbox.head' : 'inbox.headPlain', {
          reports: pending.length === 1 ? t('inbox.reportOne') : t('inbox.reportMany', { n: pending.length }),
          sites: new Set(pending.map((report) => report.projectId)).size === 1 ? t('inbox.siteOne') : t('inbox.siteMany', { n: new Set(pending.map((report) => report.projectId)).size }),
          issues: issueCount === 1 ? t('inbox.issueOne') : t('inbox.issueMany', { n: issueCount }) })
        : t('inbox.headNone')}>
        <a href="/field" className="btn secondary"><HardHat size={16} />{t('shell.openField')}</a>
      </PageHeader>
      <Seg label={t('field.title')} value={tab} onChange={setTab} items={tabs} />

      {tab === 'inbox' ? (
        <ReportInbox reports={list} incidents={data.incidents} canReview={canReview} showAll={showAll} onToggleAll={() => setShowAll(!showAll)}
          initialId={search.report} onReview={(report) => review(report, 'validated')} onAsk={(report) => { setNote(''); setAsking(report); }}
          onOpenIncident={(incident) => setOpenIncident(incident)} />
      ) : null}

      {tab === 'incidents' ? (
        <Board
          rows={data.incidents}
          columns={(['open', 'in_progress', 'resolved'] as const).map((status) => ({ key: status, label: t(`desk.istatus.${status}`), icon: <StatusChip shape={ISTATUS_SHAPE[status]!} label="" /> }))}
          columnOf={(incident) => incident.status}
          rowId={(incident) => incident.id}
          collapsed={collapsedCols}
          onCollapsedChange={setCollapsedCols}
          canDrag={() => canReview}
          onOpen={(incident) => setOpenIncident(incident)}
          cardMenu={(incident, close) => (
            <>
              <MenuItem onSelect={() => { close(); setOpenIncident(incident); }}>{t('desk.openIncident')}</MenuItem>
              {canReview ? (['open', 'in_progress', 'resolved'] as const).filter((status) => status !== incident.status).map((status) => (
                <MenuItem key={status} onSelect={() => { close(); void saveIncident(incident, { status }); }}>{t('views.setStatus', { status: t(`desk.istatus.${status}`) })}</MenuItem>
              )) : null}
              <MenuSep />
              <MenuItem onSelect={() => { close(); window.location.href = `/app/projects/${incident.projectId}`; }}>{t('plan.openSite')}</MenuItem>
            </>
          )}
          onMove={(incident, to) => saveIncident(incident, { status: to })}
          renderCard={(incident) => (
            <>
              <div className="row nowrap" style={{ gap: '.4rem' }}>
                <span className="dot" style={{ ['--c' as string]: PRIORITY_COLOR[incident.priority] }} />
                <span className="xsmall" style={{ fontWeight: 600, color: PRIORITY_COLOR[incident.priority] }}>{t(`field.priorities.${incident.priority as 'info'}`)}</span>
                <span className="k-key">{incident.projectCode}</span><span className="sp" /><span className="faint xsmall">{ago(incident.createdAt)}</span>
              </div>
              <div className="k-title">{t(`field.kinds.${incident.kind as 'other'}`)}</div>
              <div className="small" style={{ color: 'var(--ink-2)' }}>{incident.description}</div>
              <div className="k-meta">
                {incident.assigneeName ? <span className="row tight"><Avatar name={incident.assigneeName} />{incident.assigneeName.split(' ')[0]}</span> : null}
                {incident.dueOn ? <span><DateText value={incident.dueOn} /></span> : null}
                {incident.impactDays ? <span className="badge warn">+{incident.impactDays} j</span> : null}
              </div>
            </>
          )}
        />
      ) : null}

      {tab === 'checklists' ? (
        <Panel title={t('desk.checklists')} flush>
          {data.checklists.length ? (
            <div className="table-wrap"><table>
              <thead><tr><th>{t('app.date')}</th><th>{t('app.project')}</th><th>{t('desk.checklists')}</th><th>{t('app.status')}</th><th>{t('desk.assignee')}</th></tr></thead>
              <tbody>{data.checklists.map((run) => (
                <tr key={run.id}>
                  <td><DateText value={run.doneAt} time /></td><td><b>{run.projectCode}</b></td><td>{run.name}</td>
                  <td>{run.completed ? <StatusChip shape="done" label={t('desk.completed')} /> : <StatusChip shape="late" label={t('desk.incomplete', { done: run.doneCount, total: run.totalCount })} />}</td>
                  <td>{run.authorName}</td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <EmptyState icon={ClipboardCheck} title={t('desk.noChecklists')} />}
        </Panel>
      ) : null}

      {tab === 'deliveries' ? (
        <Panel title={t('desk.deliveries')} flush>
          {data.deliveries.length ? (
            <div className="table-wrap"><table>
              <thead><tr><th>{t('app.date')}</th><th>{t('app.project')}</th><th>{t('expenses.supplier')}</th><th>{t('desk.deliveries')}</th><th className="right">Qté</th><th>{t('app.status')}</th><th /></tr></thead>
              <tbody>{data.deliveries.map((delivery) => (
                <tr key={delivery.id}>
                  <td><DateText value={delivery.deliveredOn} /></td><td><b>{delivery.projectCode}</b></td><td>{delivery.supplier ?? '—'}</td><td>{delivery.item}</td>
                  <td className="right num">{delivery.quantity ?? '—'} {delivery.unit ?? ''}</td>
                  <td><StatusChip shape={delivery.verdict === 'conform' ? 'done' : 'late'} label={t(delivery.verdict === 'conform' ? 'desk.conform' : 'desk.reserve')} /></td>
                  <td>{delivery.hasPhoto ? <a href={`/api/files/delivery/${delivery.id}`} target="_blank" rel="noreferrer">{t('app.open')}</a> : null}</td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <EmptyState icon={PackageCheck} title={t('desk.noDeliveries')} />}
        </Panel>
      ) : null}

      {tab === 'signatures' ? (
        data.signatures.length ? (
          <div className="grid-3">
            {data.signatures.map((signature) => (
              <div key={signature.id} className="card stack" style={{ gap: '.5rem' }}>
                <div className="row nowrap"><b className="trunc grow">{signature.title}</b><span className="k-key">{signature.projectCode}</span></div>
                <img src={`/api/files/signature/${signature.id}`} alt={t('desk.signedBy', { name: signature.signerName })} style={{ width: '100%', height: 110, objectFit: 'contain', background: '#fff', border: '1px solid var(--line)', borderRadius: 8 }} />
                <div className="small">{t('desk.signedBy', { name: signature.signerName })}{signature.signerRole ? ` · ${signature.signerRole}` : ''}</div>
                <div className="row tight">
                  <StatusChip shape={signature.verdict === 'conform' ? 'done' : 'late'} label={t(signature.verdict === 'conform' ? 'desk.conform' : 'desk.reserve')} />
                  <span className="faint xsmall">{t(signature.via === 'portal' ? 'desk.viaPortal' : signature.via === 'office' ? 'desk.viaOffice' : 'desk.viaField')} · {ago(signature.signedAt)}</span>
                </div>
                {signature.reserveNote ? <p className="small" style={{ margin: 0 }}>{signature.reserveNote}</p> : null}
              </div>
            ))}
          </div>
        ) : <Panel><EmptyState icon={FileSignature} title={t('desk.noSignatures')} /></Panel>
      ) : null}

      <Modal open={Boolean(asking)} onClose={() => setAsking(null)} title={t('inbox.sendBack')}
        footer={(<><button type="button" className="btn secondary" onClick={() => setAsking(null)}>{t('app.cancel')}</button>
          <button type="button" className="btn" disabled={!note.trim()} onClick={() => { const report = asking; setAsking(null); if (report) void review(report, 'rejected', note.trim()); }}>{t('inbox.sendBack')}</button></>)}>
        <p className="muted small" style={{ margin: 0 }}>{t('inbox.sendBackHint')}</p>
        <label className="field">{t('desk.precisionNote')}<textarea value={note} onChange={(event) => setNote(event.target.value)} data-autofocus maxLength={1000} /></label>
      </Modal>

      <Drawer open={Boolean(currentIncident)} onClose={() => setOpenIncident(null)}
        title={currentIncident ? `${t(`field.kinds.${currentIncident.kind as 'other'}`)} · ${currentIncident.projectCode}` : ''}
        footer={currentIncident && canReview ? (
          currentIncident.status === 'resolved'
            ? <button type="button" className="btn secondary" onClick={() => void saveIncident(currentIncident, { status: 'open' })}>{t('desk.reopen')}</button>
            : (
              <>
                {currentIncident.status === 'open' ? <button type="button" className="btn secondary" onClick={() => void saveIncident(currentIncident, { status: 'in_progress' })}>{t('desk.startHandling')}</button> : null}
                <button type="button" className="btn" onClick={() => void saveIncident(currentIncident, { status: 'resolved' })}>{t('desk.markResolved')}</button>
              </>
            )
        ) : undefined}>
        {currentIncident ? (
          <div className="stack loose">
            <div className="row">
              <StatusChip shape={ISTATUS_SHAPE[currentIncident.status]!} label={t(`desk.istatus.${currentIncident.status as 'open'}`)} />
              <span className="badge" style={{ color: PRIORITY_COLOR[currentIncident.priority] }}>{t(`field.priorities.${currentIncident.priority as 'info'}`)}</span>
            </div>
            <p style={{ margin: 0, fontSize: '1rem' }}>{currentIncident.description}</p>
            <span className="muted small">{t('desk.reportedBy', { name: currentIncident.authorName, when: ago(currentIncident.createdAt) })} · <Link to="/app/projects/$projectId" params={{ projectId: currentIncident.projectId }}>{currentIncident.projectName}</Link></span>
            {canReview ? (
              <>
                <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: '.4rem' }}>
                  <legend className="small" style={{ fontWeight: 600, marginBottom: '.4rem' }}>{t('desk.decision')}</legend>
                  {(['redo', 'control', 'accept', 'wait', 'other'] as const).map((decision) => (
                    <label key={decision} className="check"><input type="radio" name="decision" checked={currentIncident.decision === decision}
                      onChange={() => void saveIncident(currentIncident, { decision })} />{t(`desk.decisions.${decision}`)}</label>
                  ))}
                </fieldset>
                <div className="form-grid">
                  <label className="field">{t('desk.assignee')}
                    <select value={currentIncident.assigneeId ?? ''} onChange={(event) => void saveIncident(currentIncident, { assigneeId: event.target.value || null })}>
                      <option value="">—</option>
                      {data.members.map((member) => <option key={member.userId} value={member.userId}>{member.name}</option>)}
                    </select>
                  </label>
                  <label className="field">{t('desk.dueOn')}<input type="date" defaultValue={currentIncident.dueOn ?? ''} onChange={(event) => void saveIncident(currentIncident, { dueOn: event.target.value || null })} /></label>
                  <label className="field">{t('desk.impact')}<input type="number" min={0} max={365} defaultValue={currentIncident.impactDays ?? ''}
                    onBlur={(event) => void saveIncident(currentIncident, { impactDays: event.target.value === '' ? null : Number(event.target.value) })} /></label>
                </div>
                <label className="field">{t('desk.action')}<textarea defaultValue={currentIncident.action ?? ''} rows={3}
                  onBlur={(event) => { if (event.target.value !== (currentIncident.action ?? '')) void saveIncident(currentIncident, { action: event.target.value || null }); }} /></label>
                {currentIncident.status !== 'open' ? (
                  <label className="field">{t('desk.resolution')}<textarea defaultValue={currentIncident.resolutionNote ?? ''} rows={2}
                    onBlur={(event) => { if (event.target.value !== (currentIncident.resolutionNote ?? '')) void saveIncident(currentIncident, { resolutionNote: event.target.value || null }); }} /></label>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
