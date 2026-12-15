// Try Struo without an account (spec 042, shared since spec 103). One copy of the demo company is
// prepared in advance and every visitor opens the same one, read-only: they move between the roles
// (manager, engineer, site lead, accountant, client) without typing anything. Nothing leaves a demo
// company (no e-mail, no WhatsApp), its assistant has a tiny budget, and the copy is made again
// every day and at every new version.
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { hashPassword } from 'better-auth/crypto';
import { DomainError } from '@struo/core';
import { DEMO_NAME, seedDemoCompany } from '../../scripts/demo-company.ts';
import { reportError } from './monitor.server.ts';
import type { Runtime } from './runtime.server.ts';

export const DEMO_ROLES = ['owner', 'engineer', 'site_lead', 'accountant', 'client'] as const;
export type DemoRole = (typeof DEMO_ROLES)[number];
const LOCK = 727102;
/** The assistant's budget in a demo copy, in US cents: a few questions, no more. */
const AI_BUDGET_CENTS = 30;

interface Account { key: string; role: string; email: string; id: string }
interface SandboxRow { org_id: string; accounts: Account[]; password_enc: string; portal_token: string | null; expires_at: string | null }

/** Where the demo photos live: next to the server in the image, in the repository in development. */
function assetsDir(): string | null {
  const candidates = [process.env.DEMO_ASSETS_DIR, path.resolve('demo-assets'), path.resolve('apps/web/scripts/demo'), path.resolve('scripts/demo'), path.resolve('../scripts/demo')];
  return candidates.find((candidate): candidate is string => Boolean(candidate) && existsSync(path.join(candidate!, 'photos'))) ?? null;
}

export function demoAvailable(rt: Runtime): boolean {
  return rt.env.DEMO_ENABLED && assetsDir() !== null;
}

async function createSandbox(rt: Runtime): Promise<string> {
  const dir = assetsDir();
  if (!dir) throw new DomainError('demo_unavailable', 409);
  const tag = randomUUID().slice(0, 8);
  const password = `demo-${randomBytes(18).toString('base64url')}`;
  const result = await seedDemoCompany(
    { owner: rt.owner, app: rt.db, storage: rt.storage, assetsDir: dir, passwordHash: await hashPassword(password), baseUrl: rt.env.APP_BASE_URL, seal: (token) => rt.secrets.seal(token) },
    { name: DEMO_NAME, email: (key) => `${key}.${tag}@demo.struo.test`, replaceExisting: false },
  );
  await rt.owner.query('update org_settings set is_demo = true, ai_policy = $2, ai_budget_cents = $3 where org_id = $1', [result.orgId, 'company', AI_BUDGET_CENTS]);
  const accounts: Account[] = result.users.map((user) => ({ key: user.key, role: user.role, email: user.email, id: user.id }));
  const portal = result.portals.find((item) => !item.requireCode)?.token ?? null;
  await rt.owner.query('insert into demo_sandbox (org_id, accounts, password_enc, portal_token, version) values ($1, $2, $3, $4, $5)',
    [result.orgId, JSON.stringify(accounts), rt.secrets.seal(password), portal, rt.env.APP_VERSION || null]);
  return result.orgId;
}

async function deleteSandbox(rt: Runtime, row: Pick<SandboxRow, 'org_id' | 'accounts'>): Promise<void> {
  await rt.owner.query('delete from organization where id = $1', [row.org_id]);
  await rt.owner.query('delete from "user" where id = any($1)', [row.accounts.map((account) => account.id)]);
}

/** How long the shared copy lives before a fresh one replaces it (its dates stay « today »). */
const FRESH_HOURS = 24;
/** An older copy stays an hour after its replacement, so visitors inside it are not cut off. */
const GRACE_HOURS = 1;

const CURRENT = `select org_id, accounts, password_enc, portal_token, expires_at from demo_sandbox
  where status = 'ready' and version is not distinct from $1 and created_at > now() - make_interval(hours => $2)
  order by created_at desc limit 1`;

