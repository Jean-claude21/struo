-- Spec 089: the country of a client (ISO 3166 alpha-2), shown with its flag in the tables. Optional;
-- the company's clients are often abroad. No new table: the client row keeps its RLS policy.
alter table client add column if not exists country text check (country ~ '^[A-Z]{2}$');
