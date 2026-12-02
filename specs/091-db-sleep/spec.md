# 091 — The database sleeps, even with Struo left open

**Branch**: `091-db-sleep` (base `dev`) · **Status**: delivered

Found while checking the Kete rule « no loop that queries the database »: the office bell read
`/api/notifications` every minute while its page was visible, and the field app refreshed its snapshot
every minute while open. An office left open on a desk kept the Neon database awake all day.

Now neither has a timer. Both read again when the person comes back to the page (focus or visibility,
at most once a minute) and, in the field app, when the network returns. New notices still arrive by
push. The two timers left do not touch the database: the voice-note counter, and the licence wait
that runs only after a purchase and stops after four minutes.

Proof: no `setInterval` that calls the server outside those two; `node bases.mjs status` the day after.
