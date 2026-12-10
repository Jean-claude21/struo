# 098 — The first day: « Pour bien démarrer »

**Why.** With a free plan and no end (097), a new owner only stays if they reach the first field
report. A short list on Today takes them there.

| Step | Done when (read from the data, never ticked by hand) | Gesture |
|---|---|---|
| Créer votre premier chantier | a site exists | Sites, « new site » form open |
| Inviter votre chef de chantier | a site lead is a member or has a pending invitation | Team, invite as site lead |
| Recevoir le premier rapport photo | a field report exists | Field (review) |
| Envoyer le lien de l'espace client | a client space link exists | Sites |

- Shown to owners and admins only, under the greeting. The next step carries the main button.
- Disappears once the four are done, or for good with « Masquer » (per company, on this device).
- The Today greeting also shows the free plan usage (spec 097).

## Proof

- `packages/core/tests/security.test.ts` › « reads the first steps from what exists ».
- Captures of a company created through `/signup` and `/onboarding`: `captures/today-new-bureau.png`, `captures/today-new-tel.png`.
