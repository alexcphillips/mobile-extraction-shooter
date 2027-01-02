# Profile and server

The profile is a player's stash, gear, money and progress, kept on the server. Between raids the player arranges it freely, and it must feel instant, but nothing done on the phone can make anything: only raids, vendors, the market, quests and the Hangar add to a profile, and each of those is decided on the server.

## Rules

### Stash saves
`PUT /profile` takes the whole profile, edited on the phone, so it checks the edit against the stored one and refuses it whole if any check fails.
- **Checks:** well-formed and within the stash pages the Stash level gives. Money, XP, quests, quest items, vendor standing and the Hangar are unchanged. No item there's more of, counting stacks, attachments and loaded rounds. No item found in raid that wasn't, counting the found ones in a mixed stack. No item with more uses left than one before it had, matched best to best, so meds, repair kits and keys can't be refilled or poured into each other. No armor mended by more than repair kits spent, and no max durability gained: both counted piece by piece, so neither can be poured from one piece of armor into another. Refused while the gear is in a raid, or from an old version.
- **Trusts:** where things are, how they're arranged and loaded, and settings on an item that change nothing it's worth: a folded stock, lasers off, a flashlight on, the sight in use.
- **Writes:** only the gear and the stash from what the phone sent; every other field is the stored profile's. The checks refuse a save that tried to change more, so the phone hears of it; the write is what makes sure it can't, whatever a check misses. A new profile field is the server's until `WRITTEN_BY` names it the stash's, and the typecheck fails until it's given a side.

### Found and not found share a stack
- Items that stack join whatever their marks *(user's call)*, in the stash and in a raid: two stacks that look the same and won't join read as a fault. A mixed stack keeps how many of it were found (`Item.marks`); one all alike keeps the plain flag.
- **What's worth least goes first:** a reload, a split, a sale to a vendor or a hand-over that doesn't ask for found items takes the ones not found (in a raid, the ones brought in) before any found. Listing, filling a buy order and a found-only hand-over take the found ones.
- Every change to a stack's count goes through `takeOff`, `splitOff` or `joinStack` (`packages/shared/src/inventory/grid.ts`), or its marks stop adding up.

### The knife and the vault aren't items
Every player always has both, so neither is content or saved as an item *(user's call)*: a list of items (the stash, market, admin board, a raid's results) can't show one, and no screen has to hide one.
- **The knife is only a hand** (`packages/shared/src/sim/knife.ts`): what `Gear.hand` says while it's out. Enemies never take it out. A kill with it names `KNIFE_ID`, where a gun's names its item.
- **The vault is only its grid** (`Gear.vault`), sized by the `secure-locker`.
- The gear screen draws a picture for each, from `packages/client/src/render/player-models.ts`: nothing to select, move or sell.

### Sign-in by default
Every API route needs a session unless it's named public (`PUBLIC` in `packages/server/src/index.ts`): a new route is signed-in without being told to be. A path no route serves answers not found, signed in or not. Admin routes answer not found off the dev server before the session is looked at.

### Limits on abuse
Nothing one client sends may fill D1 or spend a daily quota. Three layers:
- **The edge rule** holds back a flood of requests before it reaches the Worker, since every request that reaches it counts toward the Worker's quota, refused or not. It is set in Cloudflare's dashboard, not in code (Security → WAF → Rate limiting rules; the free plan allows one): requests whose path starts with `/api/`, counted per IP over the plan's shortest period, blocked for the same time. The threshold sits well above what a menu-browsing player sends, including friends and party polling.
- **The Worker's limits** (`packages/server/src/limits.ts`, Cloudflare's rate limiting binding, nothing stored): sign-ups and logins per IP, and every request that changes something per account, checked as the session is. A refusal is `too-many`. Counts are approximate and kept per Cloudflare location, which is enough to hold back one flooder. The numbers live in `LIMITS` and `wrangler.jsonc` together; a test keeps them equal.
- **Caps on rows per account**, for what does get written: friends and requests waiting, listings up, error reports an hour.

### Dev powers stay in dev
The admin routes, free repairs, keeping gear after a death and maps still being built need `ADMIN` on the Worker, which only `wrangler dev` sets; the cheats, the Admin page and the editors need a dev build. In production every admin route answers not found, as if it weren't there.
- Every deploy runs `scripts/prod-check.mjs` first: no Worker config, environment or deploy command sets `ADMIN`, and the built client holds no dev-only code. A deploy that fails it stops before uploading.
- An admin-only item (marked `admin`, or a spawner gun) is named in no content file but its own, so no loot table, loadout, vendor, quest or kit hands one out.
- In a server raid the cheats come from the dev build's admin page on the room socket (`?cheats=`), and the API copies them onto the player it admits only under `ADMIN`; the raid server applies them, keeps gear on a death, leaves enemies out or cuts the raid short only if every player asked, starts those who asked by a way out or with a find at their feet (`packages/shared/src/net/raid-cheats.ts`), and answers spawner guns for a player with cheats. A deployed API ignores the query, so no client can give itself one (the user's call: cheats are for checking maps in a real server raid).

## Decisions

- **Sign-in is the default, not a line per route:** pairing each route with its own sign-in by hand leaves a forgotten one open to everyone, and nothing says so.
- **The whole-profile save stays, with checks** rather than moves the server applies one by one: every state an item carries is either counted, held to what it was, or harmless to set. A new state on items needs a check here before it ships.

## Where it lives

- Code: `packages/server/src/profiles.ts`; the limits in `packages/server/src/limits.ts` and `packages/server/wrangler.jsonc`; the checks in `packages/shared/src/profile.ts` (`itemGained`, `stateGained`, `overRepaired`, `checkProfile`).
- Tests: `packages/server/src/raids.test.ts` and `packages/server/src/profiles.test.ts` (PUT /profile), `packages/shared/src/vendors.test.ts` (repairs), `packages/server/src/index.test.ts` (every route signed out), `packages/shared/src/profile.test.ts`, `packages/server/src/limits.test.ts`, `packages/server/src/admin.test.ts` and `packages/server/src/prod-check.test.ts` (dev powers).
- Tools: `scripts/prod-check.mjs`, run by every deploy. `scripts/raid-bench/server-bots.mjs` keeps its bot accounts between runs, as sign-ups are limited.

## Open questions

- **Sign-ups from many IPs.** The limits hold back one place; someone rotating IPs can still make accounts. Cloudflare Turnstile on the sign-up form (free) would stop scripts; worth it once strangers can sign up.
- **Locking someone else out.** Wrong passwords lock an account, so anyone who knows a username can keep it locked from many IPs. Lock the guesser's IP instead, or ask for Turnstile after a few wrong tries.
