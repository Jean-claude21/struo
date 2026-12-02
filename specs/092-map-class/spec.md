# 092 — The site menu no longer takes the map's style

**Branch**: `091-map-class` (base `dev`) · **Status**: delivered

Spec 090 named the map's grouped dots `.site-group`, a class the site sheet's menu already used: the
menu sections turned into green circles with their text overlapping. The map class is now
`.map-group`, and `src/styles.test.ts` fails when a new class opens a rule twice at the top level of
`styles.css` (the twelve repeats that already complete each other are listed in
`styles.known-repeats.json`).

Proof: screenshot of the site sheet with its menu; the new test.
