import { z } from 'zod';
import { asActor, ensure, journal, parse } from './access.ts';
import type { Actor, Db } from './db.ts';
import { DomainError, notFound } from './errors.ts';
import { recordAttendance } from './crew.ts';

export const INCIDENT_KINDS = ['material_delay', 'weather', 'defect', 'accident', 'equipment', 'other'] as const;
export const PRIORITIES = ['critical', 'important', 'info'] as const;

/** What the field app keeps on the device to work offline: the open sites and their phases. */
export async function fieldSnapshot(db: Db, actor: Actor) {
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query(
      `select p.id, p.code, p.name, p.location, p.status, pp.progress_pct as "progressPct", p.latitude, p.longitude,
              coalesce((select json_agg(json_build_object('id', ph.id, 'name', ph.name, 'progressPct', ph.progress_pct)
                                        order by ph.position)
                          from project_phase ph where ph.project_id = p.id), '[]') as phases,
              -- Spec 047: the crew of the last day someone was ticked here, to start from.
              -- Spec 099: before anyone was ticked, the workers assigned to the site.
              coalesce((select json_agg(a.worker_id) from worker_attendance a where a.project_id = p.id
                          and a.day = (select max(b.day) from worker_attendance b where b.project_id = p.id)),
                       (select json_agg(x.worker_id) from project_assignment x where x.project_id = p.id and x.worker_id is not null
                          and (x.ends_on is null or x.ends_on >= current_date)), '[]') as "lastCrew",
              -- Spec 094: the site's latest report, so the site lead sees what is done today and what the office said.
              (select json_build_object('id', r.id, 'takenAt', r.taken_at, 'status', r.status, 'reviewNote', r.review_note,
                                        'phaseName', (select ph.name from project_phase ph where ph.id = r.phase_id))
                 from site_report r where r.project_id = p.id order by r.taken_at desc limit 1) as "lastReport"
         from project p join project_progress pp on pp.project_id = p.id
        where p.org_id = $1 and p.archived_at is null and p.status in ('active', 'pending', 'suspended')
          -- Spec 099: a site lead assigned to some sites sees those (and the ones they manage); one
          -- assigned nowhere still sees every open site.
          and ($2 <> 'site_lead'
               or not exists (select 1 from project_assignment x where x.org_id = $1 and x.user_id = $3 and (x.ends_on is null or x.ends_on >= current_date))
               or p.manager_id = $3
               or exists (select 1 from project_assignment x where x.project_id = p.id and x.user_id = $3 and (x.ends_on is null or x.ends_on >= current_date)))
        order by case p.status when 'active' then 0 else 1 end, p.code`,
      [actor.orgId, actor.role, actor.userId],
    );
    const workers = await tx.query<{ id: string; name: string; trade: string | null }>(
      'select id, name, trade from worker where org_id = $1 and active order by name', [actor.orgId]);
    const tasks = await tx.query<{ id: string; projectId: string; title: string; dueOn: string | null; status: string; priority: string }>(
      `select t.id, t.project_id as "projectId", t.title, to_char(t.due_on, 'YYYY-MM-DD') as "dueOn", t.status, t.priority
         from project_task t join project p on p.id = t.project_id
        where t.org_id = $1 and t.assignee_id = $2 and t.status <> 'done' and p.archived_at is null
        order by t.due_on nulls last limit 50`, [actor.orgId, actor.userId]);
    return {
      at: new Date().toISOString(),
      projects: rows as {
        id: string; code: string; name: string; location: string | null; status: string; progressPct: number;
        latitude: number | null; longitude: number | null; phases: { id: string; name: string; progressPct: number }[]; lastCrew: string[];
        lastReport: { id: string; takenAt: string; status: 'submitted' | 'validated' | 'rejected'; reviewNote: string | null; phaseName: string | null } | null;
      }[],
      workers: workers.rows,
      tasks: tasks.rows,
    };
  });
}

const photoInput = z.object({
  id: z.string().uuid(),
  storageKey: z.string().min(1).max(300),
  mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  sizeBytes: z.number().int().positive().max(15 * 1024 * 1024),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  takenAt: z.string().datetime({ offset: true }),
});

const reportInput = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  phaseId: z.string().uuid().nullable().optional(),
  progressPct: z.number().int().min(0).max(100).nullable().optional(),
  note: z.string().trim().max(4000).nullable().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  takenAt: z.string().datetime({ offset: true }),
  photos: z.array(photoInput).max(20).default([]),
  /** Spec 047: the workers present on the site that day. */
  workerIds: z.array(z.string().uuid()).max(300).optional(),
  audio: z
    .object({
      storageKey: z.string().min(1).max(300),
      mediaType: z.string().regex(/^audio\/[a-z0-9.+-]+$/u),
      sizeBytes: z.number().int().positive().max(25 * 1024 * 1024),
    })
    .nullable()
    .optional(),
});

