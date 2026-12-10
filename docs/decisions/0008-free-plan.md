# 0008 — A free plan with no end replaces the 14-day trial

Date: 2026-12-10 · Decided by the founder after the team meeting of 2026-12-09.

## Decision

1. The 14-day trial is removed. A new company starts on the **free plan**: 2 sites in progress,
   5 people, every feature, **no time limit**.
2. A company pays when it grows past the free plan, not because a clock ran out.
3. Companies that were on the trial move to the free plan. Nothing is removed or locked; a company
   already above the limits keeps everything and only cannot add a site or a person more.
4. The trial's settings disappear from the console and the platform MCP (`set_trial`,
   `extend_trial`); the founder's figures count free companies and those **at their limit** (the
   ones to call).

## Consequences

- `org_settings.trial_ends_at`, `platform_settings.trial_days` and `trial_public` are dropped
  (migration 0045). The licence lifecycle (warnings, grace, read-only) only concerns paid periods.
- The `analytics.companies` view exposes `on_free` instead of `on_trial`; the Metabase question
  « Où en sont les entreprises » must use it (updated in `scripts/metabase-setup.mjs`).
- Open point for the founder: the **Starter** plan (5 people, 3 sites, fewer features) is now barely
  above the free plan. Its limits or price should be revisited.
