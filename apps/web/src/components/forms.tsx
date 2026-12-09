import { useEffect, useState } from 'react';
import {
  addDocument, addExpense, addMilestone, createDraftInvoice, draftReminder, recordPayment, reviewReport, sendReminder, setMilestoneDependencies,
} from '@/features/office/server.ts';
import { useI18n } from '@/i18n/index.tsx';
import { Badge, DateText, DialogButton, ErrorText, Field, FormButtons, formData, orNull, parseMoney, todayIso, useAction } from './ui.tsx';
import { usePhotoViewer } from './PhotoViewer.tsx';

type ProjectOption = { id: string; code: string; name: string };

function ProjectSelect({ projects, projectId }: { projects?: ProjectOption[]; projectId?: string }) {
  const { t } = useI18n();
  if (projectId) return <input type="hidden" name="projectId" value={projectId} />;
  return (
    <Field label={t('app.project')}>
      <select name="projectId" required>
        {(projects ?? []).map((project) => (
          <option key={project.id} value={project.id}>
            {project.code} — {project.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

const INVOICE_KINDS = ['advance', 'progress', 'final'] as const;
const METHODS = ['mobile_money', 'transfer', 'cheque', 'cash', 'card', 'other'] as const;
const CATEGORIES = ['materials', 'labour', 'subcontracting', 'equipment', 'transport', 'fees', 'other'] as const;
const DOC_STATUSES = ['missing', 'pending', 'valid', 'to_fix'] as const;
const MILESTONE_CATEGORIES = ['admin', 'studies', 'technical', 'finishing', 'delivery'] as const;

/**
 * A new invoice (spec 035) starts as a draft: the site, its kind, and for a progress statement the
 * lots prefilled from validated progress; the editor opens to finish it.
 */
export function InvoiceDialog({ projects, projectId, defaultOpen }: { projects?: ProjectOption[]; projectId?: string; currency?: string; defaultOpen?: boolean }) {
  const { t } = useI18n();
  const { run, error, busy } = useAction();
  return (
    <DialogButton label={t('finance.newInvoice')} title={t('finance.newInvoice')} defaultOpen={defaultOpen}>
      {(close) => (
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            const v = formData(event.currentTarget);
            const done = await run(() => createDraftInvoice({ data: { projectId: v.projectId!, kind: v.kind!, fromProgress: v.fromProgress === 'on', label: v.label || undefined } }), { reload: false });
            if (done) { close(); window.location.href = `/app/invoices/${(done as { id: string }).id}`; }
          }}
        >
          <ProjectSelect projects={projects} projectId={projectId} />
          <Field label={t('finance.kind')}>
            <select name="kind" defaultValue="progress">
              {INVOICE_KINDS.map((kind) => <option key={kind} value={kind}>{t(`finance.kinds.${kind}`)}</option>)}
            </select>
          </Field>
          <label className="row tight small"><input type="checkbox" name="fromProgress" defaultChecked />{t('inv.fromProgress')}</label>
          <Field label={t('finance.label')} hint={t('app.optional')}><input name="label" maxLength={200} /></Field>
          <p className="muted small" style={{ margin: 0 }}>{t('inv.draftNote')}</p>
          <ErrorText error={error} />
          <FormButtons onCancel={close} busy={busy} submitLabel={t('inv.startDraft')} />
        </form>
      )}
    </DialogButton>
  );
}

export function PaymentDialog({
  projects,
  projectId,
  currency,
  invoices,
  open: controlled,
  onOpenChange,
  presetInvoiceId,
  onDone,
  primary,
}: {
  projects?: ProjectOption[];
  projectId?: string;
  currency: string;
  invoices: { id: string; number: string; projectId: string; balanceMinor: number; status: string }[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  presetInvoiceId?: string;
  onDone?: () => void;
  /** The page's one filled action (spec 095). */
  primary?: boolean;
}) {
  const { t, locale } = useI18n();
  const { run, error, busy, setError } = useAction();
  const preset = invoices.find((invoice) => invoice.id === presetInvoiceId);
  const [selectedProject, setSelectedProject] = useState(projectId ?? preset?.projectId ?? projects?.[0]?.id ?? '');
  const project = preset?.projectId ?? selectedProject;
  const open = invoices.filter((invoice) => invoice.projectId === project && invoice.status === 'issued' && invoice.balanceMinor > 0);
  const presetAmount = preset ? (preset.balanceMinor / 10 ** (currency === 'XOF' || currency === 'XAF' ? 0 : 2)).toLocaleString(locale === 'en' ? 'en-GB' : 'fr-FR', { useGrouping: false }) : undefined;
  return (
    <DialogButton label={t('finance.newPayment')} title={t('finance.newPayment')} secondary={!primary} open={controlled} onOpenChange={onOpenChange} hideTrigger={controlled !== undefined}>
      {(close) => (
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            const v = formData(event.currentTarget);
            const amountMinor = parseMoney(v.amount ?? '', currency);
            if (amountMinor === null) return setError(t('errors.invalid_amount'));
            const done = await run(() =>
              recordPayment({ data: { projectId: v.projectId, invoiceId: orNull(v.invoiceId), amountMinor, method: v.method, receivedOn: v.receivedOn, reference: orNull(v.reference) } }),
            );
            if (done) { close(); onDone?.(); }
          }}
        >
          {projectId || preset ? (
            <input type="hidden" name="projectId" value={project} />
          ) : (
            <Field label={t('app.project')}>
              <select name="projectId" value={selectedProject} onChange={(event) => setSelectedProject(event.target.value)}>
                {(projects ?? []).map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.code} — {project.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label={t('finance.invoice')}>
            <select name="invoiceId" defaultValue={preset?.id ?? open[0]?.id ?? ''}>
              <option value="">{t('finance.noInvoice')}</option>
              {open.map((invoice) => (
                <option key={invoice.id} value={invoice.id}>
                  {invoice.number}
                </option>
              ))}
            </select>
          </Field>
          <div className="form-grid">
            <Field label={`${t('app.amount')} (${currency})`}>
              <input name="amount" inputMode="decimal" required defaultValue={presetAmount} />
            </Field>
            <Field label={t('finance.method')}>
              <select name="method" defaultValue="mobile_money">
                {METHODS.map((method) => (
                  <option key={method} value={method}>
                    {t(`finance.methods.${method}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('app.date')}>
              <input name="receivedOn" type="date" defaultValue={todayIso()} required />
            </Field>
            <Field label={t('finance.reference')} hint={t('app.optional')}>
              <input name="reference" maxLength={120} />
            </Field>
          </div>
          <ErrorText error={error} />
          <FormButtons onCancel={close} busy={busy} />
        </form>
      )}
    </DialogButton>
  );
}

export function ExpenseDialog({ projects, projectId, currency }: { projects?: ProjectOption[]; projectId?: string; currency: string }) {
  const { t } = useI18n();
  const { run, error, busy, setError } = useAction();
  return (
    <DialogButton label={t('expenses.new')} title={t('expenses.new')}>
      {(close) => (
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            const v = formData(event.currentTarget);
            const amountMinor = parseMoney(v.amount ?? '', currency);
            if (amountMinor === null) return setError(t('errors.invalid_amount'));
            const done = await run(() =>
              addExpense({ data: { projectId: v.projectId, category: v.category, label: v.label, supplier: orNull(v.supplier), amountMinor, spentOn: v.spentOn } }),
            );
            if (done) close();
          }}
        >
          <ProjectSelect projects={projects} projectId={projectId} />
          <div className="form-grid">
            <Field label={t('expenses.category')}>
              <select name="category" defaultValue="materials">
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {t(`expenses.categories.${category}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`${t('app.amount')} (${currency})`}>
              <input name="amount" inputMode="decimal" required />
            </Field>
            <Field label={t('app.date')}>
              <input name="spentOn" type="date" defaultValue={todayIso()} required />
            </Field>
            <Field label={t('expenses.supplier')} hint={t('app.optional')}>
              <input name="supplier" maxLength={200} />
            </Field>
          </div>
          <Field label={t('expenses.label')}>
            <input name="label" required maxLength={200} />
          </Field>
          <ErrorText error={error} />
          <FormButtons onCancel={close} busy={busy} />
        </form>
      )}
    </DialogButton>
  );
}

export function DocumentDialog({
  projects,
  projectId,
  docTypes,
}: {
  projects?: ProjectOption[];
  projectId?: string;
  docTypes: { id: string; name: string }[];
}) {
  const { t } = useI18n();
  const { run, error, busy } = useAction();
  return (
    <DialogButton label={t('documents.add')} title={t('documents.add')}>
      {(close) => (
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            const v = formData(event.currentTarget);
            const done = await run(() =>
              addDocument({
                data: {
                  projectId: v.projectId, docTypeId: orNull(v.docTypeId), title: v.title, status: v.status || undefined,
                  reference: orNull(v.reference), issuedOn: orNull(v.issuedOn), expiresOn: orNull(v.expiresOn),
                  sharedWithClient: v.sharedWithClient === 'on', family: v.family || undefined,
                },
              }),
            );
            if (done) close();
          }}
        >
          <ProjectSelect projects={projects} projectId={projectId} />
          <div className="form-grid">
            <Field label={t('documents.titleField')}>
              <input name="title" required maxLength={200} />
            </Field>
            <Field label={t('documents.type')}>
              <select name="docTypeId" defaultValue="">
                <option value="">{t('app.none')}</option>
                {docTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('families.family')}>
              <select name="family" defaultValue="">
                <option value="">{t('families.auto')}</option>
                {(['admin', 'technical', 'contract', 'other'] as const).map((family) => <option key={family} value={family}>{t(`families.${family}`)}</option>)}
              </select>
            </Field>
            <Field label={t('app.status')}>
              <select name="status" defaultValue="">
                <option value="">{t('families.auto')}</option>
                {DOC_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(`documents.statuses.${status}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('documents.reference')} hint={t('app.optional')}>
              <input name="reference" maxLength={120} />
            </Field>
            <Field label={t('documents.issuedOn')} hint={t('app.optional')}>
              <input name="issuedOn" type="date" />
            </Field>
            <Field label={t('documents.expiresOn')} hint={t('app.optional')}>
              <input name="expiresOn" type="date" />
            </Field>
          </div>
          <label className="check">
            <input type="checkbox" name="sharedWithClient" /> {t('documents.shared')}
          </label>
          <ErrorText error={error} />
          <FormButtons onCancel={close} busy={busy} />
        </form>
      )}
    </DialogButton>
  );
}

export function MilestoneDialog({ projects, projectId, date, open, onOpenChange, hideTrigger, defaultOpen, milestones = [] }: {
  projects?: ProjectOption[]; projectId?: string; date?: string; open?: boolean; onOpenChange?: (open: boolean) => void; hideTrigger?: boolean; defaultOpen?: boolean;
  /** Milestones it may wait for (any site), chosen at creation (spec 031). */
  milestones?: { id: string; label: string }[];
}) {
  const { t } = useI18n();
  const { run, error, busy } = useAction();
  return (
    <DialogButton label={t('planning.add')} title={t('planning.add')} open={open} onOpenChange={onOpenChange} hideTrigger={hideTrigger} defaultOpen={defaultOpen}>
      {(close) => (
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            const v = formData(event.currentTarget);
            const done = await run(async () => {
              const created = await addMilestone({
                data: {
                  projectId: v.projectId, name: v.name, category: v.category, plannedOn: v.plannedOn, priority: v.priority,
                  action: orNull(v.action), clientValidation: v.clientValidation === 'on',
                },
              });
              // The milestone(s) it waits for, with the minimum gap.
              const previous = new FormData(event.currentTarget).getAll('dependsOn').map(String).filter(Boolean);
              if (previous.length) {
                const lag = Math.max(0, Math.min(365, Number(v.lagDays) || 0));
                await setMilestoneDependencies({ data: { id: (created as { id: string }).id, dependsOn: previous.map((id) => ({ id, lagDays: lag })) } });
              }
              return created;
            });
            if (done) close();
          }}
        >
          <ProjectSelect projects={projects} projectId={projectId} />
          <Field label={t('planning.milestone')}>
            <input name="name" required maxLength={200} />
          </Field>
          <div className="form-grid">
            <Field label={t('planning.category')}>
              <select name="category" defaultValue="technical">
                {MILESTONE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {t(`planning.categories.${category}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('planning.plannedOn')}>
              <input name="plannedOn" type="date" defaultValue={date ?? todayIso(14)} required key={date ?? 'default'} />
            </Field>
            <Field label={t('planning.priority')}>
              <select name="priority" defaultValue="normal">
                {(['high', 'normal', 'low'] as const).map((priority) => (
                  <option key={priority} value={priority}>
                    {t(`planning.priorities.${priority}`)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {milestones.length ? (
            <div className="form-grid">
              <Field label={t('plan.waitsFor')} hint={t('plan.waitsForHint')}>
                <select name="dependsOn" multiple size={Math.min(6, milestones.length)}>
                  {milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{milestone.label}</option>)}
                </select>
              </Field>
              <Field label={t('plan.lagDays')} hint={t('app.optional')}>
                <input name="lagDays" type="number" min={0} max={365} defaultValue={0} />
              </Field>
            </div>
          ) : null}
          <Field label={t('planning.action')} hint={t('app.optional')}>
            <input name="action" maxLength={500} />
          </Field>
          <label className="check">
            <input type="checkbox" name="clientValidation" /> {t('planning.clientValidation')}
          </label>
          <ErrorText error={error} />
          <FormButtons onCancel={close} busy={busy} />
        </form>
      )}
    </DialogButton>
  );
}

/** Drafts a reminder from the real figures, lets the person edit it, then records and sends it. */
/**
 * The reminder of an invoice (spec 094): it is drafted as soon as the dialog opens, in a firm tone
 * once three reminders went unanswered; the person rereads, edits, then records or sends it.
 */
export function ReminderDialog({ invoiceId, channels, label, primary, reminders = 0, regular }: {
  invoiceId: string; channels: { whatsapp: boolean; email: boolean }; label?: string; primary?: boolean; reminders?: number;
  /** Full-size button, for a page header (spec 095). */
  regular?: boolean;
}) {
  const { t } = useI18n();
  return (
    <DialogButton label={label ?? t('finance.remind')} title={t('finance.remind')} secondary={!primary} small={!regular}>
      {(close) => <ReminderBody invoiceId={invoiceId} channels={channels} close={close} initialKind={reminders >= 3 ? 'formal_notice' : 'reminder'} />}
    </DialogButton>
  );
}

function ReminderBody({ invoiceId, channels, close, initialKind }: {
  invoiceId: string; channels: { whatsapp: boolean; email: boolean }; close: () => void; initialKind: 'reminder' | 'formal_notice';
}) {
  const { t } = useI18n();
  const { run, error, busy } = useAction();
  const [draft, setDraft] = useState<{ text: string; ai: boolean; clientEmail: string | null; clientPhone: string | null } | null>(null);
  const [kind, setKind] = useState<'reminder' | 'formal_notice'>(initialKind);
  const prepare = async (value: 'reminder' | 'formal_notice') => {
    setKind(value);
    setDraft(null);
    const result = await run(() => draftReminder({ data: { id: invoiceId, kind: value } }), { reload: false });
    if (result) setDraft(result);
  };
  useEffect(() => { void prepare(initialKind); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
        <div className="stack">
          <div className="pair">
            {(['reminder', 'formal_notice'] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={`btn small ${kind === value ? 'dark' : 'secondary'}`}
                aria-pressed={kind === value}
                onClick={() => void prepare(value)}
              >
                {value === 'reminder' ? t('finance.draft') : t('finance.formalNotice')}
              </button>
            ))}
          </div>
          {busy && !draft ? <p className="muted">{t('finance.drafting')}</p> : null}
          {draft ? (
            <form
              className="stack"
              onSubmit={async (event) => {
                event.preventDefault();
                const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
                const channel = submitter?.value ?? 'letter';
                const body = String(new FormData(event.currentTarget).get('body'));
                const done = await run(() => sendReminder({ data: { id: invoiceId, kind, channel, body, send: channel === 'email' || channel === 'whatsapp' } }));
                if (done) close();
              }}
            >
              <p className="small muted">{draft.ai ? t('finance.draftAi') : t('finance.draftTemplate')}</p>
              <textarea name="body" defaultValue={draft.text} rows={14} />
              <div className="row">
                <button type="submit" value="letter" className="btn secondary">
                  {t('finance.recordOnly')}
                </button>
                {draft.clientEmail ? (
                  <button type="submit" value="email" className="btn">
                    {t('finance.sendEmail')} {channels.email ? '' : '(log)'}
                  </button>
                ) : null}
                {draft.clientPhone ? (
                  <button type="submit" value="whatsapp" className="btn">
                    {t('finance.sendWhatsapp')} {channels.whatsapp ? '' : '(simulation)'}
                  </button>
                ) : null}
              </div>
            </form>
          ) : null}
          <ErrorText error={error} />
          <button type="button" className="btn ghost" onClick={close}>
            {t('app.close')}
          </button>
        </div>
  );
}

export interface ReportView {
  id: string;
  projectName: string;
  phaseName: string | null;
  authorName: string;
  progressPct: number | null;
  note: string | null;
  latitude: number | null;
  longitude: number | null;
  takenAt: string;
  status: string;
  hasAudio?: boolean;
  transcript?: string | null;
  transcriptStatus?: string;
  photos: { id: string }[];
}

export function ReportCard({ report, canReview }: { report: ReportView; canReview: boolean }) {
  const view = usePhotoViewer();
  const { t } = useI18n();
  const { run, busy, error } = useAction();
  return (
    <div className="card stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <strong>{report.projectName}</strong>
        <Badge tone={report.status}>{t(`field.${report.status as 'submitted'}`)}</Badge>
      </div>
      <div className="small muted">
        <DateText value={report.takenAt} time /> · {t('field.by', { name: report.authorName })}
        {report.latitude !== null ? (
          <>
            {' · '}
            <a href={`https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}#map=17/${report.latitude}/${report.longitude}`} target="_blank" rel="noreferrer">
              {t('field.gps')}
            </a>
          </>
        ) : null}
      </div>
      {report.phaseName && report.progressPct !== null ? <div>{t('field.progressOn', { phase: report.phaseName, pct: report.progressPct })}</div> : null}
      {report.note ? <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{report.note}</p> : null}
      {report.hasAudio ? (
        <div className="stack" style={{ gap: '.4rem' }}>
          <audio controls preload="none" src={`/api/files/audio/${report.id}`} style={{ width: '100%' }} />
          {report.transcript ? (
            <p className="small" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
              <span className="muted">{t('field.transcript')} :</span> {report.transcript}
            </p>
          ) : (
            <span className="muted small">{t(`field.transcriptStatus.${(report.transcriptStatus ?? 'none') as 'none'}`)}</span>
          )}
        </div>
      ) : null}
      {report.photos.length ? (
        <div className="thumbs">
          {report.photos.map((photo, index) => (
            <a key={photo.id} href={`/api/files/photo/${photo.id}`}
              onClick={(event) => { event.preventDefault(); view(report.photos.map((item) => ({ url: `/api/files/photo/${item.id}`, title: [report.projectName, report.phaseName].filter(Boolean).join(' · '), detail: report.authorName, latitude: report.latitude, longitude: report.longitude })), index); }}>
              <img src={`/api/files/photo/${photo.id}`} alt="" loading="lazy" />
            </a>
          ))}
        </div>
      ) : null}
      {canReview && report.status === 'submitted' ? (
        <div className="pair">
          <button type="button" className="btn secondary" disabled={busy} onClick={() => run(() => reviewReport({ data: { id: report.id, decision: 'rejected' } }))}>
            {t('field.reject')}
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => run(() => reviewReport({ data: { id: report.id, decision: 'validated' } }))}>
            {t('field.validate')}
          </button>
        </div>
      ) : null}
      <ErrorText error={error} />
    </div>
  );
}
