// Daily backup of the database (spec 103), run by a Coolify scheduled task inside the container:
//   node backup.mjs   (bundled from apps/web/scripts/backup.ts by the Dockerfile)
// pg_dump (custom format) of DATABASE_OWNER_URL into BACKUP_DIR (a persistent volume of the Coolify
// server, so a copy lives outside Neon), checked by reading its table of contents back, then the
// files older than BACKUP_KEEP_DAYS are removed. Prints sizes and counts only, never the address.
// The tracker is told through a cron check-in, so a night without backup raises an alert.
import { execFile } from 'node:child_process';
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import * as Sentry from '@sentry/node';

const run = promisify(execFile);
const url = process.env.DATABASE_OWNER_URL;
const dir = process.env.BACKUP_DIR ?? '/data/backups';
const keepDays = Math.max(1, Number(process.env.BACKUP_KEEP_DAYS ?? 30) || 30);
const env = process.env.APP_ENV ?? 'production';

if (process.env.SENTRY_DSN) Sentry.init({ dsn: process.env.SENTRY_DSN, environment: env, release: process.env.APP_VERSION });

async function backup(): Promise<string> {
  if (!url) throw new Error('DATABASE_OWNER_URL is not set');
  await mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/gu, '-');
  const file = path.join(dir, `struo-${env}-${stamp}.dump`);
  const started = Date.now();
  await run('pg_dump', ['--format=custom', '--no-owner', '--no-acl', '--file', file, url], { maxBuffer: 16 * 1024 * 1024 });
  // A dump that cannot be listed cannot be restored: read its table of contents back.
  const { stdout } = await run('pg_restore', ['--list', file], { maxBuffer: 64 * 1024 * 1024 });
  const tables = stdout.split('\n').filter((line) => / TABLE DATA /u.test(line)).length;
  if (tables < 10) throw new Error(`backup looks empty: ${tables} tables`);
  const size = (await stat(file)).size;
  const removed = await prune();
  return `${path.basename(file)}: ${(size / 1024 / 1024).toFixed(1)} MB, ${tables} tables, ${((Date.now() - started) / 1000).toFixed(0)} s; ${removed} old file(s) removed`;
}

async function prune(): Promise<number> {
  const limit = Date.now() - keepDays * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const name of await readdir(dir)) {
    if (!/^struo-.*\.dump$/u.test(name)) continue;
    const file = path.join(dir, name);
    if ((await stat(file)).mtimeMs < limit) { await rm(file); removed += 1; }
  }
  return removed;
}

try {
  const summary = await Sentry.withMonitor('struo-backup', backup, { schedule: { type: 'crontab', value: '0 3 * * *' }, checkinMargin: 60, maxRuntime: 30, timezone: 'UTC' });
  console.info(`[backup] ${summary}`);
} catch (error) {
  console.error(`[backup] failed: ${String((error as Error).message ?? error).replace(/postgres(ql)?:\/\/\S+/gu, '<database>')}`);
  Sentry.captureException(error);
  process.exitCode = 1;
} finally {
  await Sentry.flush(5000).catch(() => undefined);
}