/**
 * Receives a report written on the device. Its id is the idempotency key: sending it again (the
 * network dropped after the server saved it) changes nothing and answers `created: false`.
 */
export async function submitReport(db: Db, actor: Actor, input: unknown): Promise<{ id: string; created: boolean; hasAudio: boolean }> {
  ensure(actor, 'field.report');
  const data = parse(reportInput, input);
  if (data.progressPct != null && !data.phaseId) throw new DomainError('phase_required', 422);
  return asActor(db, actor, async (tx) => {
    const project = await tx.query('select 1 from project where id = $1 and org_id = $2', [data.projectId, actor.orgId]);
    if (!project.rowCount) throw notFound();
    const inserted = await tx.query(
      `insert into site_report (id, org_id, project_id, phase_id, author_id, progress_pct, note, latitude, longitude, taken_at,
                                audio_key, audio_media_type, audio_size_bytes, transcript_status)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) on conflict (id) do nothing`,
      [data.id, actor.orgId, data.projectId, data.phaseId ?? null, actor.userId, data.progressPct ?? null,
        data.note || null, data.latitude ?? null, data.longitude ?? null, data.takenAt,
        data.audio?.storageKey ?? null, data.audio?.mediaType ?? null, data.audio?.sizeBytes ?? null,
        data.audio ? 'pending' : 'none'],
    );
    for (const photo of data.photos) {
      await tx.query(
        `insert into report_photo (id, org_id, report_id, storage_key, media_type, size_bytes, latitude, longitude, taken_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict (id) do nothing`,
        [photo.id, actor.orgId, data.id, photo.storageKey, photo.mediaType, photo.sizeBytes,
          photo.latitude ?? null, photo.longitude ?? null, photo.takenAt],
      );
    }
    const created = inserted.rowCount === 1;
    if (created && data.workerIds?.length) {
      // The day of the report, in the company's time zone.
      const { rows } = await tx.query<{ day: string }>(
        `select to_char(($1::timestamptz at time zone coalesce(s.time_zone, 'UTC'))::date, 'YYYY-MM-DD') as day from org_settings s where s.org_id = $2`,
        [data.takenAt, actor.orgId]);
      await recordAttendance(db, actor, { projectId: data.projectId, day: rows[0]?.day ?? data.takenAt.slice(0, 10), workerIds: data.workerIds, reportId: data.id }, tx);
    }
    if (created) await journal(tx, actor, 'report.submit', data.id, null, { ...data, photos: data.photos.length, audio: Boolean(data.audio), workerIds: data.workerIds?.length ?? 0 });
    return { id: data.id, created, hasAudio: created && Boolean(data.audio) };
  });
}

const incidentInput = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  reportId: z.string().uuid().nullable().optional(),
  kind: z.enum(INCIDENT_KINDS),
  priority: z.enum(PRIORITIES),
  description: z.string().trim().min(1).max(4000),
});

export async function reportIncident(db: Db, actor: Actor, input: unknown): Promise<{ id: string; created: boolean }> {
  ensure(actor, 'field.report');
  const data = parse(incidentInput, input);
  return asActor(db, actor, async (tx) => {
    const inserted = await tx.query(
      `insert into incident (id, org_id, project_id, report_id, kind, priority, description, created_by)
       select $1, $2, $3, $4, $5, $6, $7, $8 where exists (select 1 from project where id = $3 and org_id = $2)
       on conflict (id) do nothing`,
      [data.id, actor.orgId, data.projectId, data.reportId ?? null, data.kind, data.priority, data.description, actor.userId],
    );
    const created = inserted.rowCount === 1;
    if (created) {
      await journal(tx, actor, 'incident.report', data.id, null, data);
      // Spec 048: an incident is cleared by a task, given to the site's manager, due by its priority.
      await tx.query(
        `insert into project_task (org_id, project_id, title, assignee_id, due_on, priority, incident_id, created_by)
         select $1, p.id, left($3, 200), p.manager_id, current_date + $4::int, $5, $6, $7 from project p where p.id = $2 and p.org_id = $1`,
        [actor.orgId, data.projectId, data.description, data.priority === 'critical' ? 1 : data.priority === 'important' ? 3 : 7,
          data.priority === 'critical' ? 'urgent' : data.priority === 'important' ? 'normal' : 'low', data.id, actor.userId]);
    }
    return { id: data.id, created };
  });
}

