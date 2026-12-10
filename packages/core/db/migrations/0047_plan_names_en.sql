-- Spec 102: the paid plans had no English name, so English pages showed « Entreprise ».
-- Only names still empty are filled: a name typed by the founder in the console is kept.
update plan set name_en = 'Starter' where code = 'starter' and coalesce(name_en, '') = '';
update plan set name_en = 'Pro' where code = 'pro' and coalesce(name_en, '') = '';
update plan set name_en = 'Enterprise' where code = 'enterprise' and coalesce(name_en, '') = '';
