import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  actorFromApiKey, addDocument, addExpense, addMilestone, createApiKey, createInvoice, createPortalLink, createProject,
  getProject, importProjectsCsv, listAlerts, listDocuments, listInvoices, marginBySegment, expenseSummary, portalPostMessage,
  portalValidateMilestone, portalView, receivablesAging, recordPayment, revokeApiKey, revokePortalLink, reviewReport,
  submitReport, financeSummary, operationsSummary, recentActivity, listProjects, listMilestones, gantt, listExpenses,
  marginByProject, complianceByProject, listReports, listIncidents, listPayments, listClients, getSettings, getSubscription,
  getConfiguration, listMembers, fieldSnapshot, listApiKeys, listPortalLinks, listMessages, reportAudioLocation, setReportTranscript, markReportReading, setReportReading, reportReadingContext, grantMcpCompany, actorFromMcpGrant, revokeMcpConnection, listMcpConnections,
  startSubscriptionPayment, settleSubscriptionPayment, listSubscriptionPayments, accountingExport, companyExport, eraseCompany, toMinor, type Actor,
} from '../src/index.ts';
import { addMember, createTestCompany, setupDatabase, today, type TestDb } from './helpers.ts';

let db: TestDb;
let owner: Actor;
beforeAll(async () => {
  db = await setupDatabase();
  owner = await createTestCompany(db);
  // Paid plan: no project limit for these scenarios.
  await db.owner.query(`update org_settings set plan_code = 'pro' where org_id = $1`, [owner.orgId]);
});
afterAll(async () => db.close());

describe('finance (spec 005)', () => {
  it('computes VAT, retention and net in the database, in integers', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Villa R+1', budgetMinor: 50_000_000, status: 'active' });
    const { number } = await createInvoice(db.app, owner, {
      projectId, kind: 'progress', amountMinor: 10_000_000, dueOn: today(30),
    });
    expect(number).toMatch(/^F-\d{4}-0001$/u);
    const [invoice] = await listInvoices(db.app, owner, { projectId });
    expect(invoice).toMatchObject({
      vatMinor: 1_800_000, totalMinor: 11_800_000, retentionMinor: 590_000, netMinor: 11_210_000, balanceMinor: 11_210_000,
    });
    await recordPayment(db.app, owner, { projectId, invoiceId: invoice!.id, amountMinor: 5_000_000, method: 'mobile_money' });
    const [after] = await listInvoices(db.app, owner, { projectId });
    expect(after).toMatchObject({ paidMinor: 5_000_000, balanceMinor: 6_210_000 });
    // An advance carries no retention.
    await createInvoice(db.app, owner, { projectId, kind: 'advance', amountMinor: 1_000_000, dueOn: today(10) });
    const advance = (await listInvoices(db.app, owner, { projectId })).find((row) => row.kind === 'advance');
    expect(advance?.retentionMinor).toBe(0);
  });

  it('ages receivables and raises an overdue alert', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Immeuble R+3', budgetMinor: 80_000_000, status: 'suspended' });
    await createInvoice(db.app, owner, { projectId, kind: 'progress', amountMinor: 16_000_000, issuedOn: today(-90), dueOn: today(-45) });
    const aging = await receivablesAging(db.app, owner);
    expect(aging.d60.count).toBe(1);
    const alerts = await listAlerts(db.app, owner);
    const overdue = alerts.find((alert) => alert.kind === 'invoice_overdue' && alert.projectId === projectId);
    expect(overdue?.severity).toBe('critical');
    const project = await getProject(db.app, owner, projectId);
    expect(project.health).toBe('critical');
    const summary = await financeSummary(db.app, owner);
    expect(summary.overdueMinor).toBeGreaterThan(0);
  });

  it('refuses an accountant-less write from a site lead', async () => {
    const siteLead = await addMember(db, owner.orgId, 'site_lead');
    const { id: projectId } = await createProject(db.app, owner, { name: 'Entrepôt' });
    await expect(createInvoice(db.app, siteLead, { projectId, kind: 'progress', amountMinor: 1, dueOn: today(1) }))
      .rejects.toMatchObject({ code: 'forbidden' });
  });

  it('parses amounts typed by people into minor units', () => {
    expect(toMinor('1 250 000', 'XOF')).toBe(1_250_000);
    expect(toMinor('12,50', 'EUR')).toBe(1250);
    expect(toMinor('12,5', 'XOF')).toBeNull();
    expect(toMinor('abc', 'XOF')).toBeNull();
  });
});