export interface ReportRow {
  id: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  phaseId: string | null;
  phaseName: string | null;
  /** The phase's current (validated) progress, to show the step a report proposes. */
  phaseProgressPct: number | null;
  reviewedAt: string | null;
  authorId: string;
  authorName: string;
  progressPct: number | null;
  note: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Metres between where the report was taken and the site's recorded position (null when either is unknown). */
  distanceM: number | null;
  /** Whether the site has a recorded position at all. */
  sitePlaced: boolean;
  takenAt: string;
  status: 'submitted' | 'validated' | 'rejected';
  reviewNote: string | null;
  hasAudio: boolean;
  transcript: string | null;
  transcriptStatus: 'none' | 'pending' | 'done' | 'failed';
  /** Spec 094: what Struo read on the photos (null until read, or without a reader). */
  aiReading: (PhotoReading & { model: string; readAt: string }) | null;
  aiReadingStatus: 'none' | 'pending' | 'done' | 'failed';
  photos: { id: string; takenAt: string }[];
}

export async function listReports(
  db: Db,
  actor: Actor,
  filters: { projectId?: string; status?: string; limit?: number } = {},
): Promise<ReportRow[]> {
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query<ReportRow>(
      `select r.id, r.project_id as "projectId", p.code as "projectCode", p.name as "projectName", ph.name as "phaseName",
              ph.progress_pct as "phaseProgressPct", r.phase_id as "phaseId", u.name as "authorName", r.author_id as "authorId", r.reviewed_at as "reviewedAt",
              r.progress_pct as "progressPct", r.note, r.latitude, r.longitude, r.taken_at as "takenAt", r.status,
              (p.latitude is not null and p.longitude is not null) as "sitePlaced",
              case when r.latitude is null or r.longitude is null or p.latitude is null or p.longitude is null then null
                   else round(2 * 6371000 * asin(least(1, sqrt(
                     power(sin(radians(r.latitude - p.latitude) / 2), 2)
                     + cos(radians(p.latitude)) * cos(radians(r.latitude)) * power(sin(radians(r.longitude - p.longitude) / 2), 2)))))::int end as "distanceM",
              r.review_note as "reviewNote", r.audio_key is not null as "hasAudio", r.transcript,
              r.transcript_status as "transcriptStatus",
              r.ai_reading as "aiReading", r.ai_reading_status as "aiReadingStatus",
              coalesce((select json_agg(json_build_object('id', f.id, 'takenAt', f.taken_at) order by f.taken_at)
                          from report_photo f where f.report_id = r.id), '[]') as photos
         from site_report r join project p on p.id = r.project_id
         join "user" u on u.id = r.author_id
         left join project_phase ph on ph.id = r.phase_id
        where r.org_id = $1 and ($2::uuid is null or r.project_id = $2) and ($3::text is null or r.status = $3)
        order by r.taken_at desc limit $4`,
      [actor.orgId, filters.projectId || null, filters.status || null, Math.min(filters.limit ?? 50, 200)],
    );
    return rows;
  });
}

/**
 * The engineer validates or rejects a report. A validated report with a progress applies it to its
 * phase (the field's word becomes the project's figure only once reviewed).
 */
export async function reviewReport(
  db: Db,
  actor: Actor,
  id: string,
  input: unknown,
): Promise<void> {
  ensure(actor, 'field.review');
  const data = parse(z.object({ decision: z.enum(['validated', 'rejected']), note: z.string().trim().max(1000).nullable().optional() }), input);
  await asActor(db, actor, async (tx) => {
    const { rows } = await tx.query<{ status: string; phase_id: string | null; progress_pct: number | null }>(
      'select status, phase_id, progress_pct from site_report where id = $1 and org_id = $2 for update',
      [id, actor.orgId],
    );
    const report = rows[0];
    if (!report) throw notFound();
    if (report.status !== 'submitted') throw new DomainError('already_reviewed', 409);
    await tx.query(
      `update site_report set status = $3, reviewed_by = $4, reviewed_at = now(), review_note = $5 where id = $1 and org_id = $2`,
      [id, actor.orgId, data.decision, actor.userId, data.note ?? null],
    );
    if (data.decision === 'validated' && report.phase_id && report.progress_pct != null) {
      const before = (await tx.query('select progress_pct from project_phase where id = $1', [report.phase_id])).rows[0];
      await tx.query('update project_phase set progress_pct = $2, updated_at = now() where id = $1', [report.phase_id, report.progress_pct]);
      await journal(tx, actor, 'phase.progress', report.phase_id, before, { progressPct: report.progress_pct, report: id });
    }
    await journal(tx, actor, 'report.review', id, { status: report.status }, data);
  });
}

