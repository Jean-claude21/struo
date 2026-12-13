# Spec 104 — The landing: the building rises

Status: built, 2026-12-13. Validated mockup: `maquettes/struo-motion/landing-final.html` (outside the
repository), chosen by the founder after a comparison with spec 101's landing.

## Why

Spec 101's landing oriented each visitor well (two roles, the real screen at once) but was quickly
forgotten. A motion reference (a builder's site where a house rises from a sketch while one scrolls)
says « construction » in a second. The compromise keeps spec 101's role choice and content and adds
the moment.

## What

1. **Hero, pinned.** The role choice and the role's title come first, on a pencil plan of a building.
   While the visitor scrolls, the building goes plan → foundations → structure → finished; each state
   wipes in through ten vertical bars (CSS masks over four stacked images, no canvas, so the plan is in
   the server-rendered HTML). On the finished building the real screen of the role lands (Today for
   the owner, the field app for the site). A stage meter reads Plan, Foundations, Structure, Finished.
2. **Owner path.** The morning screen with three notes lighting their spot; a site from plan to keys
   (six stages, the building's state beside each, copy from spec 101); the team and client screens in a
   3D carousel with the role name decoding; the free plan; the questions; a closing band.
3. **Site path.** Four gestures on a phone over a site photo; « show it to your boss » on WhatsApp; two
   questions.
4. **Kept from spec 101.** The role remembered between visits, keyboard role choice, Umami events, the
   free plan limits read from the plan, the signed-in header, sign-in link, language switch, footer.
5. **Header.** On the landing only, a floating bar with 6 px corners (the founder's request), dark over
   the dark sections. `/tarifs` keeps its bar.
6. Images: `public/landing/build/{plan,foundation,structure,built}.webp`, generated with GPT image
   (one image, then edited three times so the framing matches), 39–153 KB each.
7. Reduced motion: nothing pinned, everything shown.

## Proof

- Captures, both roles, computer and phone, French and English: no console error; no overlap between
  the header, the role choice and the stage meter at 1280×720, 1366×768, 1440×900, 1920×1080.
- `e2e/public.spec.ts` updated (staging run after merge). `pnpm check` green.