describe('field (spec 004)', () => {
  it('accepts a report twice without duplicating it, and applies progress once validated', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Chantier terrain', status: 'active' });
    const project = await getProject(db.app, owner, projectId);
    const phase = project.phases[2]!;
    const siteLead = await addMember(db, owner.orgId, 'site_lead');
    const report = {
      id: randomUUID(), projectId, phaseId: phase.id, progressPct: 60, note: 'Dalle coulée', takenAt: new Date().toISOString(),
      photos: [{ id: randomUUID(), storageKey: `org/${owner.orgId}/p.jpg`, mediaType: 'image/jpeg', sizeBytes: 1000, takenAt: new Date().toISOString() }],
    };
    expect(await submitReport(db.app, siteLead, report)).toMatchObject({ created: true });
    expect(await submitReport(db.app, siteLead, report)).toMatchObject({ created: false });
    expect((await getProject(db.app, owner, projectId)).phases[2]!.progressPct).toBe(0);
    await reviewReport(db.app, owner, report.id, { decision: 'validated' });
    expect((await getProject(db.app, owner, projectId)).phases[2]!.progressPct).toBe(60);
    await expect(reviewReport(db.app, owner, report.id, { decision: 'rejected' })).rejects.toMatchObject({ code: 'already_reviewed' });
  });
});

describe('documents, planning and expenses (specs 006–008)', () => {
  it('starts every project with its required documents, and alerts on expiry', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Centre de santé', status: 'active' });
    const documents = await listDocuments(db.app, owner, { projectId });
    expect(documents.map((d) => d.title)).toEqual(['Contrat', 'Ordre de service', 'Permis de construire', 'Assurance RC']);
    expect(documents.every((d) => d.status === 'missing')).toBe(true);
    await addDocument(db.app, owner, { projectId, title: 'Assurance RC 2026', status: 'valid', expiresOn: today(-1) });
    const expired = (await listDocuments(db.app, owner, { projectId })).find((d) => d.title === 'Assurance RC 2026');
    expect(expired?.status).toBe('expired');
    const alerts = await listAlerts(db.app, owner);
    expect(alerts.some((a) => a.kind === 'document_expired' && a.projectId === projectId)).toBe(true);
  });

  it('flags late milestones beyond the threshold', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Bureaux', status: 'active' });
    await addMilestone(db.app, owner, { projectId, name: 'Achèvement fondations', plannedOn: today(-20) });
    const alerts = await listAlerts(db.app, owner);
    expect(alerts.find((a) => a.kind === 'milestone_late' && a.projectId === projectId)?.params.days).toBe(20);
  });

  it('computes margins per segment from expenses', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Rénovation', budgetMinor: 10_000_000, status: 'active' });
    await createInvoice(db.app, owner, { projectId, kind: 'final', amountMinor: 1_000_000, dueOn: today(5) });
    await addExpense(db.app, owner, { projectId, category: 'materials', label: 'Ciment', amountMinor: 300_000 });
    const segments = await marginBySegment(db.app, owner);
    expect(segments.length).toBeGreaterThan(0);
  });

  it('sums the expenses page on the server, over every expense (spec 100)', async () => {
    const other = await createTestCompany(db, 'Totaux SARL');
    const { id: projectId } = await createProject(db.app, other, { name: 'Totaux', budgetMinor: 5_000_000, status: 'active' });
    await createInvoice(db.app, other, { projectId, kind: 'final', amountMinor: 2_000_000, dueOn: today(5) });
    await addExpense(db.app, other, { projectId, category: 'materials', label: 'Ciment', supplier: 'Dépôt A', amountMinor: 300_000 });
    await addExpense(db.app, other, { projectId, category: 'materials', label: 'Fer', supplier: 'Dépôt A', amountMinor: 450_000 });
    await addExpense(db.app, other, { projectId, category: 'labour', label: 'Équipe', amountMinor: 250_000 });
    const summary = await expenseSummary(db.app, other);
    expect(summary.spentMinor).toBe(1_000_000);
    expect(summary.byCategory).toEqual({ materials: 750_000, labour: 250_000 });
    expect(summary.categoryPct).toEqual({ materials: 75, labour: 25 });
    expect(summary.bySupplier['Dépôt A']).toBe(750_000);
    expect(Object.values(summary.bySite)).toEqual([1_000_000]);
  });
});

