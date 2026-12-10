import { z } from 'zod';
import { asActor, ensure, journal, parse } from './access.ts';
import type { Actor, Db } from './db.ts';
import { DomainError, notFound } from './errors.ts';

/**
 * Spec 099: who is assigned to which site. A member (engineer, site lead, accountant…) or a worker
 * without an account, with optional dates. The site's manager stays on the project; the team is the
 * rest. A site lead who is assigned somewhere sees only those sites in the field app.
 */

export interface TeamMember {
  assignmentId: string | null;
  kind: 'member' | 'worker';
  id: string;
  name: string;
  /** Member: their role in the company. Worker: their trade. */
  detail: string | null;
  manager: boolean;
  startsOn: string | null;
  endsOn: string | null;
  /** The assignment is over (its end date is past). */
  ended: boolean;
}

export async function listProjectTeam(db: Db, actor: Actor, projectId: string): Promise<TeamMember[]> {
  return asActor(db, actor, async (tx) => {
    const project = await tx.query<{ managerId: string | null }>('select manager_id as "managerId" from project where id = $1 and org_id = $2', [projectId, actor.orgId]);
    if (!project.rows[0]) throw notFound();
    const { rows } = await tx.query<TeamMember>(
      `select null::uuid as "assignmentId", 'member' as kind, u.id, u.name, m.role as detail, true as manager,
              null as "startsOn", null as "endsOn", false as ended
         from project p join "user" u on u.id = p.manager_id join member m on m."userId" = u.id and m."organizationId" = p.org_id
        where p.id = $1 and p.org_id = $2
       union all
       select a.id, 'member', u.id, u.name, m.role, false,
              to_char(a.starts_on, 'YYYY-MM-DD'), to_char(a.ends_on, 'YYYY-MM-DD'), coalesce(a.ends_on < current_date, false)
         from project_assignment a join "user" u on u.id = a.user_id join member m on m."userId" = u.id and m."organizationId" = a.org_id
        where a.project_id = $1 and a.org_id = $2 and a.user_id is distinct from (select manager_id from project where id = $1)
       union all
       select a.id, 'worker', w.id::text, w.name, w.trade, false,
              to_char(a.starts_on, 'YYYY-MM-DD'), to_char(a.ends_on, 'YYYY-MM-DD'), coalesce(a.ends_on < current_date, false)
         from project_assignment a join worker w on w.id = a.worker_id
        where a.project_id = $1 and a.org_id = $2
        order by manager desc, ended, kind, name`,
      [projectId, actor.orgId],
    );
    return rows;
  });
}

const assignInput = z.object({
  projectId: z.string().uuid(),
  userId: z.string().min(1).nullable().optional(),
  workerId: z.string().uuid().nullable().optional(),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).nullable().optional(),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u).nullable().optional(),
});

/** Assigns a member or a worker to a site (or changes the dates of their assignment). */
export async function assignToProject(db: Db, actor: Actor, input: unknown): Promise<{ id: string }> {
  ensure(actor, 'projects.write');
  const data = parse(assignInput, input);
  if (Boolean(data.userId) === Boolean(data.workerId)) throw new DomainError('invalid_input', 422, { field: 'person', detail: '' });
  if (data.startsOn && data.endsOn && data.endsOn < data.startsOn) throw new DomainError('invalid_input', 422, { field: 'endsOn', detail: '' });
  return asActor(db, actor, async (tx) => {
    const project = await tx.query('select 1 from project where id = $1 and org_id = $2', [data.projectId, actor.orgId]);
    if (!project.rows[0]) throw notFound();
    const person = data.userId
      ? await tx.query('select 1 from member where "organizationId" = $1 and "userId" = $2', [actor.orgId, data.userId])
      : await tx.query('select 1 from worker where org_id = $1 and id = $2', [actor.orgId, data.workerId]);
    if (!person.rows[0]) throw new DomainError('invalid_input', 422, { field: 'person', detail: '' });
    const { rows } = await tx.query<{ id: string }>(
      `insert into project_assignment (org_id, project_id, user_id, worker_id, starts_on, ends_on, created_by)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (project_id, ${data.userId ? 'user_id' : 'worker_id'}) do update set starts_on = excluded.starts_on, ends_on = excluded.ends_on
       returning id`,
      [actor.orgId, data.projectId, data.userId ?? null, data.workerId ?? null, data.startsOn ?? null, data.endsOn ?? null, actor.userId],
    );
    await journal(tx, actor, 'project.assign', data.projectId, null, { userId: data.userId ?? null, workerId: data.workerId ?? null, startsOn: data.startsOn ?? null, endsOn: data.endsOn ?? null });
    return { id: rows[0]!.id };
  });
}

export async function unassignFromProject(db: Db, actor: Actor, assignmentId: string): Promise<void> {
  ensure(actor, 'projects.write');
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query<{ projectId: string; userId: string | null; workerId: string | null }>(
      `delete from project_assignment where id = $1 and org_id = $2 returning project_id as "projectId", user_id as "userId", worker_id as "workerId"`,
      [assignmentId, actor.orgId]);
    if (!rows[0]) throw notFound();
    await journal(tx, actor, 'project.unassign', rows[0].projectId, { userId: rows[0].userId, workerId: rows[0].workerId }, null);
  });
}

export interface PersonSites { [personId: string]: { projectId: string; code: string; name: string }[] }

/**
 * The sites each person is on today (assignment not ended, site not archived nor done), for the
 * « Chantiers » column of Team and Crew. Members also count the sites they manage.
 */
export async function sitesByPerson(db: Db, actor: Actor): Promise<{ members: PersonSites; workers: PersonSites }> {
  return asActor(db, actor, async (tx) => {
    const { rows } = await tx.query<{ kind: 'member' | 'worker'; personId: string; projectId: string; code: string; name: string }>(
      `select 'member' as kind, p.manager_id as "personId", p.id as "projectId", p.code, p.name
         from project p where p.org_id = $1 and p.manager_id is not null and p.archived_at is null and p.status <> 'done'
       union
       select case when a.user_id is not null then 'member' else 'worker' end, coalesce(a.user_id, a.worker_id::text), p.id, p.code, p.name
         from project_assignment a join project p on p.id = a.project_id
        where a.org_id = $1 and p.archived_at is null and p.status <> 'done' and (a.ends_on is null or a.ends_on >= current_date)
        order by 4`,
      [actor.orgId],
    );
    const out = { members: {} as PersonSites, workers: {} as PersonSites };
    for (const row of rows) (out[row.kind === 'member' ? 'members' : 'workers'][row.personId] ??= []).push({ projectId: row.projectId, code: row.code, name: row.name });
    return out;
  });
}
