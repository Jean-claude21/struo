import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assignToProject, createProject, fieldSnapshot, listProjectTeam, saveWorker, sitesByPerson, unassignFromProject, type Actor,
} from '../src/index.ts';
import { addMember, createTestCompany, setupDatabase, today, type TestDb } from './helpers.ts';

let db: TestDb;
let owner: Actor;
let engineer: Actor;
let lead: Actor;
let accountant: Actor;
let other: Actor;
let siteA: string;
let siteB: string;
let mason: string;
beforeAll(async () => {
  db = await setupDatabase();
  owner = await createTestCompany(db, 'Equipes BTP');
  await db.owner.query(`update org_settings set plan_code = 'pro' where org_id = $1`, [owner.orgId]);
  engineer = await addMember(db, owner.orgId, 'engineer');
  lead = await addMember(db, owner.orgId, 'site_lead');
  accountant = await addMember(db, owner.orgId, 'accountant');
  other = await createTestCompany(db, 'Autre Equipe');
  siteA = (await createProject(db.app, owner, { name: 'Chantier A', status: 'active', managerId: engineer.userId })).id;
  siteB = (await createProject(db.app, owner, { name: 'Chantier B', status: 'active' })).id;
  mason = (await saveWorker(db.app, owner, null, { name: 'Maçon Test', trade: 'Maçon' })).id;
});
afterAll(async () => db.close());

describe('who is on which site (spec 099)', () => {
  it('a site lead assigned nowhere sees every open site; once assigned, only theirs', async () => {
    expect((await fieldSnapshot(db.app, lead)).projects.map((p) => p.id).sort()).toEqual([siteA, siteB].sort());
    await assignToProject(db.app, owner, { projectId: siteB, userId: lead.userId, startsOn: today(-3) });
    expect((await fieldSnapshot(db.app, lead)).projects.map((p) => p.id)).toEqual([siteB]);
    // The owner still sees everything in the field app.
    expect((await fieldSnapshot(db.app, owner)).projects.length).toBe(2);
  });

  it('lists the team: manager first, then members and workers with their dates', async () => {
    await assignToProject(db.app, engineer, { projectId: siteA, workerId: mason, endsOn: today(30) });
    await assignToProject(db.app, owner, { projectId: siteA, userId: lead.userId });
    const team = await listProjectTeam(db.app, owner, siteA);
    expect(team[0]).toMatchObject({ kind: 'member', id: engineer.userId, manager: true });
    expect(team.map((row) => row.kind)).toEqual(['member', 'member', 'worker']);
    expect(team.find((row) => row.kind === 'worker')).toMatchObject({ name: 'Maçon Test', detail: 'Maçon', endsOn: today(30), ended: false });
    // Before anyone was ticked, the field app starts from the assigned workers.
    expect((await fieldSnapshot(db.app, lead)).projects.find((p) => p.id === siteA)?.lastCrew).toEqual([mason]);
  });

  it('gives each person their sites, and forgets an ended assignment', async () => {
    const sites = await sitesByPerson(db.app, accountant);
    expect(sites.members[lead.userId]!.map((s) => s.projectId).sort()).toEqual([siteA, siteB].sort());
    expect(sites.members[engineer.userId]!.map((s) => s.projectId)).toEqual([siteA]);
    expect(sites.workers[mason]!.map((s) => s.projectId)).toEqual([siteA]);
    await assignToProject(db.app, owner, { projectId: siteB, userId: lead.userId, startsOn: today(-10), endsOn: today(-1) });
    expect((await sitesByPerson(db.app, owner)).members[lead.userId]!.map((s) => s.projectId)).toEqual([siteA]);
  });

  it('refuses what it should', async () => {
    await expect(assignToProject(db.app, accountant, { projectId: siteA, workerId: mason })).rejects.toMatchObject({ status: 403 });
    await expect(assignToProject(db.app, owner, { projectId: siteA, userId: other.userId })).rejects.toMatchObject({ code: 'invalid_input' });
    await expect(assignToProject(db.app, owner, { projectId: siteA, workerId: mason, startsOn: today(5), endsOn: today(1) })).rejects.toMatchObject({ code: 'invalid_input' });
    await expect(listProjectTeam(db.app, other, siteA)).rejects.toMatchObject({ status: 404 });
    const team = await listProjectTeam(db.app, owner, siteA);
    const worker = team.find((row) => row.kind === 'worker')!;
    await expect(unassignFromProject(db.app, other, worker.assignmentId!)).rejects.toMatchObject({ status: 404 });
    await unassignFromProject(db.app, owner, worker.assignmentId!);
    expect((await listProjectTeam(db.app, owner, siteA)).some((row) => row.kind === 'worker')).toBe(false);
  });
});