describe('client portal (spec 010)', () => {
  it('shows one project through a token, takes messages and validations, and stops when revoked', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Villa diaspora', status: 'active' });
    const { id: milestoneId } = await addMilestone(db.app, owner, {
      projectId, name: 'Réception fondations', plannedOn: today(1), clientValidation: true,
    });
    const { id: linkId, token } = await createPortalLink(db.app, owner, projectId);
    const view = await portalView(db.app, token);
    expect(view?.project.name).toBe('Villa diaspora');
    expect(view?.company.name).toBe('Bâtiments Exemple SARL');
    await portalPostMessage(db.app, token, 'Bonjour, des photos ?');
    expect((await portalView(db.app, token))?.messages.at(-1)?.body).toBe('Bonjour, des photos ?');
    expect(await portalValidateMilestone(db.app, token, milestoneId, 'Client Exemple')).toBe(true);
    expect(await portalValidateMilestone(db.app, token, milestoneId, 'Client Exemple')).toBe(false);
    expect(await portalView(db.app, 'wrong-token')).toBeNull();
    await revokePortalLink(db.app, owner, linkId);
    expect(await portalView(db.app, token)).toBeNull();
  });

});

describe('MCP keys (spec 011)', () => {
  it('acts as its creator in its company, until revoked', async () => {
    const { id, key } = await createApiKey(db.app, owner, 'Claude');
    const actor = await actorFromApiKey(db.app, key, 'mcp');
    expect(actor).toMatchObject({ orgId: owner.orgId, userId: owner.userId, role: 'owner', door: 'mcp' });
    expect(await actorFromApiKey(db.app, 'struo_sk_wrong', 'mcp')).toBeNull();
    await revokeApiKey(db.app, owner, id);
    expect(await actorFromApiKey(db.app, key, 'mcp')).toBeNull();
  });
});

describe('CSV import (spec 003)', () => {
  it('imports a spreadsheet export, creating types and clients, and reports refused lines', async () => {
    const csv = [
      'N°;Nom;Type;Client;Statut;Budget;Début;Fin;Lieu',
      'X001;Villa test;Résidentiel;M. Exemple;En cours;45 000 000;01/02/2026;31/10/2026;Ville test',
      'X002;Entrepôt test;Commercial;Société Exemple;Achevé;12500000;2025-01-10;2025-09-30;Port',
      ';;;;;;;;',
      'X001;Doublon;;;;;;;',
    ].join('\n');
    const result = await importProjectsCsv(db.app, owner, csv);
    expect(result.created).toBe(2);
    expect(result.errors.map((e) => e.code)).toEqual(['invalid_input', 'code_taken']);
  });
});

describe('every read of the dashboard and pages answers (smoke)', () => {
  it('runs each listing without SQL error', async () => {
    const reads = [
      operationsSummary(db.app, owner), recentActivity(db.app, owner), listProjects(db.app, owner), listMilestones(db.app, owner),
      gantt(db.app, owner), listExpenses(db.app, owner), marginByProject(db.app, owner), complianceByProject(db.app, owner),
      listReports(db.app, owner), listIncidents(db.app, owner), listPayments(db.app, owner), listClients(db.app, owner),
      getSettings(db.app, owner), getSubscription(db.app, owner), getConfiguration(db.app, owner), listMembers(db.app, owner),
      fieldSnapshot(db.app, owner), listApiKeys(db.app, owner), financeSummary(db.app, owner), receivablesAging(db.app, owner),
      listInvoices(db.app, owner), listAlerts(db.app, owner),
    ];
    const results = await Promise.allSettled(reads);
    expect(results.filter((r) => r.status === 'rejected').map((r) => String((r as PromiseRejectedResult).reason))).toEqual([]);
    const { id } = await createProject(db.app, owner, { name: 'Smoke' });
    await expect(Promise.all([listPortalLinks(db.app, owner, id), listMessages(db.app, owner, id), getProject(db.app, owner, id)])).resolves.toBeTruthy();
  });
});