/**
 * Spec 103: one shared copy that every visitor opens, read-only (see `ensure`). It is made again
 * after a day or a new version; older copies (and the per-visitor copies of before) are deleted.
 * One instance at a time; when another instance is already making it, this one returns.
 */
export async function refillDemoPool(rt: Runtime): Promise<void> {
  if (!demoAvailable(rt)) return;
  const client = await rt.owner.connect();
  try {
    const { rows } = await client.query<{ locked: boolean }>('select pg_try_advisory_lock($1) as locked', [LOCK]);
    if (!rows[0]?.locked) return;
    try {
      const version = rt.env.APP_VERSION || null;
      let current = (await rt.owner.query<SandboxRow>(CURRENT, [version, FRESH_HOURS])).rows[0];
      if (!current) {
        await createSandbox(rt);
        current = (await rt.owner.query<SandboxRow>(CURRENT, [version, FRESH_HOURS])).rows[0];
      }
      const old = await rt.owner.query<SandboxRow>(
        `select org_id, accounts from demo_sandbox where org_id <> $1
          and ((status = 'assigned' and expires_at < now())
            or (status = 'ready' and (select created_at from demo_sandbox where org_id = $1) < now() - make_interval(hours => $2)))`,
        [current?.org_id ?? '', GRACE_HOURS]);
      for (const row of old.rows) await deleteSandbox(rt, row).catch((error: unknown) => reportError(error, { where: 'demo:delete', orgId: row.org_id }));
    } finally {
      await client.query('select pg_advisory_unlock($1)', [LOCK]);
    }
  } finally {
    client.release();
  }
}

/** The shared copy (made now, once, when none is ready: every visitor then waits for the same one). */
export async function claimSandbox(rt: Runtime): Promise<SandboxRow> {
  if (!demoAvailable(rt)) throw new DomainError('demo_unavailable', 409);
  const version = rt.env.APP_VERSION || null;
  const ready = (await rt.owner.query<SandboxRow>(CURRENT, [version, FRESH_HOURS])).rows[0];
  if (ready) return ready;
  // Another visitor may be making it: wait for the lock holder, then read it.
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await refillDemoPool(rt);
    const made = (await rt.owner.query<SandboxRow>(CURRENT, [version, FRESH_HOURS])).rows[0];
    if (made) return made;
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw new DomainError('demo_unavailable', 409);
}

/** The copy a signed-in demo account belongs to, if any. */
export async function sandboxOfUser(rt: Runtime, userId: string): Promise<SandboxRow | null> {
  const { rows } = await rt.owner.query<SandboxRow>(
    `select d.org_id, d.accounts, d.password_enc, d.portal_token, d.expires_at from demo_sandbox d
      join member m on m."organizationId" = d.org_id where m."userId" = $1 and (d.status = 'ready' or d.expires_at > now()) limit 1`, [userId]);
  return rows[0] ?? null;
}

/** The account of a role in a copy (the first site lead, the first engineer…). */
export function accountFor(sandbox: SandboxRow, role: Exclude<DemoRole, 'client'>): Account {
  const preferred = { owner: 'afi', engineer: 'jean', site_lead: 'komi', accountant: 'akossiwa' }[role];
  return sandbox.accounts.find((account) => account.key === preferred) ?? sandbox.accounts.find((account) => account.role === role)!;
}

/** Whether a company may send e-mails or WhatsApp messages (demo companies never do). */
export async function outboundAllowed(rt: Runtime, orgId: string): Promise<boolean> {
  const { rows } = await rt.owner.query<{ demo: boolean }>('select is_demo as demo from org_settings where org_id = $1', [orgId]);
  return !rows[0]?.demo;
}

const demoCompanies = new Map<string, boolean>();

/** Spec 103: the client space of the shared demo is read-only too (it writes without a member). */
export async function refuseInDemo(rt: Runtime, orgId: string): Promise<void> {
  let demo = demoCompanies.get(orgId);
  if (demo === undefined) {
    demo = !(await outboundAllowed(rt, orgId));
    demoCompanies.set(orgId, demo);
  }
  if (demo) throw new DomainError('demo_read_only', 403);
}
