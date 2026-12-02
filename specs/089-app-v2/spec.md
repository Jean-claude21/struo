# 089 — Struo v2: the validated mock-ups, built end to end

**Status**: in progress, delivered step by step (one PR per step, each to production when green)

Source: the mock-ups validated by the owner on 2 December 2026 (Design canvas « Struo · application
v2 »), drawn after an Impeccable critique of the workspace (26/40) and the owner's references.
Rule kept everywhere: only real data. A trend, a count or a delta is shown only where the product
has the history to compute it.

| Step | Scope | State |
|---|---|---|
| 1 | Landing hero: a building rises while the page scrolls (plan → field → office → client), real product events, smaller buttons aligned with the app | ✅ this PR |
| 2 | App foundations: alert colour distinct from the brand, readable orange buttons in dark mode, one data palette, navigation in sections with counters, charts you can point at | ✅ |
| 3 | Today: headline figure, tiles with real changes, « to handle » list with filters, interactive cash chart, sites with planned progress | ✅ |
| 4 | Talking tables: sites (« waiting on », tabs with counts), invoices (currency, paid/remaining, due chip), client country with flag | ✅ |
| 5 | Site sheet: its own menu, office view / client view, what blocks | ✅ |
| 6 | « What happens when you issue » on an invoice, engineer report review (checks read from the report) | ✅ (chain: see below) |
| 7 | First start (country with flag, currency and VAT that follow, live preview, first steps); phone layout done in steps 2–3 | ✅ |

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

## Step 2 — foundations

- Alert colour `--bad` is a raspberry red (#9f1d3f, dark #f08aa0), apart from the terracotta brand.
- Orange buttons use `--brand-btn` (#b9461e light, #c4501f dark): white text stays above 4.5:1 in dark mode (was 3.4).
- One data palette (`--data-1…5`, `--data-muted`) and an ageing ramp (`--age-0…4`), redrawn for dark mode; no colour left hard-coded in the charts, the ageing bars or the Gantt.
- The menu in five sections (Steering, Sites, Money, Documents, Company), foldable and remembered; counters for what waits: reports to approve, late milestones, late tasks, overdue invoices, documents to fix. Read by `getNavCounts` when the menu opens and on each page change, never on a timer (the database sleeps).
- Phone bar: Today, Sites, Money, Field with their counters, and « More » opening the menu.
- Charts: pointing (mouse, finger, arrow keys) shows the exact values; the cash curve shades what is left to collect and dots the month in progress; the line draws itself, bars rise once; reports and incidents in two charts so incidents stay readable.

## Step 3 — Today

- Headline tile: cash expected in 30 days, its curve over the next 13 weeks (the real forecast), its low point.
- « Left to collect » with a bar overdue / not yet due; projected margin; people on site.
- Action left (« To handle », filterable Money / Field / Documents, counts per kind), pulse right (cash curve you can point at, client risk).
- Sites as cards: latest photo, real progress against the planned share of time (`plannedPct`, same rule as the indicators), gap in points.
- No invented trend: where no history exists, no « vs last month » is shown.

## Step 4 — talking tables

- `components/cells.tsx`: one rendering per kind of value, everywhere: client (initials, kind, flag
  when abroad), site (photo, code), amount with its currency (never converted), paid / left bar, due
  date with how late or how close.
- Client country: migration `0043_client_country.sql` (nullable ISO code on `client`, which keeps its
  RLS policy), form field, shown as a flag only when the client lives outside the company's country.
  Flags are static SVG files (`public/flags`, country-flag-icons, MIT, licence alongside).
- Invoices: invoice with site photo, client, net with currency, paid / left, due chip, status.
- Sites: tabs All / In progress / Blocked / Done with counts; « waiting on » (the most pressing alert
  of the site, worded short) in the table and on each card; progress bar with the planned mark.
- Not done on purpose: a totals row computed in the browser (constitution: no total computed client
  side). The totals stay the server's KPI tiles above the table.

Proof: `packages/core/tests/v2.test.ts` (country kept upper-cased, refused when not a code; planned
share of time), screenshots of invoices, sites and clients.

## Step 5 — site sheet

- The 14 flat tabs become the site's own menu in four groups (Site, Field, Money, Client), each entry
  with what waits in it (reports to approve, overdue invoices, documents to fix); on a phone the menu
  scrolls sideways.
- « Office view / Client view »: the client view opens the client tab and its live preview of what the
  client sees (no costs, no margins).
- « What blocks »: the site's most pressing alert, worded short, with « Open »; « Also open » lists the
  next ones. The site's alerts come with the page (`listAlerts`, filtered on the site).

## Step 6 — issue and review

- Issuing an invoice lists what follows, all true in the code: the next number of the series and the
  invoice frozen, the client notified in the site's space when they have their link (`notifyClient`),
  the due date and the « To handle » alert if unpaid, the retention deducted and followed.
- Reviewing a report shows four checks read from the report: photos dated when taken, position
  recorded, progress step (a jump above 25 points or a step back is « to look at »), text or voice note.
  « Struo flags, you decide »: a check never blocks the approval.
- Not built: the full approval chain with every person and date (field → engineer → accountant →
  owner → client → payment). The product does not record who prepared a draft invoice nor when the
  client opened it per invoice; drawing that chain would show invented steps. It needs those events
  recorded first (a later spec).

## Step 7 — first start

- The country select shows its flag; currency and VAT follow the country (the presets that already
  existed in `countries.ts`).
- Beside the form, the company's space builds itself while the person types: initials, name, flag,
  currency, empty figures, and the first steps (create the company, import from Excel, invite a site
  lead, first photo report, client space link), each one a real feature.