describe('voice notes (spec 015)', () => {
  it('keeps a voice note with its report, then its transcript', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Chantier vocal', status: 'active' });
    const id = randomUUID();
    const result = await submitReport(db.app, owner, {
      id, projectId, takenAt: new Date().toISOString(),
      audio: { storageKey: `org/${owner.orgId}/audio/${id}`, mediaType: 'audio/webm', sizeBytes: 2048 },
    });
    expect(result).toMatchObject({ created: true, hasAudio: true });
    expect(await reportAudioLocation(db.app, owner, id)).toEqual({ storageKey: `org/${owner.orgId}/audio/${id}`, mediaType: 'audio/webm' });
    let [report] = await listReports(db.app, owner, { projectId });
    expect(report).toMatchObject({ hasAudio: true, transcriptStatus: 'pending', transcript: null });
    await setReportTranscript(db.app, { ...owner, door: 'job' }, id, { status: 'done', text: 'Coulage de la dalle terminé.' });
    [report] = await listReports(db.app, owner, { projectId });
    expect(report).toMatchObject({ transcriptStatus: 'done', transcript: 'Coulage de la dalle terminé.' });
    // Another company cannot reach the note.
    const other = await createTestCompany(db, 'Autre entreprise');
    expect(await reportAudioLocation(db.app, other, id)).toBeNull();
  });
});

describe('photo reading (spec 094)', () => {
  it('keeps what Struo read on the photos, as words that never move a figure', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Chantier lu', status: 'active' });
    const id = randomUUID();
    const photoId = randomUUID();
    await submitReport(db.app, owner, {
      id, projectId, takenAt: new Date().toISOString(), note: 'Murs de l’étage montés',
      photos: [{ id: photoId, storageKey: `org/${owner.orgId}/photos/${photoId}`, mediaType: 'image/jpeg', sizeBytes: 1000, takenAt: new Date().toISOString() }],
    });
    let [report] = await listReports(db.app, owner, { projectId });
    expect(report).toMatchObject({ aiReadingStatus: 'none', aiReading: null });
    const job = { ...owner, door: 'job' as const };
    await markReportReading(db.app, job, id);
    expect(await reportReadingContext(db.app, job, id)).toMatchObject({ phase: null, to: null, note: 'Murs de l’étage montés' });
    await setReportReading(db.app, job, id, { status: 'done', model: 'test-model', reading: { seen: 'Les murs de l’étage sont montés.', notSeen: 'La toiture n’est pas visible.', supports: 'partly' } });
    [report] = await listReports(db.app, owner, { projectId });
    expect(report).toMatchObject({ aiReadingStatus: 'done', aiReading: { seen: 'Les murs de l’étage sont montés.', notSeen: 'La toiture n’est pas visible.', supports: 'partly', model: 'test-model' } });
    expect(report!.status).toBe('submitted');
    // Another company can neither read nor write the reading.
    const other = await createTestCompany(db, 'Lecteur étranger');
    await setReportReading(db.app, { ...other, door: 'job' }, id, { status: 'failed' });
    [report] = await listReports(db.app, owner, { projectId });
    expect(report!.aiReadingStatus).toBe('done');
    expect(await reportReadingContext(db.app, { ...other, door: 'job' }, id)).toBeNull();
  });

  it('gives the site lead the latest report of each site and what the office did with it', async () => {
    const { id: projectId } = await createProject(db.app, owner, { name: 'Chantier du jour', status: 'active' });
    const before = (await fieldSnapshot(db.app, owner)).projects.find((project) => project.id === projectId);
    expect(before?.lastReport).toBeNull();
    const id = randomUUID();
    await submitReport(db.app, owner, { id, projectId, takenAt: new Date().toISOString(), note: 'Agglos montés' });
    const after = (await fieldSnapshot(db.app, owner)).projects.find((project) => project.id === projectId);
    expect(after?.lastReport).toMatchObject({ status: 'submitted', reviewNote: null });
  });
});

describe('OAuth MCP clients (spec 016)', () => {
  it('acts in the company chosen at consent, never in another one, until revoked', async () => {
    await grantMcpCompany(db.app, owner.userId, 'client-claude', owner.orgId);
    expect(await actorFromMcpGrant(db.app, owner.userId, 'client-claude')).toMatchObject({ orgId: owner.orgId, role: 'owner', door: 'mcp' });
    expect(await actorFromMcpGrant(db.app, owner.userId, 'unknown-client')).toBeNull();
    // A company the person is not a member of cannot be granted.
    const other = await createTestCompany(db, 'Entreprise tierce');
    await expect(grantMcpCompany(db.app, owner.userId, 'client-claude', other.orgId)).rejects.toMatchObject({ code: 'forbidden' });
    expect((await listMcpConnections(db.app, owner)).map((c) => c.clientId)).toContain('client-claude');
    await revokeMcpConnection(db.app, owner, 'client-claude');
    expect(await actorFromMcpGrant(db.app, owner.userId, 'client-claude')).toBeNull();
  });
});

