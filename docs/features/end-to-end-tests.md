# End-to-end tests

Real browsers playing the real game, to catch breaks where the client, the API Worker, the raid server and the database meet. The unit tests cover the rules on each side; nothing else covers the joins.

## Rules

- **Joins, not rules.** A test belongs here only if it needs more than one of the four running. A rule of the sim, settlement or the market is tested where it lives.
- **Played as a player plays.** Clicks and keys through the screens. Only three things go round that: cheats are set before the page loads, the raid's state is read from `__raid`, and the view is turned through it.
- **Checked on the server as well as the screen.** What a raid did is settled when `GET /api/profile` says so.
- **Any error thrown in the page fails the test.**
- **Its own servers.** Each run has free ports, an empty database, and its own wrangler registry, so it can run beside `npm run dev` without touching it.
- **No retries.** A test that passes only the second time has a fault to find.

## Decisions

- **Not in `check.mjs`.** It takes a heavy slot and a browser; run it before `npm run deploy:all`. `check.mjs` only typechecks and lints it.
- **Raids are shortened by cheats, not played out.** Walking a map through live AI would be slow and random. The cheats (`packages/shared/src/net/raid-cheats.ts`) start you by a way out, put a find at your feet, or run the clock down; giving up from Settings is how a test dies.
- **A lost connection is the raid's sockets closed and refused**, not the browser taken offline, which leaves open sockets alone. A network that goes quiet without closing them isn't covered.
- **No screenshot comparisons**: the art and the screens change too often.
- **On the dev client**, since a production build leaves the cheats and `__raid` out. What only a production build does isn't covered.
- **Chromium isn't Safari on an iPhone**: audio unlocking, the Home Screen app and iOS unloading a page aren't covered.

## Where it lives

- Code: `scripts/e2e.mjs` (the runner), `e2e/game.ts` (the game as tests drive it), `e2e/playwright.config.ts`
- Tests: `e2e/*.e2e.ts`
- Tools: `npm run e2e`, `npm run e2e -- <name> --headed`; a failure's trace, video and screenshot land in `e2e/.results`
