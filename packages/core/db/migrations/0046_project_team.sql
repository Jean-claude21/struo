-- Spec 099: who is assigned to which site. A person with an account (engineer, site lead…) or a
-- worker without one, on a site, from a date to a date (both optional). The site's manager stays on
-- the project itself; this is the rest of the team.
create table project_assignment (
  id uuid primary key default gen_random_uuid(),
  org_id text not null references organization(id) on delete cascade,
  project_id uuid not null,
  user_id text references "user"(id) on delete cascade,
  worker_id uuid,
  starts_on date,
  ends_on date,
  created_by text references "user"(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (worker_id is null)),
  check (ends_on is null or starts_on is null or ends_on >= starts_on),
  unique (project_id, user_id),
  unique (project_id, worker_id),
  foreign key (project_id, org_id) references project (id, org_id) on delete cascade,
  foreign key (worker_id, org_id) references worker (id, org_id) on delete cascade
);
create index project_assignment_org_user_idx on project_assignment (org_id, user_id);
create index project_assignment_org_worker_idx on project_assignment (org_id, worker_id);
alter table project_assignment enable row level security;
create policy project_assignment_member on project_assignment using (struo_is_member(org_id)) with check (struo_is_member(org_id));
