# Raids

A raid is one trip into a map: you go in with what you carry, and what you keep depends on how you leave. Getting out is the point of an extraction shooter, so leaving has to be a plan: where your exits are, and what each one asks of you.

## Rules

### Extraction
- **Extracts aren't marked in the world** (the raid HUD's rule, ui.md → Raid HUD): you find yours on the map tab and by the place itself.
- You leave by standing in one of your extraction zones long enough. Stepping out starts it over; being shot doesn't. Which zones are yours depends on where you spawned, and rotating ones are open only in some raids.
- **An extraction can have needs**, set per zone in the map editor:
  - **Pay to leave:** money from your balance, paid as you leave. Your balance is fixed for the raid (it can't change while the gear is in one), so the countdown doesn't start unless you can afford it.
  - **No backpack:** the countdown doesn't start while you wear one. Drop it to leave, and it stays in the raid.
- Unmet needs show on the HUD while you stand in the zone, and the map tab labels each exit with its needs, so you can plan before walking there.
- Each player pays from their own balance.
- **The server enforces both:** a result that left by a paid exit is charged, and one that breaks an exit's needs (no money, a backpack worn) is refused. The server never loads maps; the content bundle carries each map's exits and their needs.

### Closing a map
- A map can be switched off or on for everyone without a deploy, from the admin board (`scripts/admin.mjs`). The server refuses new raids there and the menu shows it closed; raids under way carry on.
- A map still being built (`dev` in its raid file) is closed in the live game until it's switched on.

## Decisions

- **Paid exits take money from the balance, not cash carried** *(Claude's call, open to change)*: cash found in a raid goes into the balance as the raid ends, so nobody carries cash in, and paying with found cash only would make a paid exit a gamble on loot.
- **Extraction needs are a map feature, not a quest kind**: a quest that wants a particular exit uses the survive objective's exits (features/vendors-and-quests.md → Kinds).

### Where results come from
- **Every raid that brings loot out runs on the raid server** ([coop.md](../coop.md) C17); only the tutorial and editor play-tests run in the browser, and they save nothing. The phone sends inputs, nothing about how a raid went.
- **The raid server makes each player's result from its own sim** as they die or leave, and sends it to the API (C16). There is no route for a phone to send one.
- **The API still checks a result as if it could be wrong**: its shape and sanity limits, a death bringing nothing new out found-in-raid, the quest pouch growing by no more than the raid put out, a paid exit needing the balance.
- **A raid the player left mid-way** (a reload, iOS unloading the page) is gone back to while the raid server still holds it (its grace); one it has let go, with no result, counts as missing in action.

## Where it lives

- Code: `packages/shared/src/sim/raid.ts` (extraction points, `extractBlocked`, leaving and paying), `packages/server/src/raids.ts` (the result: charging and refusing), `scripts/bundle-content.mjs` (the map exits the server gets).
- UI: `packages/client/src/hud/raid-hud.ts` (the extraction line), `packages/client/src/ui/map-tab.tsx` (exit labels).
- Content: `content/maps/<map>.json`, a zone's `extraction` (`pay`, `noBackpack`).
- Tests: `packages/shared/src/sim/raid.test.ts`, `packages/server/src/raids.test.ts` (extraction needs).
- Tools: the map editor, a zone's panel.
