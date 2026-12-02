# 090 — Finishing Struo v2

**Branch**: `090-finitions` (base `dev`) · **Status**: delivered for review

Source: the « Finitions » page of the validated mock-ups (2 December 2026), the points that still fell
short after spec 089.

| Point | Done |
|---|---|
| Site overview | Phases as readable rows (number, bar, state, budget written as an amount with its currency), edited in place with the pencil; the site's settings moved into a side panel (« Edit the site ») |
| Client space | Opens on the site: latest validated photo, company initials, site name, progress ring that fills; next step card; « the steps of your site » |
| Field app | Today card readable in full sun, « New report » as the first big button, four large tiles (problem, delivery note, signed report, office), no fixed bar covering the list |
| Indicators | Four figures per section with the change against the period just before (same length, computed by the server); the other indicators folded; « collected against spent » around a zero line with the month's balance |
| Phone tables | Every table row becomes a card: what it is, its amount on the right, a few facts |
| Map | Same OpenStreetMap tiles drawn quieter (no new provider, no new licence), one shape per state, nearby sites grouped and zoomed on click |
| Titles | One voice: Manrope for titles in the app as on the site, DM Sans for text and figures |

## Not built, on purpose

- The approval chain of a progress claim (who did what, when) still needs those events recorded
  first; the mock-up stays the reference for that later spec.
- Small counts compare as a difference (« +17 »), not a percentage (« +1700 % »).

Proof: `pnpm check` green (159 tests), Impeccable detector clean, screenshots at 1440 and 390, light and dark.
