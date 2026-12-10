-- Spec 103: row-level security computed once per query, not once per row.
-- Every policy called struo_is_member(org_id) for each row it read: a security-definer function the
-- planner cannot inline, so a sub-query on "member" per row. Measured under load, PostgreSQL spent
-- about 80 ms of CPU per office page, the ceiling of the whole application. The same rule is now
-- written `org_id in (select struo_member_orgs())`: the member's companies are read once (one
-- hashed sub-plan), then each row is a lookup. Same meaning: a member sees only their companies.
-- New policies must use this form (see docs/decisions).
create or replace function struo_member_orgs() returns setof text
  language sql stable security definer set search_path = public as $$
  select "organizationId" from member where "userId" = struo_user()
$$;
grant execute on function struo_member_orgs() to struo_app;

do $$
declare
  r record;
  q text;
  c text;
begin
  for r in select schemaname, tablename, policyname, qual, with_check from pg_policies where schemaname = 'public' loop
    q := replace(r.qual, 'struo_is_member(org_id)', 'org_id in (select struo_member_orgs())');
    c := replace(r.with_check, 'struo_is_member(org_id)', 'org_id in (select struo_member_orgs())');
    if q is distinct from r.qual or c is distinct from r.with_check then
      execute format('alter policy %I on %I.%I', r.policyname, r.schemaname, r.tablename)
        || coalesce(' using (' || q || ')', '')
        || coalesce(' with check (' || c || ')', '');
    end if;
  end loop;
end $$;

-- The newest photo of a site (invoice and site lists show it as a cover): read through the index,
-- not by scanning every photo for each row.
create index if not exists report_photo_report_taken_idx on report_photo (report_id, taken_at desc);
