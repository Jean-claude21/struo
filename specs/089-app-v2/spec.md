# 089 — Struo v2: the validated mock-ups, built end to end

**Status**: in progress, delivered step by step (one PR per step, each to production when green)

Source: the mock-ups validated by the owner on 2 December 2026 (Design canvas « Struo · application
v2 »), drawn after an Impeccable critique of the workspace (26/40) and the owner's references.
Rule kept everywhere: only real data. A trend, a count or a delta is shown only where the product
has the history to compute it.

| Step | Scope | State |
|---|---|---|
| 1 | Landing hero: a building rises while the page scrolls (plan → field → office → client), real product events, smaller buttons aligned with the app | ✅ this PR |
| 2 | App foundations: alert colour distinct from the brand, readable orange buttons in dark mode, one data palette, navigation in sections with counters | ⏳ |
| 3 | Today: headline figure, tiles with real changes, « to handle » list with filters, interactive cash chart, sites with planned progress | ⏳ |
| 4 | Talking tables: sites (« waiting on », tabs with counts), invoices (currency, paid/remaining, due chip, expandable row, totals), client country with flag | ⏳ |
| 5 | Site sheet: its own menu, office view / client view, what blocks, phases timeline | ⏳ |
| 6 | Progress claim approval chain (« what happens when you approve »), engineer report review (checks against evidence) | ⏳ |
| 7 | First start (country, currency, VAT, live preview, first steps) and the phone layout | ⏳ |

## Step 1 — hero

- `components/BuildingHero.tsx`: isometric SVG building (≈80 elements), geometry computed once;
  autoplay to 34 % on load (plan, foundations, first walls), the scroll builds the rest; React
  re-renders only when an element is built, the counter and step bars move through refs.
- Four steps (`lp.hero.step*`) and four events (`lp.hero.event*`), each a real feature: photo report
  sent offline, progress approved by the engineer, progress claim issued with the client notified,
  signed handover report.
- Reduced motion: the building is shown finished, nothing moves, the section is not pinned.
- Buttons 40 px, radius 8 px, one orange (« Être rappelé »), demo and trial as neutral / quiet.
- Phone: text first, building below, events hidden, steps reduced to their titles.

Proof: local run at 1440×900 and 390×844 (no console error, no horizontal overflow, screenshots at
0 %, 34 % and 100 %), `pnpm check`, e2e `public.spec.ts` on staging.
