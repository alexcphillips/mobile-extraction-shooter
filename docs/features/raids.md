# Raids

A raid is one trip into a map: you go in with what you carry, and what you keep depends on how you leave. Getting out is the point of an extraction shooter, so leaving has to be a plan: where your exits are, and what each one asks of you.

## Rules

### Extraction
- **Extracts aren't marked in the world** (the raid HUD's rule, ui.md → Raid HUD): you find yours on the map tab and by the place itself.
- You leave by standing in one of your extraction zones long enough. Stepping out starts it over; being shot doesn't. Which zones are yours depends on where you spawned, and rotating ones are open only in some raids.
- **A way out can stand behind a gate a switch opens for a while** (a switch row's `openFor`). The gate shuts and locks again on time, the switch works once a raid, and a count that has started finishes behind the shut gate. Enemies never pull a switch, but a squad may leave through a gate a player opened.
- **An extraction can have needs**, set per zone in the map editor:
  - **Pay to leave:** money from your balance, paid as you leave. Your balance is fixed for the raid (it can't change while the gear is in one), so the countdown doesn't start unless you can afford it.
  - **No backpack:** the countdown doesn't start while you wear one. Drop it to leave, and it stays in the raid.
- Unmet needs show on the HUD while you stand in the zone, and the map tab labels each exit with its needs, so you can plan before walking there.
- Each player pays from their own balance.
- **The server enforces both:** a result that left by a paid exit is charged, and one that breaks an exit's needs (no money, a backpack worn) is refused. The server never loads maps; the content bundle carries each map's exits and their needs.

### Closing a map
- A map can be switched off or on for everyone without a deploy, from the admin board (`scripts/admin.mjs`). The server refuses new raids there and the menu shows it closed; raids under way carry on.
- A map can need a PMC level (`minLevel` in its raid file) *(user's call)*. The menu grays it out below that, every member of a party needs the level, and the server refuses a raid start under it. Keep it at or below the level of the first quest that sends a player there.
- A map still being built (`dev` in its raid file) is closed in the live game until it's switched on.
- A draft (a dev raid tagged `draft`: terrain drafts to compare, not a map being built) never ships: its map and nav bake stay out of production builds (`packages/client/draft-maps.mjs`), so drafts cost the download nothing and can't be switched on in the live game. They're seen on the dev server.

### Choosing a map
- **No beginner map and no difficulty labels** *(user's call)*. Maps differ in size and in what they hold: a bigger map rolls more loot in all, but a smaller one is only a bit worse for its size, never far worse, and offers a different mix. The map list and raid files carry no tier or "starter" tag.
- **The deploy screen sells a map by its loot**: its loot by category and the Hangar items the player still needs, each with its odds there and a map where it rolls at least twice as often. Both come from the game's own per-raid loot math (`packages/shared/src/loot-rates.ts`), the same numbers `loot-report` and `hangar-difficulty` print, never written by hand.
- **The Hangar list leads with what this map won't give you**, then what it will, so the choice it informs is where to go next.

## Decisions

- **Paid exits take money from the balance, not cash carried** *(Claude's call, open to change)*: cash found in a raid goes into the balance as the raid ends, so nobody carries cash in, and paying with found cash only would make a paid exit a gamble on loot.
- **Extraction needs are a map feature, not a quest kind**: a quest that wants a particular exit uses the survive objective's exits (features/vendors-and-quests.md → Kinds).

### Where results come from
- **Every raid that brings loot out runs on the raid server** ([coop.md](../coop.md) C17); only the tutorial and editor play-tests run in the browser, and they save nothing. The phone sends inputs, nothing about how a raid went.
- **The raid server makes each player's result from its own sim** as they die or leave, and sends it to the API (C16). There is no route for a phone to send one.
- **The API still checks a result as if it could be wrong**: its shape and sanity limits, a death bringing nothing new out found-in-raid, the quest pouch growing by no more than the raid put out, a paid exit needing the balance.
- **A raid the player left mid-way** (a reload, iOS unloading the page) is gone back to while the raid server still holds it (its grace); one it has let go, with no result, counts as missing in action.

### The last fight
- **A hit's armor figure is the durability it cost, not the HP the armor stopped** *(user's call)*: the HP figure read as wear anyway. It's what the hit took off, never what the armor has left: a party member could pass an enemy's armor state on, and that stays hidden.
- **Bleeding out, a fall or your own grenade gets a fatal row too**, on top of the latest fight however long ago that was: you usually bleed out from its wounds. They have no row when they didn't kill you, and giving up has none.
- **The fatal row says when a hit to a limb or the stomach killed by spilling over** to the head or chest: a gut shot that empties the head reads as unfair unless the screen says why.
- **Only the two in a hit get its numbers** (HP lost, HP stopped, wear); anyone else who sees it gets the hit with the numbers zeroed (`eventsFor` in `net/view.ts`).

## Where it lives

- Code: `packages/shared/src/sim/raid.ts` (extraction points, `extractBlocked`, leaving and paying), `packages/server/src/raids.ts` (the result: charging and refusing), `scripts/bundle-content.mjs` (the map exits the server gets), `packages/client/src/ui/deploy-loot.tsx` and `map-loot.ts` (the deploy screen's loot panel).
- UI: `packages/client/src/hud/raid-hud.ts` (the extraction line), `packages/client/src/ui/map-tab.tsx` (exit labels).
- Content: `content/maps/<map>.json`, a zone's `extraction` (`pay`, `noBackpack`).
- Tests: `packages/shared/src/sim/raid.test.ts`, `packages/server/src/raids.test.ts` (extraction needs).
- Tools: the map editor, a zone's panel.
