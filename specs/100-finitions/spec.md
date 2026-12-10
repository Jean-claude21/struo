# 100 — Finishing touches left open by 095

| # | Issue | Fix | Proof |
|---|---|---|---|
| 1 | Expenses: spent, invoiced, margin, share per category and group totals were summed in the browser — and over the 200 rows the page lists, so the category split was wrong past 200 expenses | `expenseSummary` (SQL, every expense): totals, margin, per category (with its share), per site, per supplier. A group's header shows the server total; with a filter on, it shows the count of visible rows instead of a partial sum | `pnpm check`, page captured |
| 2 | Documents: company compliance summed in the browser | summed in the server function (`complianceTotal`) | typecheck |
| 3 | Planning: reached, on time, late, worst delay counted in the browser | counted in the server function (`stats`) | typecheck |
| 4 | Site sheet on a phone: « 420 000 000 F … » cut | values over 15 characters get a smaller size (`k-value.xlong`); « 46 % budget ht » → « 46 % du budget » | phone capture |
| 5 | Tables: a 2 px mark beside each row's checkbox | it was the cell's overflow ellipsis; the checkbox column never shows one (`.check-col`) | zoomed capture |
| 6 | Today: « Demander le document » only opened the document | renamed « Mettre à jour le document »; spec 095 corrected | — |