export async function listIncidents(db: Db, actor: Actor, filters: { projectId?: string; status?: string } = {}) {
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query(
      `select i.id, i.project_id as "projectId", p.code as "projectCode", p.name as "projectName", i.kind, i.priority, i.description, i.status,
              u.name as "authorName", i.created_at as "createdAt", i.resolved_at as "resolvedAt", i.decision, i.action,
              i.assignee_id as "assigneeId", a.name as "assigneeName", i.due_on as "dueOn", i.impact_days as "impactDays",
              i.resolution_note as "resolutionNote", i.report_id as "reportId"
         from incident i join project p on p.id = i.project_id join "user" u on u.id = i.created_by
         left join "user" a on a.id = i.assignee_id
        where i.org_id = $1 and ($2::uuid is null or i.project_id = $2) and ($3::text is null or i.status = $3)
        order by case i.status when 'open' then 0 when 'in_progress' then 1 else 2 end, case i.priority when 'critical' then 0 when 'important' then 1 else 2 end, i.created_at desc
        limit 200`,
      [actor.orgId, filters.projectId || null, filters.status || null],
    );
    return rows as {
      id: string; projectId: string; projectName: string; kind: string; priority: string; description: string;
      status: string; authorName: string; createdAt: string; resolvedAt: string | null; projectCode: string;
      decision: string | null; action: string | null; assigneeId: string | null; assigneeName: string | null;
      dueOn: string | null; impactDays: number | null; resolutionNote: string | null; reportId: string | null;
    }[];
  });
}

export async function resolveIncident(db: Db, actor: Actor, id: string): Promise<void> {
  ensure(actor, 'field.review');
  await asActor(db, actor, async (tx) => {
    const { rowCount } = await tx.query(
      `update incident set status = 'resolved', resolved_at = now() where id = $1 and org_id = $2 and status = 'open'`,
      [id, actor.orgId],
    );
    if (!rowCount) throw notFound();
    await journal(tx, actor, 'incident.resolve', id, { status: 'open' }, { status: 'resolved' });
  });
}

/** Where a photo is stored, if the actor's company owns it. */
export async function photoLocation(db: Db, actor: Actor, photoId: string) {
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query<{ storageKey: string; mediaType: string }>(
      'select storage_key as "storageKey", media_type as "mediaType" from report_photo where id = $1 and org_id = $2',
      [photoId, actor.orgId],
    );
    return rows[0] ?? null;
  });
}

/** Where a report's voice note is stored, if the actor's company owns it. */
export async function reportAudioLocation(db: Db, actor: Actor, reportId: string) {
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query<{ storageKey: string; mediaType: string }>(
      `select audio_key as "storageKey", audio_media_type as "mediaType" from site_report
        where id = $1 and org_id = $2 and audio_key is not null`,
      [reportId, actor.orgId],
    );
    return rows[0] ?? null;
  });
}

/** Records the transcription of a voice note (done by the job, as the report's author). */
export async function setReportTranscript(
  db: Db,
  actor: Pick<Actor, 'userId' | 'orgId' | 'door'>,
  reportId: string,
  outcome: { status: 'done' | 'failed'; text?: string },
): Promise<void> {
  await asActor(db, actor as Actor, async (tx) => {
    await tx.query(
      `update site_report set transcript = $3, transcript_status = $4 where id = $1 and org_id = $2`,
      [reportId, actor.orgId, outcome.text?.slice(0, 20000) ?? null, outcome.status],
    );
    await journal(tx, actor, 'report.transcript', reportId, null, { status: outcome.status });
  });
}

/** What Struo read on a report's photos (spec 094). Words only: it never moves a figure. */
export interface PhotoReading {
  seen: string;
  notSeen: string | null;
  supports: 'yes' | 'partly' | 'no' | 'unknown';
}

/** A report with photos waits for its reading when a reader is configured. */
export async function markReportReading(db: Db, actor: Pick<Actor, 'userId' | 'orgId' | 'door'>, reportId: string): Promise<void> {
  await asActor(db, actor as Actor, async (tx) => {
    await tx.query(`update site_report set ai_reading_status = 'pending' where id = $1 and org_id = $2 and ai_reading_status = 'none'`, [reportId, actor.orgId]);
  });
}

