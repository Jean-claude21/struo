# 097 — Free plan with no end

Decision: `docs/decisions/0008-free-plan.md`.

| Where | Before | After |
|---|---|---|
| New company | trial, 14 days (console setting) | free plan: 2 sites in progress, 5 people, every feature, no end |
| Licence bar and e-mails | trial ending, grace, read-only | only for paid licences |
| Today (owner, admin) | « Essai gratuit jusqu'au … » | « Formule gratuite : 1 chantier en cours sur 2, 3 personnes sur 5 »; at the limit, a notice and « Voir les formules » |
| Creating a 3rd site or 6th person | « limitée à 3 chantiers » | « limitée à 2 chantiers en cours. Pour en ouvrir d'autres, choisissez une formule dans Paramètres › Abonnement » |
| Settings › Subscription | trial end date | « Formule gratuite, sans limite de durée » |
| Console | trial settings, « +14 jours d'essai », trials ending | free companies, free companies at their limit (to call) |
| Platform MCP | `set_trial`, `extend_trial`, status `trial` | removed; status `free` |
| Terms (CGU) | « Essai : … pendant la durée indiquée » | « Formule gratuite : sans limite de durée … » (updated 2026-12-10) |

## Proof

- `packages/core/tests/licence.test.ts`: a new company is on `free` (5 people, 2 sites) and its access never ends.
- `packages/core/tests/security.test.ts`: the 3rd site in progress is refused with `limit_projects`.
- `pnpm check` green.
