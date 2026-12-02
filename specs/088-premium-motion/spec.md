# 088 — A premium landing and a calmer, clearer workspace

**Branch**: `088-premium-motion` (base `dev`) · **Status**: delivered for review

Design review run with Impeccable (critique, then polish), informed by Taste Skill, Hallmark and
React Bits. Only React Bits' ideas were kept (rolling number, word reveal), written by hand: no new
dependency.

## Landing (`routes/index.tsx`, `.ed2` in `styles.css`)

- **Same story and words**, shown differently. Kickers and « 0X / 08 » section numbers removed; the
  serif italic is kept only for the promise (hero) and the last call.
- **Hero**: the headline arrives word by word; the real « Today » screen is tilted and flattens as the
  page scrolls (scroll-driven, static where unsupported); the signals a company's day raises
  (field report, payment reported by a client, insurance expiring, progress claim ready) arrive one
  by one. Each signal is a real feature.
- **Real product screens, readable**: the crops are panels of the demo company captured at 2x
  (`scripts/landing-captures.mjs`), not a whole window shrunk.
- **No generated photograph** on the page any more (the eight AI images are deleted).
- **Estimate**: the result is first, large, rounded to the unit and rolls to its new value; drawn
  sliders and country list.
- **Pillars**: the text scrolls, the screen stays and changes with it (stacked on phones).
- **Five roles**: the switcher turns by itself (progress bar) until the visitor picks; phone frames for
  the site lead and the client; tabs scroll sideways on a phone instead of being cut.
- **30-day setup** as a timeline, Day 1 → Day 30.
- Motion settles from a visible state (an element above the fold never hides), a fast scroll reveals
  what it jumped over, and `prefers-reduced-motion` turns every animation off.

## Workspace (office)

- **One orange per screen**: secondary buttons are neutral; « Struo IA » is neutral, « Créer » stays
  the only orange of the top bar; alert « Open » buttons are quiet.
- **Today** starts with one sentence: how many things need attention, how many are critical, a link
  to the list.
- **KPI tiles**: sentence-case labels, larger tabular figures, orange no longer used for a plain
  value (red stays for what needs action); two per row on a phone instead of five stacked cards.
- **Empty states**: a table with no filter no longer says « nothing matches these filters »; sites,
  invoices and expenses show a first step (create, import from Excel).
- **Invoices table**: « Remaining » moved next to the client so it is visible at 1440 px; a paid
  invoice shows « — » instead of « 0 F CFA ».
- **Feedback button** reduced to an icon that opens its label on hover.
- **Motion**: pages settle in (320 ms), KPI tiles follow in sequence, menus drop from their trigger;
  all off with reduced motion.

## Proof

- `pnpm check` green (typecheck, 157 tests, i18n parity).
- Impeccable detector: no finding on the changed files.
- Local run at 1440×900 and 390×844, motion on and reduced: no horizontal overflow, no console error,
  every `[data-reveal]` visible after scrolling, estimate in € and F CFA.
- `e2e/public.spec.ts` and `e2e/company.spec.ts` on staging (CI).

## Left for later

- Demo data: « Briqueterie Agoè » renamed « Briqueterie du Nord » (no local place name in what prospects see).
- The demo map still centres on the real city of the fictional company's coordinates (map tiles
  name it). Moving the demo sites to neutral coordinates is a separate change.
