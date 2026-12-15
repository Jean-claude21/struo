# Spec 103 — Ready for many companies: capacity, shared demo, backups, security headers

Status: built, 2026-12-10.

## Why

A launch check (load, security, restore, accessibility, speed) found what would hurt first with many
companies: a ceiling of about 16 pages a second, a demo that made one copy per visitor (up to three
minutes of waiting, and a per-address limit that locked offices out), no daily backup beyond Neon's
six hours of history, and pages sent without security headers.

## What

1. **Capacity.**
   - Row-level security is read once per query: every policy now says
     `org_id in (select struo_member_orgs())` instead of calling `struo_is_member(org_id)` for each
     row (migration 0049, same meaning). PostgreSQL spent about 80 ms of CPU per office page on it.
   - An index for the newest photo of a site (`report_photo (report_id, taken_at desc)`).
   - `WEB_WORKERS` server processes share the port (`scripts/start.ts`, Node cluster, connections in
     turn); only the first runs the hourly jobs; a process that stops is started again.
   - Sign-in limits are counted in the database (`rateLimit`, migration 0048), so 5 attempts a
     minute per address still hold with several processes.
   - `DB_POOL_MAX` sets the connections of each process (10 by default).
   - Measured on the same machine: 37 → about 100 office pages a second; dashboard 66 → 47 ms.
2. **One shared demo.** Every visitor opens the same fictional company, read-only. It is made at
   server start, again every day and at every new version; older copies are removed an hour after.
   Read-only is enforced in the database (`set transaction read only` for a demo member) and in the
   client space; a refused change says so (`demo_read_only`). The per-address limit is gone (console
   and platform MCP tools).
3. **Daily backup on the Coolify server.** `backup.mjs` (from `apps/web/scripts/backup.ts`) dumps the
   database every night at 03:00 UTC into a persistent volume, checks the dump can be read back,
   keeps 30 days, and checks in with the error tracker (`struo-backup`). The image carries
   `postgresql-client-17`.
4. **Security headers** on every response (`src/start.ts`): HSTS, frame-ancestors/X-Frame-Options,
   nosniff, Referrer-Policy, Permissions-Policy, COOP. Patched transitive dependencies (overrides).
5. **Small fixes found on the way.** A page of another company answers 404 (not 500) and print pages
   ask to sign in; country and currency names come from a fixed table (Node and the browser named
   some countries differently and broke the settings page); the install and notification offers
   float at the bottom, one at a time (they pushed the page down after loading); stronger contrast
   for two status colours; progress bars have a name; the landing title is not held invisible by
   its entrance animation at first paint.

## Proof

1. `packages/core/tests/security.test.ts`: isolation tests pass on the rewritten policies; a demo
   member reads but cannot write.
2. Shared demo: two visitors land in the same company; a field note is refused (403
   `demo_read_only`); every page of every role renders without error or hydration mismatch.
3. Backup run locally: 86 tables, read back, an older file removed.
4. Local production build with four processes: sign-in refused at the 6th attempt across processes;
   throughput above. Layout shift on the office: 0.25–0.5 → 0–0.014. Accessibility (axe): 0.
5. Staging and production checks after deployment: see the pull requests.
