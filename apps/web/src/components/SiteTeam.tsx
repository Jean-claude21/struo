// Spec 099: « Équipe de ce chantier » — who is on the site: its manager, the members assigned (site
// lead, engineer…) and the workers, each with optional dates. People who can edit the site add or
// remove someone here; a site lead assigned to sites sees only those in the field app.
import { HardHat, Plus, UserRound, X } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Panel } from '@/components/kit.tsx';
import { DateText, ErrorText, Field, useAction } from '@/components/ui.tsx';
import { assignPerson, unassignPerson } from '@/features/office/server.ts';
import { useI18n, type MessageKey } from '@/i18n/index.tsx';

type Person = {
  assignmentId: string | null; kind: 'member' | 'worker'; id: string; name: string; detail: string | null;
  manager: boolean; startsOn: string | null; endsOn: string | null; ended: boolean;
};

export function SiteTeam({ data }: {
  data: {
    project: { id: string };
    team: Person[];
    members: { userId: string; name: string; role: string }[];
    workers: { id: string; name: string; trade: string | null }[];
    canAssign: boolean;
  };
}) {
  const { t } = useI18n();
  const { run, error, busy } = useAction();
  const [adding, setAdding] = useState(false);
  const [person, setPerson] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const onSite = new Set(data.team.filter((row) => !row.ended).map((row) => `${row.kind}:${row.id}`));
  const members = data.members.filter((member) => !onSite.has(`member:${member.userId}`));
  const workers = data.workers.filter((worker) => !onSite.has(`worker:${worker.id}`));
  const current = data.team.filter((row) => !row.ended);
  const ended = data.team.filter((row) => row.ended);
  const detail = (row: Person) => (row.kind === 'member' ? t(`roles.${row.detail}` as MessageKey) : row.detail);
  const dates = (row: Person) => (row.startsOn || row.endsOn ? (
    <span className="small muted">
      {row.startsOn ? <>{t('team2.from')} <DateText value={row.startsOn} /></> : null}
      {row.startsOn && row.endsOn ? ' ' : null}
      {row.endsOn ? <>{t('team2.until')} <DateText value={row.endsOn} /></> : null}
    </span>
  ) : null);
  const add = async () => {
    const [kind, id] = person.split(':');
    if (!id) return;
    await run(() => assignPerson({ data: { projectId: data.project.id, ...(kind === 'member' ? { userId: id } : { workerId: id }), startsOn: startsOn || null, endsOn: endsOn || null } }));
    setPerson(''); setStartsOn(''); setEndsOn(''); setAdding(false);
  };
  const row = (item: Person) => (
    <li key={`${item.kind}${item.id}`} className={`site-team-row ${item.ended ? 'is-ended' : ''}`}>
      <span className="site-team-icon" aria-hidden="true">{item.kind === 'member' ? <UserRound size={15} /> : <HardHat size={15} />}</span>
      <span className="grow site-team-who"><b>{item.name}</b><span className="small muted">{item.manager ? t('team2.manager') : detail(item)}</span></span>
      {dates(item)}
      {data.canAssign && item.assignmentId ? (
        <button type="button" className="icon-btn sm" aria-label={t('team2.remove', { name: item.name })} title={t('team2.remove', { name: item.name })}
          disabled={busy} onClick={() => void run(() => unassignPerson({ data: { id: item.assignmentId! } }))}><X size={14} /></button>
      ) : null}
    </li>
  );
  return (
    <Panel title={t('team2.title')} sub={t('team2.sub', { n: current.length })}
      actions={data.canAssign && !adding ? <button type="button" className="btn secondary small" onClick={() => setAdding(true)}><Plus size={15} />{t('team2.add')}</button> : undefined}>
      <div className="stack" style={{ gap: '.75rem' }}>
        {current.length ? <ul className="site-team">{current.map(row)}</ul> : <p className="muted small" style={{ margin: 0 }}>{t('team2.none')}</p>}
        {adding ? (
          <div className="site-team-form">
            <Field label={t('team2.person')}>
              <select value={person} onChange={(event) => setPerson(event.target.value)} autoFocus>
                <option value="">{t('team2.choose')}</option>
                {members.length ? <optgroup label={t('team2.accounts')}>{members.map((member) => <option key={member.userId} value={`member:${member.userId}`}>{member.name} · {t(`roles.${member.role}` as MessageKey)}</option>)}</optgroup> : null}
                {workers.length ? <optgroup label={t('team2.workers')}>{workers.map((worker) => <option key={worker.id} value={`worker:${worker.id}`}>{worker.name}{worker.trade ? ` · ${worker.trade}` : ''}</option>)}</optgroup> : null}
              </select>
            </Field>
            <Field label={t('team2.startsOn')}><input type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} /></Field>
            <Field label={t('team2.endsOn')}><input type="date" value={endsOn} min={startsOn || undefined} onChange={(event) => setEndsOn(event.target.value)} /></Field>
            <div className="row tight site-team-actions">
              <button type="button" className="btn ghost small" onClick={() => setAdding(false)}>{t('app.cancel')}</button>
              <button type="button" className="btn small" disabled={!person || busy} onClick={() => void add()}>{t('team2.confirm')}</button>
            </div>
            <ErrorText error={error} />
          </div>
        ) : null}
        {ended.length ? (
          <details className="site-team-ended">
            <summary className="small muted">{t('team2.ended', { n: ended.length })}</summary>
            <ul className="site-team">{ended.map(row)}</ul>
          </details>
        ) : null}
      </div>
    </Panel>
  );
}

/** Spec 099: the sites a person is on, as links (Team and Crew « Chantiers » column). */
export function PersonSites({ sites }: { sites: { projectId: string; code: string; name: string }[] | undefined }) {
  const { t } = useI18n();
  if (!sites?.length) return <span className="faint small">{t('team2.noSite')}</span>;
  return (
    <span className="person-sites">
      {sites.map((site) => <Link key={site.projectId} to="/app/projects/$projectId" params={{ projectId: site.projectId }} className="chip small" title={site.name}>{site.code}</Link>)}
    </span>
  );
}
