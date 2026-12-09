# 0007 — Struo IA prepares, the person decides (spec 094)

Date: 2026-12-09 · Status: accepted

## Context

The validated mockups (maquettes/struo-ux: espace, portail, chef) were reviewed by blind critics and
approved. The app had to follow them on every screen without a UI kit.

## Decisions

1. **Photo reading.** After a report with photos reaches the server, a document reader describes
   what the photos show and do not show, and whether they support the proposed progress
   (`site_report.ai_reading`, `ai_reading_status`). It never changes a figure: only « Valider »
   applies progress. With no model key, nothing is shown, and nothing is guessed.
2. **Demo readings come from a cache.** The demo company must not call a model on every visit.
   `scripts/read-photos.ts --demo-cache` stores real readings in `scripts/demo/readings.json`. The
   seed applies them to the reports still to validate. With no cache, the demo shows no reading.
3. **Decisions are grouped by kind.** The morning list shows one line per kind (« Décider de 11
   imprévus »), naming the most urgent case. The headline counts kinds, and the register uses the
   same counts as the list.
4. **Cash cushion.** The cushion is two weeks of average planned spending. The finance headline
   names the first stretch where the forecast falls under it. It is computed on the server.
5. **Sites list defaults to lines**, grouped as blocked, watch, on track and done, with planned
   progress drawn on each bar. Only a stop, an open imprévu or an expired document blocks a site;
   an unpaid invoice or a late task puts it under watch.
6. **An imprévu calls for a decision.** A report linked to an open incident comes first in the
   inbox, and its main gesture is « Décider de l'imprévu », not a validation.
7. **Site lead home**: the snapshot carries each site's latest report, so the phone says what is
   still to send today, and what was sent, validated or sent back, without a new request.
8. **One rule per fact.** « Imprévus à décider » means open, critical or important, on Today and in
   Terrain. A report sent back counts only while it is the site's latest report.
9. **One site state, everywhere (spec 095).** `siteGroup` in `SiteLines.tsx` is the only rule, used
   by the sites list, the village, the map and the site page head sentence. Only a stop, a critical
   open imprévu or a critical expired document blocks. The money health (`critical`) puts a site
   under watch, never « bloque »; the site page labels it « Finances : critique » so both read true.
10. **Same words for the same count.** Open imprévus are those not resolved; reports to validate are
    those `submitted`; « jalons tenus à temps » is said with its period (Indicators) or « depuis le
    début » (Planning).

## Consequences

The reading needs a model account with credit. Until then the photo block stays hidden, which is
honest but shows less. Demo notes are written per photo, so text, photo and reading agree.
