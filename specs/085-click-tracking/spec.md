# 085 — Clicks on the public pages are counted again

**Branch**: `085-click-tracking` (base `dev`) · **Status**: delivered for review

**Found**: Umami's script is loaded with `data-auto-track="false"` (pages are counted by `trackPage`,
spec 055). That setting also switches off Umami's own handling of `data-umami-event`: from the start,
no click was counted (« see the demo », each role, call-back, plans, trial, sign-in…).

**Now**: `watchClicks()` (`lib/audience.ts`, mounted once in `__root.tsx`) sends the event of any
`[data-umami-event]` element clicked on a public page, with the same safe address (path and campaign
parameters only) and referrer (other site's origin only). A link that leaves the page (demo start,
sign-up) waits for the event, 400 ms at most, then goes; router links and `#` anchors are untouched.

The demos opened by role were already recorded by the server (`platform_event`, kind `demo_opened`,
spec 055): that remains the reference count; Umami adds where the click came from.

Proof: `e2e/public.spec.ts` « a click on a counted link reaches the audience before the page leaves ».
