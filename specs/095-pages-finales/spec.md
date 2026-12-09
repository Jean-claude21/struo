# Spec 095 — Finish the remaining pages (UX analysis first)

Status: analysis written 2026-12-09, from captures of the seeded company (`.captures/r15/avant/`,
desktop 1440 and phone 390). Rule for this spec: **nothing is removed without the owner's OK**;
any removal below is a *proposal*, marked « à valider ».

## 0. Already done in this spec

| What | Why | Proof |
|---|---|---|
| Site position field (create + edit): paste « lat, lng », a Google Maps / OpenStreetMap link or degrees-minutes-seconds, « Ma position », click or drag on a map | The columns existed and fed the map and the weather, but no form could fill them; the map even told users to « add it in the site's page » | `components/SitePlace.test.ts`, captures `r15/creation-position*.png`, `r15/modification-position.png` |
| Report check « Position » now says how far from the site (« Sur le chantier », « À 1,2 km du chantier : à vérifier ») — distance computed once by the server | Coordinates of a report meant nothing without the site's own | capture `r15/rapport-distance.png` |
| Today page: map, 30-day cash, receivable, projected margin, crew, cash chart, client risk, site cards restored | Removed in 094 without the owner's OK | capture `r15/aujourdhui-gerante.png` |
| Client report: the office page no longer breaks after « Envoyer au client » | `sentAt` arrives as a Date, not text | reproduced and fixed locally |

## 1. Cross-page problem: the same fact gives different numbers

| Fact | Today | Indicators | Site page | Other |
|---|---|---|---|---|
| Reports to validate | 9 | 0 | — | Field desk: 9 |
| Open incidents | 11 (decision line) | 17 | 5 (KC-01 « 5 ouvert(s) ») | Map: 6 sites with incident |
| Milestones on time | — | 0 % | — | Planning: 33 % |
| Sites to watch | Village: several | — | — | Map filter: 0 |

Each fact gets **one server definition** reused everywhere (decision 0007, « one rule per fact »).
Where a page shows a *period* figure (Indicators), the label says so (« sur la période »).

## 2. Page by page

| Page | Who asks what | What the capture shows | What we do |
|---|---|---|---|
| **Invoice** (`/app/invoices/:id`) | Accountant: what is owed, what was paid, what to do next | Issued invoice shows « Aucune ligne » but 13 600 000 HT; every field editable although « figée »; no paid / remaining / payment history / reminder action | Issued = read-only sheet; head sentence with remaining amount and due state; payments list; one filled action (record payment or remind); lines shown (check data: issued invoice without lines is a seed or import fault) |
| **Site page** | Owner/engineer: is it on track, what blocks, what's next | Good hero; « Aussi en cours » repeats long checklist texts; report timeline long, status rings without words; repeated notes (seed) | Head sentence (progress vs planned, the blocker); incidents grouped by kind; report timeline with status words and « voir tout »; isometric building already in 094 village reused |
| **Tasks** | Each person: what do I do today | 26 open, many duplicate checklist tasks (same item, same site) | One task per unchecked item per site (dedupe at creation); grouping « En retard / Aujourd'hui / Plus tard »; checklist tasks folded under their checklist |
| **Planning** | Engineer: what slips, what to move | Readable Gantt; KPI « À l'heure 33 % » conflicts with Indicators | Shared definition; head sentence « 3 jalons en retard, le plus lourd … »; nothing removed |
| **Expenses** | Accountant/owner: where money goes | Desktop fine; **phone page 37 000 px** (all rows) | Phone: cards + pagination (« voir 20 de plus »); head sentence (spent vs billed) |
| **Documents** | Owner: what is missing or expiring | Clear matrix | Head sentence; « Demander le document » action on expired/missing cells; phone layout check |
| **Clients** | Owner/accountant: who owes, who is at risk | Risk bar without its number, last column cut | Number next to the bar; phone cards |
| **Indicators** | Owner: how the company trends | Figures contradict other pages (§1) | Period labels; shared definitions |
| **Field crew** | Site lead/office: who was there | Inline rate inputs on every row, « Retirer » on every row | Rates read-only until « Modifier »; removal behind a menu (nothing removed from the product) |
| **Team** | Owner: who can do what | Fine | Phone check only |
| **Intelligence & MCP** | Owner: how to connect Claude/ChatGPT | Card « Claude (Anthropic) — Bientôt » and « Disponible dès qu'OpenAI aura validé… » promise features that do not exist (rule « que du réel ») | Rewrite to what works today (MCP connection steps); à valider: remove the « Bientôt » card |
| **Settings** | Owner: set up the company | Country as raw ISO code « TG »; colour field as a bare bar | Country and currency as named lists; colour with preview |
| **Account** | Everyone | Fine | Phone check only |
| **System** (design system) | Founders only | Visible in the company app | à valider: show it only to the platform team |

## 3. Demo data (seen while capturing)

- The demo sites' coordinates and the map tiles show a real city; the country code is a real
  country. Struo copy is international: à valider with the owner whether the demo moves to neutral
  coordinates.
- Repeated report notes on KC-01 (« Poteaux coffrés et étayés, coulage prévu demain » ×3).

## 4. Order

1. Invoice (money, wrong figures) → 2. shared definitions (§1) → 3. Tasks dedupe → 4. Expenses phone
→ 5. Site page → 6. Intelligence copy → 7. Clients, Documents, Planning, Indicators → 8. Crew,
Settings → 9. Team, Account phone checks. Captures before/after for each, critics with role grids.

## 5. Done (2026-12-09), with proofs in `.captures/r17/avant` and `.captures/r17/apres`

| Page | Done | Not done, and why |
|---|---|---|
| Shared definitions | Open incidents = not resolved; reports to review = `submitted` (the indicator showed 0); one site-state rule `siteGroup` (test `SiteLines.test.ts`); checklist no longer opens a second identical incident (test in `coherence.test.ts`) | — |
| Tasks | Sections by due date, head sentence, incident tag, confirm before delete | Folding checklist tasks under their checklist: dedupe at creation already removes the repeats |
| Expenses | Head sentence (sites costing more than planned, by CPI); long tables shown 30 at a time | Spent vs billed sentence: the tiles already say it |
| Site page | Head sentence with the shared rule (done vs time elapsed, reports to validate, next milestone); money badge reads « Finances : critique » so it no longer contradicts « à surveiller »; no orphan panel; report status in words; « voir tout » on reports and incidents; long alert rows clamped to two lines | Incidents grouped by kind: two checklist incidents on different days are two real facts, kept |
| Clients | Head sentence (who owes, most at risk); risk score beside its bar inside the column; each client's balance summed on the server | Phone cards: the table already scrolls inside its frame |
| Documents | Head sentence (expired, to fix, expiring) | « Demander le document »: no such feature exists in the core, so no button promising it. Spec 100: the Today action that carried this label only opened the document; it now reads « Mettre à jour le document » |
| Planning | Head sentence (late milestones, the latest) | — |
| Indicators | Period in words; footnote without a currency word | — |
| Field crew | « 16 ouvriers sur 5 chantiers »; day rate reads as an amount until clicked | « Retirer » stays on the row: it is reversible (« Réactiver ») |
| Settings | Country and currency as named lists (current value always kept) | Colour preview: the native colour field already shows the colour |
| Account | Subtitle lists what the page holds | — |
| Intelligence | Nothing changed | « Disponible dès qu'OpenAI aura validé… (demande en cours) » cannot be checked from the code: à valider with the owner |

Known, not fixed here: expenses, documents and planning pages still compute some counts and
percentages in the browser; a 2 px mark beside the row checkbox in tables (already in production).
