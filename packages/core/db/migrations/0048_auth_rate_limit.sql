-- Spec 103: Better Auth counts sign-in attempts in the database, not in each server process's memory,
-- so the limit (5 attempts a minute per address) holds when the server runs several processes.
-- Not company data: no org_id, no row-level security (like "session" and "verification").
create table if not exists "rateLimit" (
  id text primary key,
  key text not null unique,
  count integer not null,
  "lastRequest" bigint not null
);
grant select, insert, update, delete on "rateLimit" to struo_app;
