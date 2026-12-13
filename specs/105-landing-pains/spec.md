# Spec 105 — The landing names the problems it solves

Status: built, 2026-12-14. Validated mockup: `maquettes/struo-motion/landing-v2.html` (outside the
repository). Extends spec 104.

## Why

Read with the value equation (dream outcome × likelihood ÷ time × effort), spec 104's landing said what
Struo does but never named the owner's problems: the visitor had to make the link. The founder asked
for a page that catches attention by its quality *and* its relevance, so that the visitor feels
concerned, wants to try, then to pay.

## What

1. **Hero.** Owner: « Arrêtez de courir après vos chantiers, vos factures et vos clients. »; site:
   « Vos photos et vos rapports au bureau, même quand le réseau coupe. ». A short line on phones says
   what Struo is. The demo is offered on both paths from the first screen (« Voir la démo, sans
   compte », « Essayer la démo » opening the site lead's view). The free line names the limits and
   links to the country's prices.
2. **« Ça vous parle ? »** (owner): four everyday problems in the owner's words (phone calls with the
   site, not knowing where sites stand, invoices paid late, clients calling), each with what Struo does
   and a real screen, including the reminder Struo drafts from the invoice's figures
   (`public/landing/soft/relance-phone{,-en}.webp`). The screens are said to hold demonstration data.
3. **Getting started in three steps** (both paths): account, sites (one by one or from a CSV export of
   the spreadsheet), the site lead's invitation; for the site: open the link, install, send.
4. **Demo band** (owner): a fictional company opened without an account, through each role's eyes.
5. **Wording without unsupported promises**: no « in one minute », no « without a call »; « Du rapport
   terrain au suivi client »; reminders « ready, you read them ».
6. Kept from spec 104: the building, the morning screen, the stages, the team's screens, free plan,
   questions, closing band; French and English.

## Proof

- Independent review against `maquettes/struo-motion/criteres-v2.md` (GPT via Codex, three personas):
  first verdict « pas encore », its eight corrections applied in the mockup and here.
- Captures, both roles, computer and phone, French and English: no console error.
- `e2e/public.spec.ts` updated (four problems, new titles). `pnpm check` green.
