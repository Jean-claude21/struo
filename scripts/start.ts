// Container entry point: apply the migrations with the owner connection (unless MIGRATE_ON_START is
// false), give struo_app its password, then start the server. Bundled to start.mjs in the image.
//
// Spec 103: one Node process renders pages on one CPU core, and that was the ceiling under load.
// WEB_WORKERS processes (capped by the cores) share the port; only the first runs the hourly jobs,
// and a process that dies is started again.
import cluster from 'node:cluster';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createPool } from '../packages/core/src/db.ts';
import { migrate } from '../packages/core/src/migrate.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const server = pathToFileURL(path.join(here, process.env.SERVER_ENTRY ?? '.output/server/index.mjs')).href;

if (cluster.isPrimary) {
  const ownerUrl = process.env.DATABASE_OWNER_URL;
  if (ownerUrl && process.env.MIGRATE_ON_START !== 'false') {
    const owner = createPool(ownerUrl, 1);
    try {
      const applied = await migrate(owner, {
        appPassword: process.env.APP_DB_PASSWORD || undefined,
        directory: process.env.MIGRATIONS_DIR ?? path.join(here, 'migrations'),
        log: (line) => console.info(`[migrate] ${line}`),
      });
      console.info(`[migrate] ${applied.length} migration(s) applied`);
    } finally {
      await owner.end();
    }
  }
  const cores = os.availableParallelism();
  const workers = Math.max(1, Math.min(cores, Number(process.env.WEB_WORKERS ?? 1) || 1));
  console.info(`[start] ${cores} CPU core(s), ${workers} server process(es)`);
  if (workers === 1) {
    await import(server);
  } else {
    // Connections handed to the processes in turn (Node's default on Linux, not on Windows).
    cluster.schedulingPolicy = cluster.SCHED_RR;
    const jobs = process.env.JOBS_ENABLED ?? 'true';
    let stopping = false;
    const fork = (index: number) => {
      const worker = cluster.fork({ WORKER_INDEX: String(index), JOBS_ENABLED: index === 0 ? jobs : 'false' });
      worker.on('exit', (code, signal) => {
        if (stopping) return;
        console.error(`[start] process ${index} stopped (${signal ?? code}), starting it again`);
        setTimeout(() => fork(index), 1000);
      });
    };
    for (let index = 0; index < workers; index += 1) fork(index);
    // The container is stopping (a new release): stop the processes, do not start them again.
    for (const signal of ['SIGTERM', 'SIGINT'] as const) {
      process.on(signal, () => {
        stopping = true;
        for (const worker of Object.values(cluster.workers ?? {})) worker?.process.kill(signal);
        setTimeout(() => process.exit(0), 8000).unref();
      });
    }
  }
} else {
  // Nitro's server listens with `exclusive: true`, which keeps cluster processes from sharing the
  // port (EADDRINUSE). In a worker, the listen is made shared so the primary hands it to every process.
  const listen = net.Server.prototype.listen;
  net.Server.prototype.listen = function patched(this: net.Server, ...args: unknown[]) {
    if (args[0] && typeof args[0] === 'object') args[0] = { ...(args[0] as object), exclusive: false };
    return (listen as (...rest: unknown[]) => net.Server).apply(this, args);
  } as typeof listen;
  await import(server);
}
