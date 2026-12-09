-- Spec 094: Struo reads the photos of a field report. A vision model says, in a few words, what the
-- photos show, what they do not show, and whether they support the proposed progress. The reading is
-- a help for the person who reviews; it never changes a figure. Same table, same row-level policy.
alter table site_report
  add column ai_reading jsonb check (ai_reading is null or jsonb_typeof(ai_reading) = 'object'),
  add column ai_reading_status text not null default 'none'
    check (ai_reading_status in ('none', 'pending', 'done', 'failed'));
