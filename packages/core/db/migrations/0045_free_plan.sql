-- Spec 097: the 14-day trial gives way to a free plan with no end — 2 sites in progress, 5 people,
-- every feature. A company pays when it grows past it, not because a clock ran out.
-- Companies on the trial move to the free plan; nothing of theirs is removed or locked. A company
-- already above the limits keeps everything it has; it only cannot add a site or a person more.

insert into plan (code, name, name_en, price_minor, currency_code, max_users, max_projects, features, position, public,
                  tagline, tagline_en)
select 'free', 'Gratuit', 'Free', 0, currency_code, 5, 2, features, 0, true,
       'Pour démarrer : 2 chantiers en cours et 5 personnes, sans limite de durée.',
       'To start: 2 sites in progress and 5 people, with no time limit.'
  from plan where code = 'trial'
on conflict (code) do nothing;

-- A fresh database (no trial row yet): the free plan with every feature.
insert into plan (code, name, name_en, price_minor, currency_code, max_users, max_projects, features, position, public)
values ('free', 'Gratuit', 'Free', 0, 'XOF', 5, 2, '["field", "finance", "documents", "planning", "portal", "mcp", "ai", "whatsapp"]', 0, true)
on conflict (code) do nothing;

update org_settings set plan_code = 'free' where plan_code = 'trial';
alter table org_settings alter column plan_code set default 'free';
update subscription_payment set plan_code = 'free' where plan_code = 'trial';
update platform_license_product set plan_code = 'free' where plan_code = 'trial';
update license_redemption set plan_code = 'free' where plan_code = 'trial';
update plan_revision set plan_code = 'free' where plan_code = 'trial';
delete from plan_price where plan_code = 'trial';
delete from plan where code = 'trial';

-- The trial's clock and its console settings go.
drop view if exists analytics.companies;
alter table org_settings drop column trial_ends_at;
alter table platform_settings drop column trial_days;
alter table platform_settings drop column trial_public;

create view analytics.companies as
select o.id as org_id, o.name, o."createdAt" as created_at, s.country_code, s.currency_code, s.plan_code,
       s.plan_code = 'free' as on_free, s.paid_until, s.paid_until > now() as paying,
       s.is_internal as internal, s.suspended_at is not null as suspended, s.locale,
       (select count(*)::int from member m where m."organizationId" = o.id) as members,
       (select count(*)::int from project p where p.org_id = o.id and p.archived_at is null) as projects
  from organization o join org_settings s on s.org_id = o.id
 where not s.is_demo;