describe('subscription payments (spec 017)', () => {
  it('prices from the plan, applies the plan once, extends the paid period, and only the platform settles', async () => {
    const company = await createTestCompany(db, 'Entreprise abonnée');
    const siteLead = await addMember(db, company.orgId, 'site_lead');
    await expect(startSubscriptionPayment(db.app, siteLead, { planCode: 'pro', months: 3, provider: 'simulator' })).rejects.toMatchObject({ code: 'forbidden' });
    await expect(startSubscriptionPayment(db.app, company, { planCode: 'free', months: 1, provider: 'simulator' })).rejects.toMatchObject({ code: 'plan_not_payable' });
    const payment = await startSubscriptionPayment(db.app, company, { planCode: 'pro', months: 3, provider: 'simulator' });
    expect(payment).toMatchObject({ amountMinor: 225_000, currencyCode: 'XOF' });
    // The application role cannot mark a payment as paid by itself.
    const raw = await db.app.connect();
    try {
      await raw.query('begin');
      await raw.query(`select set_config('struo.user_id', $1, true)`, [company.userId]);
      await expect(raw.query(`update subscription_payment set status = 'succeeded' where id = $1`, [payment.id])).rejects.toThrow(/permission denied/u);
      await raw.query('rollback');
    } finally {
      raw.release();
    }
    const outcome = { id: payment.id, status: 'succeeded' as const, amountMinor: 225_000, currencyCode: 'XOF' };
    expect(await settleSubscriptionPayment(db.owner, outcome)).toBe('applied');
    expect(await settleSubscriptionPayment(db.owner, outcome)).toBe('ignored');
    const subscription = await getSubscription(db.app, company);
    expect(subscription.plan.code).toBe('pro');
    expect(subscription.paymentDue).toBe(false);
    const days = (new Date(subscription.paidUntil!).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(85);
    expect(days).toBeLessThan(95);
    expect((await listSubscriptionPayments(db.app, company))[0]?.status).toBe('succeeded');
  });
});

describe('exports and erasure (spec 018)', () => {
  it('exports invoices as CSV for the accountant, and the whole company without secrets', async () => {
    const company = await createTestCompany(db, 'Entreprise exportée');
    const { id: projectId } = await createProject(db.app, company, { name: 'Projet « export »; test', status: 'active' });
    await createInvoice(db.app, company, { projectId, kind: 'progress', amountMinor: 1_000_000, dueOn: today(30) });
    const invoices = await accountingExport(db.app, company, 'invoices');
    const lines = invoices.content.slice(1).trim().split(/\r?\n/u);
    expect(invoices.content.codePointAt(0)).toBe(0xfeff);
    expect(lines[0]).toContain('numero;type;statut');
    expect(lines[1]).toContain('"Projet « export »; test"');
    expect(lines[1]).toContain(';1000000;18;180000;1180000;59000;0;1121000;0;1121000');
    await createApiKey(db.app, company, 'Clé secrète');
    const exported = await companyExport(db.app, company);
    expect(exported.tables.project).toHaveLength(1);
    expect(exported.tables.journal!.length).toBeGreaterThan(0);
    expect(JSON.stringify(exported)).not.toMatch(/key_hash|token_hash|secret_enc/u);
    const accountant = await addMember(db, company.orgId, 'accountant');
    await expect(companyExport(db.app, accountant)).rejects.toMatchObject({ code: 'forbidden' });
    expect((await accountingExport(db.app, accountant, 'payments')).filename).toMatch(/^encaissements_/u);
  });

  it('erases a company only for its owner with its exact name, leaving the others untouched', async () => {
    const company = await createTestCompany(db, 'À effacer SARL');
    const neighbour = await createTestCompany(db, 'Voisine SARL');
    await createProject(db.app, company, { name: 'Projet effacé' });
    await createProject(db.app, neighbour, { name: 'Projet gardé' });
    const admin = await addMember(db, company.orgId, 'admin');
    await expect(eraseCompany(db.app, admin, 'À effacer SARL')).rejects.toMatchObject({ code: 'forbidden' });
    await expect(eraseCompany(db.app, company, 'Mauvais nom')).rejects.toMatchObject({ code: 'erase_name_mismatch' });
    expect(await eraseCompany(db.app, company, 'À effacer SARL')).toEqual({ storagePrefix: `org/${company.orgId}/` });
    const left = await db.owner.query('select count(*)::int as n from project where org_id = $1', [company.orgId]);
    expect(left.rows[0].n).toBe(0);
    expect(await listProjects(db.app, neighbour)).toHaveLength(1);
  });
});
