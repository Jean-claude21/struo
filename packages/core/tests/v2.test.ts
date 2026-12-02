// Spec 089: what the v2 screens read from the core: a client's country (flag in the tables) and
// each site's planned progress (the mark on its bar).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, createProject, dashboardInsights, listClients, updateClient, type Actor } from '../src/index.ts';
import { createTestCompany, setupDatabase, today, type TestDb } from './helpers.ts';

let db: TestDb;
let owner: Actor;
beforeAll(async () => {
  db = await setupDatabase();
  owner = await createTestCompany(db, 'Struo v2 BTP SARL');
});
afterAll(async () => db.close());

describe('struo v2 (spec 089)', () => {
  it('keeps a client country, upper-cased, and refuses one that is not a code', async () => {
    const client = await createClient(db.app, owner, { name: 'Client à l’étranger', country: 'fr' });
    expect((await listClients(db.app, owner)).find((row) => row.id === client.id)?.country).toBe('FR');
    await updateClient(db.app, owner, client.id, { country: '' });
    expect((await listClients(db.app, owner)).find((row) => row.id === client.id)?.country).toBeNull();
    await expect(updateClient(db.app, owner, client.id, { country: 'France' })).rejects.toBeTruthy();
  });

  it('gives each site the planned share of its time', async () => {
    await createProject(db.app, owner, { code: 'V2-01', name: 'Mi-parcours', status: 'active', startDate: today(-50), endDate: today(50) });
    await createProject(db.app, owner, { code: 'V2-02', name: 'Sans dates', status: 'active' });
    const sites = (await dashboardInsights(db.app, owner)).sites;
    expect(sites.find((site) => site.code === 'V2-01')?.plannedPct).toBe(50);
    expect(sites.find((site) => site.code === 'V2-02')?.plannedPct).toBeNull();
  });
});
