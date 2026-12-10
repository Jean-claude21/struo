// The field reports inbox (spec 094): reports with an open issue first, then the most recent. On the
// right, the report as the engineer reads it: photos, what Struo read on them, what the site lead
// proposes, then one main gesture. A report carrying an issue asks for a decision on the issue, not for
// a percentage. J / K move, V validates, R sends back with a question. Nothing is applied before V.
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CircleAlert, CircleCheck, HardHat, ImageOff, MapPin, Mic, Sparkles, TriangleAlert } from 'lucide-react';
import type { getFieldDesk } from '@/features/office/server.ts';
import { Avatar, EmptyState, useRelative } from '@/components/kit.tsx';
import { DateText } from '@/components/ui.tsx';
import { usePhotoViewer } from '@/components/PhotoViewer.tsx';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';

type Data = Awaited<ReturnType<typeof getFieldDesk>>;
export type Report = Data['reports'][number];
export type Incident = Data['incidents'][number];

/** The decisions the desk offers on an incident; anything else was typed by hand and is shown as written. */
const DECISIONS = ['redo', 'control', 'accept', 'wait', 'other'] as const;

export function ReportInbox({ reports, incidents, canReview, showAll, onToggleAll, initialId, onReview, onAsk, onOpenIncident }: {
  reports: Report[]; incidents: Incident[]; canReview: boolean; showAll: boolean; onToggleAll: () => void; initialId?: string;
  onReview: (report: Report, next: Report | null) => Promise<void>; onAsk: (report: Report) => void; onOpenIncident: (incident: Incident) => void;
}) {
  const { t } = useI18n();
  const ago = useRelative();
  const issueOf = useMemo(() => {
    const map = new Map<string, Incident>();
    for (const incident of incidents) if (incident.reportId && incident.status !== 'resolved') map.set(incident.reportId, incident);
    return map;
  }, [incidents]);
  // Issues first (they ask for a decision), then the most recent.
  const list = useMemo(() => [...reports].sort((a, b) => Number(issueOf.has(b.id)) - Number(issueOf.has(a.id)) || new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()), [reports, issueOf]);
  const [selectedId, setSelectedId] = useState<string | null>(initialId ?? list[0]?.id ?? null);
  const [reading, setReading] = useState(Boolean(initialId)); // phone: the report is open over the list
  const selected = list.find((report) => report.id === selectedId) ?? null;
  useEffect(() => { if (!selected && list[0]) setSelectedId(list[0].id); }, [list, selected]);

  const nextOf = (report: Report) => { const index = list.findIndex((item) => item.id === report.id); return list[index + 1] ?? list[index - 1] ?? null; };
  const validate = async (report: Report) => { const next = nextOf(report); await onReview(report, next); setSelectedId(next?.id ?? null); };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/input|textarea|select/iu.test((event.target as HTMLElement).tagName) || document.querySelector('.modal, .drawer, .palette')) return;
      const index = list.findIndex((item) => item.id === selectedId);
      const key = event.key.toLowerCase();
      if (key === 'j' || event.key === 'ArrowDown') { event.preventDefault(); setSelectedId(list[Math.min(list.length - 1, index + 1)]?.id ?? selectedId); }
      if (key === 'k' || event.key === 'ArrowUp') { event.preventDefault(); setSelectedId(list[Math.max(0, index - 1)]?.id ?? selectedId); }
      if (!selected || selected.status !== 'submitted' || !canReview) return;
      if (key === 'v') { event.preventDefault(); const issue = issueOf.get(selected.id); if (issue) onOpenIncident(issue); else void validate(selected); }
      if (key === 'r') { event.preventDefault(); onAsk(selected); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  if (!list.length) {
    return (
      <div className="fd-box">
        <div className="fd-empty"><EmptyState icon={CircleCheck} title={showAll ? t('desk.nothingToReview') : t('inbox.allDone')} />
          <button type="button" className="btn ghost small" onClick={onToggleAll}>{showAll ? t('inbox.onlyPending') : t('inbox.seeAll')}</button></div>
      </div>
    );
  }
  return (
    <div className={`fd-box${reading ? ' is-reading' : ''}`}>
      <nav className="fd-list" aria-label={t('desk.inbox')}>
        <div className="fd-list-h">
          <span>{showAll ? t('desk.allReports') : t('inbox.toReview', { n: list.length })}</span>
          <button type="button" className="btn ghost small" onClick={onToggleAll}>{showAll ? t('inbox.onlyPending') : t('inbox.seeAll')}</button>
        </div>
        <ul role="listbox" aria-label={t('desk.inbox')}>
          {list.map((report) => {
            const issue = issueOf.get(report.id);
            return (
              <li key={report.id}>
                <button type="button" role="option" aria-selected={report.id === selectedId} className={`fd-item${issue ? ' has-issue' : ''}`}
                  onClick={() => { setSelectedId(report.id); setReading(true); }}>
                  <span className="fd-thumb">{report.photos[0] ? <img src={`/api/files/photo/${report.photos[0].id}`} alt="" loading="lazy" /> : <HardHat size={18} />}</span>
                  <span className="fd-text">
                    <span className="fd-top"><b>{report.projectCode}</b><span>{ago(report.takenAt)}</span>
                      {report.status !== 'submitted' ? <span className={`fd-state is-${report.status}`}>{t(`field.${report.status}` as MessageKey)}</span> : null}</span>
                    <span className="fd-title">{issue ? <><TriangleAlert size={13} aria-hidden="true" />{t(`field.kinds.${issue.kind as 'other'}`)} · </> : null}{report.note ?? report.transcript ?? report.phaseName ?? t('inbox.noNote')}</span>
                    <span className="fd-meta">{report.authorName}{report.progressPct !== null && report.phaseName
                      ? ` · ${report.phaseName} ${report.phaseProgressPct ?? 0} → ${report.progressPct} %` : ''}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {canReview ? <p className="fd-keys" aria-hidden="true"><kbd>J</kbd><kbd>K</kbd> {t('inbox.keyMove')} · <kbd>V</kbd> {t('inbox.keyMain')} · <kbd>R</kbd> {t('inbox.keyBack')}</p> : null}
      </nav>
      {selected ? (
        <ReportReading key={selected.id} report={selected} issue={issueOf.get(selected.id) ?? null} canReview={canReview}
          onBack={() => setReading(false)} onValidate={() => void validate(selected)} onAsk={() => onAsk(selected)} onOpenIncident={onOpenIncident} />
      ) : null}
    </div>
  );
}

function ReportReading({ report, issue, canReview, onBack, onValidate, onAsk, onOpenIncident }: {
  report: Report; issue: Incident | null; canReview: boolean; onBack: () => void; onValidate: () => void; onAsk: () => void; onOpenIncident: (incident: Incident) => void;
}) {
  const { t } = useI18n();
  const view = usePhotoViewer();
  const [photo, setPhoto] = useState(0);
  const from = report.status === 'submitted' ? report.phaseProgressPct ?? 0 : null;
  const open = canReview && report.status === 'submitted';
  const ai = report.aiReadingStatus === 'done' ? report.aiReading : null;
  return (
    <article className="fd-read" aria-label={`${report.projectCode} · ${report.projectName}`}>
      <button type="button" className="btn ghost small fd-back" onClick={onBack}><ArrowLeft size={16} />{t('inbox.back')}</button>
      <header className="fd-read-h">
        <h2><span className="fd-code">{report.projectCode}</span>{report.projectName}</h2>
        <p><Avatar name={report.authorName} />{t('field.by', { name: report.authorName })} · <DateText value={report.takenAt} time />
          {report.latitude !== null ? <> · <a href={`https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}#map=17/${report.latitude}/${report.longitude}`} target="_blank" rel="noreferrer"><MapPin size={13} /><span className="num">{report.latitude.toFixed(5)}, {report.longitude?.toFixed(5)}</span></a></> : null}</p>
      </header>

      {issue ? (
        <section className="fd-issue" aria-label={t('inbox.issue')}>
          <TriangleAlert size={18} aria-hidden="true" />
          <div><b>{t(`field.kinds.${issue.kind as 'other'}`)} · {t(`field.priorities.${issue.priority as 'info'}`)}</b><p>{issue.description}</p>
            <span>{issue.decision ? t('inbox.decided', { decision: (DECISIONS as readonly string[]).includes(issue.decision) ? t(`desk.decisions.${issue.decision as 'other'}`) : issue.decision }) : t('inbox.issueAsks')}</span></div>
        </section>
      ) : null}

      {report.photos.length ? (
        <div className="fd-photos">
          <button type="button" className="fd-photo" aria-label={t('viewer.label')}
            onClick={() => view(report.photos.map((item) => ({ url: `/api/files/photo/${item.id}`, title: `${report.projectCode} · ${report.projectName}`, detail: report.authorName, latitude: report.latitude, longitude: report.longitude })), photo)}>
            <img src={`/api/files/photo/${report.photos[photo]?.id}`} alt="" />
            <span className="fd-stamp"><DateText value={report.photos[photo]?.takenAt} time /></span>
          </button>
          {report.photos.length > 1 ? (
            <div className="fd-strip">{report.photos.map((item, index) => (
              <button key={item.id} type="button" aria-pressed={index === photo} aria-label={t('inbox.photoN', { n: index + 1 })} onClick={() => setPhoto(index)}>
                <img src={`/api/files/photo/${item.id}`} alt="" />
              </button>
            ))}</div>
          ) : null}
        </div>
      ) : <p className="fd-nophoto"><ImageOff size={16} />{t('desk.noPhoto')}</p>}

      {ai ? (
        <section className="fd-ai" aria-label={t('inbox.aiTitle')}>
          <h3><Sparkles size={14} aria-hidden="true" />{t('inbox.aiTitle')}<span className={`fd-supports is-${ai.supports}`}>{t(`inbox.supports.${ai.supports}` as MessageKey)}</span></h3>
          <p>{ai.seen}</p>
          {ai.notSeen ? <p className="fd-notseen">{t('inbox.notSeen', { text: ai.notSeen })}</p> : null}
          <small>{t('inbox.aiNote')}</small>
        </section>
      ) : report.aiReadingStatus === 'pending' ? <p className="fd-ai-wait"><Sparkles size={14} />{t('inbox.aiPending')}</p> : null}

      {report.phaseName && report.progressPct !== null ? (
        <section className="fd-proposal">
          <h3>{report.status === 'submitted' ? t('inbox.proposes') : t('inbox.proposed')}</h3>
          <p><b>{report.phaseName}</b>{from !== null && from === report.progressPct ? <> <b className="num">{from} %</b>, {t('inbox.noChange')}</> : <>{from !== null ? <> <span className="num">{from} %</span> → </> : ' '}<b className="num">{report.progressPct} %</b></>}</p>
          <span className="fd-bar" aria-hidden="true"><i style={{ width: `${from ?? report.progressPct}%` }} />{from !== null && report.progressPct > from ? <em style={{ left: `${from}%`, width: `${report.progressPct - from}%` }} /> : null}</span>
          {open ? <small>{t('inbox.countsOnce')}</small> : null}
        </section>
      ) : null}

      {report.note ? <p className="fd-note">{report.note}</p> : null}
      {report.hasAudio ? (
        <div className="fd-audio">
          <span><Mic size={14} />{t(`field.transcriptStatus.${(report.transcriptStatus ?? 'none') as 'none'}`)}</span>
          <audio controls preload="none" src={`/api/files/audio/${report.id}`} />
          {report.transcript ? <blockquote>{report.transcript}</blockquote> : null}
        </div>
      ) : null}
      {open ? <ReportChecks report={report} /> : null}
      {report.reviewNote ? <p className="fd-review-note">{t('inbox.reviewNote', { note: report.reviewNote })}</p> : null}

      {open ? (
        <div className="fd-actions">
          {issue ? (
            <>
              <button type="button" className="btn" onClick={() => onOpenIncident(issue)}>{t('inbox.decide')}<kbd>V</kbd></button>
              <button type="button" className="btn secondary" onClick={onValidate}>{report.progressPct !== null ? t('inbox.validateAnyway') : t('field.validate')}</button>
            </>
          ) : (
            <button type="button" className="btn" onClick={onValidate}>{report.progressPct !== null && report.phaseName ? t('inbox.validateTo', { pct: report.progressPct }) : t('field.validate')}<kbd>V</kbd></button>
          )}
          <button type="button" className="btn secondary" onClick={onAsk}>{t('inbox.sendBack')}<kbd>R</kbd></button>
        </div>
      ) : null}
    </article>
  );
}

/** Within this distance a report is taken « on the site » (GPS on phones drifts by tens of metres). */
const NEAR_M = 300;

/** Where the report was taken, against the site's recorded position (distance computed by the server). */
function placeCheck(report: Report, t: ReturnType<typeof useI18n>['t'], locale: string): { text: string; ok: boolean } {
  if (report.latitude === null) return { text: t('checks.placeNone'), ok: false };
  if (report.distanceM === null) return { text: report.sitePlaced ? t('checks.placeOk') : t('checks.placeNoSite'), ok: true };
  if (report.distanceM <= 20) return { text: t('checks.placeOn'), ok: true };
  const tag = locale === 'en' ? 'en-GB' : 'fr-FR';
  const d = report.distanceM < 1000
    ? `${new Intl.NumberFormat(tag).format(report.distanceM)} m`
    : `${new Intl.NumberFormat(tag, { maximumFractionDigits: 1 }).format(report.distanceM / 1000)} km`;
  return report.distanceM <= NEAR_M ? { text: t('checks.placeNear', { d }), ok: true } : { text: t('checks.placeFar', { d }), ok: false };
}

// Spec 089: what the engineer checks before approving, read from the report itself. A check that
// fails is « to look at », never a refusal: the engineer decides.
function ReportChecks({ report }: { report: Report }) {
  const { t, locale } = useI18n();
  const from = report.phaseProgressPct ?? 0;
  const to = report.progressPct;
  const step = to === null ? null : to - from;
  const checks: { label: string; text: string; ok: boolean }[] = [
    { label: t('checks.photos'), text: report.photos.length ? t('checks.photosOk', { n: report.photos.length }) : t('checks.photosNone'), ok: report.photos.length > 0 },
    { label: t('checks.place'), ...placeCheck(report, t, locale) },
    ...(step === null ? [] : [{ label: t('checks.progress'), text: step < 0 ? t('checks.progressBack', { n: -step }) : step > 25 ? t('checks.progressJump', { n: step }) : t('checks.progressOk', { n: step }), ok: step >= 0 && step <= 25 }]),
    { label: t('checks.words'), text: report.note || report.hasAudio ? t('checks.wordsOk') : t('checks.wordsNone'), ok: Boolean(report.note || report.hasAudio) },
  ];
  const met = checks.filter((check) => check.ok).length;
  return (
    <details className="fd-checks" open={met < checks.length}>
      <summary><b>{t('checks.title')}</b><span>{t('checks.met', { n: met, total: checks.length })}</span></summary>
      {checks.map((check) => (
        <div key={check.label} className="rc-row">
          {check.ok ? <CircleCheck size={16} className="ok-text" /> : <CircleAlert size={16} className="warn-text" />}
          <b>{check.label}</b>
          <span className="muted">{check.text}</span>
        </div>
      ))}
    </details>
  );
}