/** What the reader needs to know about a report: its phase, the validated and proposed progress, its note. */
export async function reportReadingContext(db: Db, actor: Pick<Actor, 'userId' | 'orgId' | 'door'>, reportId: string) {
  return asActor(db, actor as Actor, async (tx) => {
    const { rows } = await tx.query<{ phase: string | null; from: number | null; to: number | null; note: string | null }>(
      `select ph.name as phase, ph.progress_pct as "from", r.progress_pct as "to", coalesce(r.note, r.transcript) as note
         from site_report r left join project_phase ph on ph.id = r.phase_id where r.id = $1 and r.org_id = $2`,
      [reportId, actor.orgId]);
    return rows[0] ?? null;
  });
}

/** Keeps the reading of a report's photos, or notes that it failed. */
export async function setReportReading(
  db: Db,
  actor: Pick<Actor, 'userId' | 'orgId' | 'door'>,
  reportId: string,
  outcome: { status: 'done'; reading: PhotoReading; model: string } | { status: 'failed' },
): Promise<void> {
  const reading = outcome.status === 'done' ? {
    seen: outcome.reading.seen.slice(0, 600),
    notSeen: outcome.reading.notSeen?.slice(0, 600) ?? null,
    supports: ['yes', 'partly', 'no', 'unknown'].includes(outcome.reading.supports) ? outcome.reading.supports : 'unknown',
    model: outcome.model, readAt: new Date().toISOString(),
  } : null;
  await asActor(db, actor as Actor, async (tx) => {
    await tx.query(
      `update site_report set ai_reading = $3, ai_reading_status = $4 where id = $1 and org_id = $2`,
      [reportId, actor.orgId, reading, outcome.status],
    );
    await journal(tx, actor, 'report.reading', reportId, null, { status: outcome.status });
  });
}

const incidentPatch = z.object({
  status: z.enum(['open', 'in_progress', 'resolved']).optional(),
  priority: z.enum(PRIORITIES).optional(),
  decision: z.string().trim().max(200).nullable().optional(),
  action: z.string().trim().max(1000).nullable().optional(),
  assigneeId: z.string().max(64).nullable().optional(),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).nullable().optional(),
  impactDays: z.number().int().min(0).max(365).nullable().optional(),
  resolutionNote: z.string().trim().max(2000).nullable().optional(),
});

/** The engineer follows an incident: decision, who acts, by when, its impact, then its resolution. */
export async function updateIncident(db: Db, actor: Actor, id: string, input: unknown): Promise<void> {
  ensure(actor, 'field.review');
  const data = parse(incidentPatch, input);
  const columns: Record<string, string> = {
    status: 'status', priority: 'priority', decision: 'decision', action: 'action', assigneeId: 'assignee_id', dueOn: 'due_on',
    impactDays: 'impact_days', resolutionNote: 'resolution_note',
  };
  const entries = Object.entries(data).filter(([, value]) => value !== undefined);
  await asActor(db, actor, async (tx) => {
    const before = (await tx.query('select * from incident where id = $1 and org_id = $2 for update', [id, actor.orgId])).rows[0];
    if (!before) throw notFound();
    if (data.assigneeId) {
      const member = await tx.query('select 1 from member where "organizationId" = $1 and "userId" = $2', [actor.orgId, data.assigneeId]);
      if (!member.rowCount) throw new DomainError('invalid_input', 422, { field: 'assigneeId', detail: '' });
    }
    if (entries.length) {
      const sets = entries.map(([key], index) => `${columns[key]} = $${index + 3}`);
      if (data.status === 'resolved') sets.push('resolved_at = now()');
      else if (data.status) sets.push('resolved_at = null');
      await tx.query(`update incident set ${sets.join(', ')} where id = $1 and org_id = $2`, [id, actor.orgId, ...entries.map(([, value]) => value)]);
      // Spec 048: the incident's task follows who acts, by when, and whether it is cleared.
      await tx.query(
        `update project_task t set assignee_id = i.assignee_id, due_on = coalesce(i.due_on, t.due_on),
                status = case i.status when 'resolved' then 'done' when 'in_progress' then 'doing' else 'todo' end,
                done_at = case when i.status = 'resolved' then coalesce(t.done_at, now()) else null end
           from incident i where i.id = $1 and i.org_id = $2 and t.incident_id = i.id`, [id, actor.orgId]);
    }
    await journal(tx, actor, 'incident.update', id, before, data);
  });
}
