# Spec 101 — The « soft » landing

Status: built, 2026-12-10. Validated mockup: `maquettes/struo-ux/landing-soft.html`.

## Why

The spec 088 landing told a long story (problem, cost calculator, before/after, four pillars, five
roles, offer in 30 days, proof, pricing grid, call-back form). The founder validated a shorter page:
the visitor says who they are and sees only their path, the real product carries the proof.

## What

1. `/` (`routes/index.tsx`):
   1. Two role choices (radio group, arrow keys): « Je dirige une entreprise » (default) and
      « Je travaille sur un chantier ». The choice is kept in `localStorage` (`struo.landing.role`).
   2. Owner path: headline, lead, « Essayer gratuitement » (/signup), « Voir la démo » (/demo), the
      free plan line read from the `free` plan (projects, users). The Today screen with three notes
      that light their spot; the day from site to client (field phone, office inbox, client portal);
      the free band; four questions.
   3. Site path: headline, lead, « Se connecter » (/login), « Proposer Struo à mon patron » (WhatsApp
      share of this site's address); phone over a site photo; four actions; « Montrez-le à votre
      patron »; two questions.
2. `/tarifs` (`routes/tarifs.tsx`): the free plan first, then Starter, Pro, Enterprise at the visitor's
   country price (or « Sur devis » until prices are public), the country picker, and the call-back
   form (`#rappel`, spec 045).
3. Shared header and footer (`components/Site.tsx`). The legal pages' header links to /tarifs and
   /signup instead of the old landing anchors.
4. Audience (Umami): clicks `lp-signup-nav`, `lp-signup-hero`, `lp-demo-hero`, `lp-signup-free`,
   `lp-demo-free`, `lp-login-crew`, `lp-login-crew-nav`, `lp-share-hero`, `lp-share-free`,
   `lp-plan-<code>`, `lp-contact`, `lp-callback-footer`, `lp-demo-pricing`; event `lp-role` with the
   role. `/tarifs` is counted as a public page.
5. Captures: the demo company converted to euros (local only, whole data set at the fixed rate),
   in `public/landing/soft/*.webp`.

## Removed

The spec 080/088 landing, its CSS (`.ed2`), the building hero (`BuildingHero.tsx`) and its strings;
the events `lp-calc-used`, `lp-pricing-seen`, `lp-proof-seen`.

## Proof

Captures in `specs/101-landing-soft/captures/` (owner and site paths, desktop 1440 and phone 390,
pricing): no horizontal overflow, no console error.
