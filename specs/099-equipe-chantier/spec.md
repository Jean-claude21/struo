# 099 — Who is on which site

**Why.** Meeting of 2026-12-09: « Savoir les chantiers auxquels une personne est affectée » —
« est-ce qu'on peut voir les personnes par chantier ? ».

| Where | What |
|---|---|
| Site sheet › Overview | « Équipe de ce chantier »: the manager, then members (engineer, site lead…) and workers, each with optional dates « du … jusqu'au … ». « Affecter quelqu'un » for owner, admin, engineer (`projects.write`); × removes. Ended assignments fold under « n affectation(s) terminée(s) ». |
| Team | column « Chantiers »: the sites each member is on today (managed or assigned), as links |
| Field crew | column « Chantiers » for each worker |
| Field app (site lead) | a site lead assigned somewhere sees only those sites and the ones they manage; one assigned nowhere still sees every open site (nothing changes for companies that do not use it) |
| Field app, crew of the day | before anyone was ticked on a site, the list starts from the workers assigned to it |

Data: `project_assignment` (migration 0046) — member **or** worker, optional start and end dates,
`org_id` + RLS. Demo company: each site's engineer and each worker are assigned; Komi helps on KC-02
for three weeks.

## Proof

- `packages/core/tests/team.test.ts`: field filter for site leads, team order and dates, sites per
  person, ended assignments forgotten, refusals (accountant, another company's person, dates
  reversed, another company).
- Captures: `captures/panel-site.png`, `captures/panel-team.png`, `captures/panel-crew.png`, full
  pages `site-*`, `team-*`, `crew-*`, `field-*` (desktop and phone, no overflow).
