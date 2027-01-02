# Roadmap to v1

**v1 =** PvP raids with AI fill that are fun to play on an iPhone (the plan for going online is [coop.md](coop.md)):
- one handmade map, built in the map editor;
- the full loop: stash → vendors and quests → raid → extract or die;
- persistence on the server;
- the map and item editors working well enough to make more content.

Weekly challenges and trading are post-v1.

## How to use this file
- Each session below is sized for one Claude Code session. Start a session with "Do session N from docs/roadmap.md", in a fresh conversation (`/clear` between sessions).
- Read only what the session needs: its **Read:** line if it has one; otherwise the feature doc in [features/](features/) for the work (see [README.md](README.md)). A **Read:** line naming `design/…`, `tech/…` or roadmap-done notes means the archived doc under the `docs-archive` git tag (README → The archive); search it for the topic, don't read it whole.
- This file holds open work only. Finished sessions are deleted; `git log` keeps the history.
- At the end of a session:
  - delete the finished session from this file (keep one line under its milestone only if later sessions depend on what it built);
  - record changed purpose, rules or decisions in the feature's doc, following [README.md](README.md). Don't record values or history.
- **Every new item stat goes into the item editor in the same session that adds it** *(the user's call)*, so all of it can be configured there.
- If a session is too big, split it here before starting rather than leaving it half done.

## Milestone E: content and release

- 31 finished sessions.

- [ ] **19b. The first real map.**
  - Claude drafts a one-page brief (points of interest, extractions, routes, key rooms) and a rough first version as data; the user reshapes it in the map editor, and Claude fixes the editor where it gets in the way (the user's call, 2026-10-30).
  - What the map needs that isn't built: enemy spawns kept away from the player's spawn, doors fitted into a wall's gap, **vaulting through standard-height windows** (design.md → Movement; the user's request, 2026-10-30: a simple scripted move, no complicated animation).
- [ ] **19c. The first content set.**
  - Items, prefabs, loot tables, enemies and a boss, and vendors, fitted to the map. Quests have their own section (Quests).
- [ ] **20. Polish and v1 release.**
  - Performance pass on the phone, balance pass, bug fixes.
  - Deploy, install from the home screen, play-test with a friend.

## The AI rework: scavs, PMCs and Jug (planned 2026-11-07 with the user)
The design is in design.md → AI → Scavs, PMCs and bosses. Scavs and PMCs first; **Jug last**, since he reuses squads, suppression, grenades, voice lines and the hunt. Every number is a first guess to tune in play, and each session checks the AI in the sim on Northpoint, including the tick cost with everyone present.

- 22 finished sessions.

**PMCs that play like players (planned 2026-12-27 with the user, on Claude's reading of the code).** Testers said the AI PMCs' calm state (how they move about and what they do) and their fighting are unusual and far from Tarkov's polish. The AI has the moves (cover, flanks, suppression, grenades, routes, looting); what gives it away is that nothing it does depends on where it is or how things stand. Calm, a squad glides at one pace along the shortest path, looking straight ahead, in a fixed triangle, and everyone searches at once with nobody watching. Fighting, it picks by dice and timers (`holdChance`, `pushChance`, `AI.expose`) whatever its health, numbers or cover. PMCs first, in this order; the scav sessions after. Each session adds its scenario to `packages/shared/src/sim/tactics.test.ts`, runs `raid-runner.measure.test.ts` and `shots-to-kill.measure.test.ts` before and after (PMC survival, fight lengths and step time must not get worse by accident), is judged by spectating a squad through a raid, and writes its rules into features/ai.md. New `AiState` and `SquadState` fields are optional (`AI_OPTIONAL`) or raise `CHECKPOINT_VERSION`. **Read:** features/ai.md; in `packages/shared/src/sim/ai.ts` and `routes.ts` only the functions each session names.

- Finished: AI-23 (route travel: `TRAVEL`, `NavGrid.clearance`), AI-24 (loose squads, crossing by turns: `SQUAD.loose*`), AI-25 (working a stop: `PLACE`), AI-26 (PMC contact: `CONTACT`, `skill.contact`), AI-27 (the fight read, breaking off, wary after: `READ`), AI-28 (the hand: `AIM`), AI-29 (holding for footsteps: `HOLD`, `voice.heard`), AI-30 (scav nerve: `NERVE`, `skill.nerve`), AI-31 (lean peeks, corner angles, crouched holds: `LEAN`; prone and jumping left out), AI-32's cover (`NavGrid.cover`, used by `findCover`, `findFlank`, `findVantage`) and AI-32b (spots to hold: `NavGrid.over`, `SPOTS`; spots by hand: `aiSpot` markers, `NavGrid.spots`), AI-33 (squad temperaments: `TEMPER`, `SquadState.temper`; cover in the read: `READ.cover`), AI-34's role (the lookout: `LOOKOUT`, `skill.lookout`, `scav-lookout`), AI-35 (the other gun: `OTHER_GUN`, a loadout's `sidearms`), AI-36 (scavs go through bodies: `SCAVENGE`, `skill.scavenges`, `SimState.picked`), AI-37 (squad talk: `TALK`, `say`, the `voice` block's lines), AI-38 (shot at by someone unseen: `NOWHERE`, `fromNowhere`, `takeShelter`), AI-39 (doors shut behind a squad, opened from beside the frame, a shut door found open: `DOORS`, `closeDoor`, `SquadState.shut`); rules in features/ai.md → Traveling a route, Moving as a squad, Working a place, Cover and firing spots, Contact, Reading a fight, How it aims, Holding for footsteps, Scavs lose their nerve, Leaning and crouching, Temperaments, Lookouts, The other gun, Scavs take from the dead, Talk you can act on, Shot at from nowhere, Doors. Their paces, spacings and chances are first guesses: tune them in play before building on them.
- [ ] **AI-34. Lookouts on the maps, and the PMC marksman.** The lookout role is built (features/ai.md → Lookouts: the `scav-lookout` type, `skill.lookout`, the `overwatch` kind of `aiSpot`), and no map has one. Left: place lookouts and their overwatch spots on Calder and Blackwater as map work (each perch answerable: a way up, cover on the approach), then judge the first miss as a tell in play and add a glint on the client if it isn't enough. A lookout notices a far target no sooner than any scav: give it a longer eye if it sleeps through a player in the open. The PMC marksman style waits on the user (the question below).

**Questions for the user (PMCs that play like players):**
- AI-25 lets a PMC squad hold a spot over the way in after searching a stop, sometimes, for well under a minute (`PLACE.hold*`, Claude's default). Keep, lengthen, or drop the camper?
- The scav's line on hearing someone (`scav-heard`, AI-29) is a made sound in the PMC callout's manner, written without being heard: listen to it in play and say whether it reads as a voice, or where a better one should come from.
- How long a PMC stays wary after a fight (AI-27): minutes (Claude's default), or the rest of the raid?
- The squad lines (AI-37: reloading, a mate down, pushing, falling back, lost sight, and the PMC's `heard`) are synthesized stand-ins with no words, told apart only by rhythm and pitch, written without being heard. Listen in play: if they can't be told apart, the feature tells a player nothing, and it needs recorded or generated spoken lines. Where should those come from?
- AI-34 lifts the no-marksman rule for a role that fights its own way. Scav lookouts only, or a PMC marksman style too?
- **Cover and how long PMCs live:** with real cover (AI-32), fights between AI last longer and PMCs died a little more often in six Calder raids, within the spread between seeds. Settle it with the question on PMCs surviving the raid before tuning either.

**Questions for the user (raised while planning):**
- ~~Does Jug kick open **locked** doors?~~ No: unlocked only (the user's call, 2026-11-08).
- PMC names in the damage log ("Halvorsen (PMC) shot you…"), or just "PMC"? (AI-3 went with "PMC" for now.)
- No medium backpack exists, so PMCs carry a small or a large one (AI-3). Add a medium backpack item?
- ~~How often Jug is in a raid (the yard boss is 60%)?~~ 15% (the user's call, 2026-11-08), then 40% the same day (the user's call).
- An industrial loot table (tools, tape, fuel, bolts) needs new items; worth adding for scavs? (2026-11-11: filled, and scavs roll it at 1.)
- ~~**(AI-4) PMCs don't survive the scavs.**~~ The user's call (2026-11-08): they fight scavs only when they meet them (AI-9). **Still open:** every PMC is still dead within about 12 minutes, 40% of them to rival PMC squads in the first 2 minutes (squads start at player spawns and their routes meet). They already ignore each other's gunfire (AI-9), so they meet because their routes cross. **The user's call (2026-11-08): PMC against PMC is fine; routes keep squads apart early** (AI-9).
- ~~**(AI-14) PMCs still kill Jug on his ground**~~ AI-15 and AI-16 (PMC spawns, no blunt damage): Jug lives 3 of 6, PMCs kill each other once in 6 raids.
- ~~**Scavs against armor** (AI-16)~~ Fine as it is (the user's call, 2026-11-08). AI-11 kept too.
- ~~**(AI-18) Without Jug, rival PMC squads kill each other early**~~ AI-19's areas: 3 killed by rivals in the first 5 minutes (12 before).
- **PMCs are all dead by 15–20 minutes** (AI-9's and AI-10's measurements): attrition against scav waves, not the PMC count or squad size. Healing and better cover (AI-10) raised their kills (49 to 60 a 6-raid run) but not their survival: they win about 2.5 to 1, and meet more scavs than that. Sharpening them against scavs doesn't help either: a far harder scav handicap (AI-11) gave the same 15 minutes. Fewer scavs or slower refills, routes that keep PMCs off scav ground, or accept it (you mostly meet them early)?
- ~~**(AI-4) Path-search spikes**~~ Done as DS-4: long paths plan on a coarse graph of regions first, then search only that corridor; built at load, one detailed search per path *(user's calls)*. Rules and reasons in features/ai.md → Long paths. On the Mac, Port's long searches now all reach their goal at about 1 ms (most gave up at the budget before), and Silver Creek's raids no longer have a search over 5 ms.
- **(DS-4) Fewer AI-vs-AI kills?** After the coarse graph, 12 headless raids (on a map since deleted) had fewer scav and boss deaths to PMCs (wide spread, may be chance). Check whether PMCs now really go round the boss's ground early, as `ROUTES.bossPath*` meant, before tuning anything (features/ai.md → Open questions).
- **(AI-4) Switches:** should PMCs open switch doors (the main shutter's siren, the fire exit's chain) to leave? Today they skip those extractions.
- **(AI-7) PMCs kill Jug early.** In all 4 peaceful raids a PMC squad killed him within 6 minutes (as early as 46 s): bold and charging, he walks out to their gunfire and straight at a squad of 2–4, and his armor is only head and chest. Intended (PMCs thin him out, as they do in Tarkov), or should he leave PMCs be unless they come onto his ground or shoot him, or be tougher against AI?
- ~~**(AI-7) Enemies face −z on their first tick**~~ Fixed 2026-11-08 (AI-8 → Follow-up), with a wider arc search so the roof throw still works.
- ~~**Enemies never treat their wounds**~~ (found 2026-11-08: Jug won against every PMC squad in 3 of 6 raids, then bled to death 8–11 minutes in). **The user's call (2026-11-08): no healing.** Jug is meant to be aggressive, not to stop and heal; bleeding out after a big fight is fine.

## PC controller (planned 2026-11-08 with the user)
A PS4 controller (DualShock 4) on a PC browser: raids **and** every menu and inventory action, with no mouse needed. **PC browsers only for now** (Chrome first, then Edge and Firefox); not the phone, not Safari (the user's call, 2026-11-08). The user accepts a common shooter layout, as long as everything the game needs fits. **Stop and call out problems** (too few buttons for an action, something a pad can't reach) instead of quietly working around them. See design.md → Controls → Controller (PC).

**Button budget (Claude's count, 2026-11-08):** the raid uses 19 actions besides moving and looking: fire, aim, sprint, jump/vault, crouch, prone, lean left and right, reload, use (also held, for switches), bag, the four hand slots, heal (tap; hold opens the picker), grenade (the same), detonate C4, put out fire, and settings. The debug keys 7 and 8 stay keyboard-only. A DS4 has 16 usable inputs in the standard mapping, plus touchpad click (button 17 in Chrome). The PS button belongs to the OS. **On macOS, Share takes screenshots** (System Settings → Game Controllers), so it can't be used either. With doubling up (tap/hold, and context: use only when a prompt shows) it **fits with nothing left over.** Any new action (fire mode, flashlight, inspect, a map key) will need a hold-modifier or a radial menu. Raise that when it comes up.

**Layout (the user's OK, 2026-11-08):**
| Input | Raid | Menus (virtual cursor) |
|---|---|---|
| Left stick | move (partial push walks) | move the cursor |
| Right stick | look | scroll the panel under the cursor |
| R2 / L2 | fire / aim (hold or toggle, per the aim setting) | — |
| L3 / R3 | sprint / take out the knife | — |
| ✕ | jump, vault, get up from prone | click (hold and move: drag) |
| ○ | crouch (per the crouch setting); held, prone | back / close (as Esc) |
| □ | use when a prompt shows, else reload; held: keeps using (barricades) | quick move (as a double-click) |
| △ | tap: switch primaries; hold: sidearm | rotate while dragging; else details (as a right-click) |
| R1 / L1 | grenade / heal (tap uses, hold opens the picker; the stick picks) | next / previous tab or stash page |
| D-pad ← / → | lean left / right (per the lean setting) | move the cursor one tile |
| D-pad ↑ / ↓ | detonate C4 / put out fire | move the cursor one tile |
| Options | settings | close the screen |
| Touchpad click | bag | close the bag |

- **The lean problem:** a stick player has no free thumb for leaning. On the D-pad it means letting go of the move stick, which is fine with **toggle** lean (the default: one tap, then back to the stick) and poor with **hold** lean. The other common layout (Siege-style: L3/R3 lean, sprint by pushing the stick to its rim like on touch) frees the D-pad, but at the rim you'd sprint by accident and be heard 35 m away instead of 20. **Decided: D-pad lean** (the user's call, 2026-11-08).

- 3 finished sessions.

- [ ] **CP-4. Controller not picked up (reported 2026-11-08, Chrome over HTTPS in prod).**
  - Diagnostics added: `input/pad-diagnostics.ts` (pure `diagnose`: no API / blocked by permissions policy or a frame / no pad listed yet / non-standard mapping / ready; `padLog` of connect events, started in main.ts) and `input/pad-test.ts`, a live plain-DOM panel (every pad slot's id, mapping, buttons lit, axes; the input mode and what last switched it; Copy report). Opened from **Settings → Controller → Test controller** (the section now always shows off touch) or `?padtest`. `input/mode.ts` records the cause of each mode switch.
  - New setting `inputPreference` (auto / controller only): with a pad listed, keys and the mouse don't take the mode from it; touch always does, so a phone that synced it stays playable.
  - **Next:** the user's copied report decides the fix (e.g. a fallback map for a non-standard DS4, or a header change).

## The Hangar (planned 2026-11-07 with the user)
The design is [hangar.md](hangar.md). The material items and loot tables are the user's.

- 9 finished sessions.

- [ ] **Re-evaluate where high-tier Hangar inputs come from** (the user's ask): check every upgrade input against hangar.md → Where required items come from (3+ tables, 2 maps, or sold), then place or swap. Known gaps: `microreactor` (only `mythic-military`, a long shot at the army's loose spots), `the-tempest` (one painting spot a map, rare), `pool-pump-impeller-assembly`, `wide-angle-lens` (1 table each), `industrial-air-duct-fan` (2 tables). `scripts/loot-report.mjs <map> --items <rarity>` shows what rolls where. **Read:** hangar.md → Where required items come from.

- [ ] **Migrate old stashes before H4 ships**: stored pages and vaults are reshaped on load, but a full old stash could fail its check. Prod is no longer wiped (the user's call), so H4 ships with a migration and a test on a full old-format stash.

## More Hangar modules (planned 2026-12-09 with the user)
What each is for and gives is in [hangar.md](hangar.md) → More modules. They don't depend on each other, but HM-2 waits for scav runs.

- [ ] **HM-2. Scav quarters.** Built **only after scav runs are open and SR-6 has measured what they pay** (Scav runs, below). What it gives is in hangar.md. **Settle with the user first:** the levels and what each costs.
- [ ] **HM-3. Trophy wall.** A page of slots and counters, items given up through the server, and what cosmetics it unlocks (ask the user; the game has none yet).

## Firing range (tabled by the user; don't start it until they bring it back)
- [ ] **FR-1. Test your loadout.** A button in the stash opens a small range to try what you're wearing. Free from the start, not a Hangar module *(user's call)*. Nothing is used up or brought out, and it gives no XP or quest progress (no result sent to the server). **Settle with the user first:** whether it also has a rack of vendor guns to try (Claude's suggestion: most guns are only bartered, so players trade for them blind), and which targets it has.

## Injuries between raids (planned with the user)
The design is [recovery.md](recovery.md): read it for every session here. **Settle its To confirm list with the user before RS-2** (the level costs before RS-4).

- [ ] **RS-1. Measure how hurt players extract.** The measuring is built: a raid's result keeps the body of a player who ended it alive (`RaidBody`), changing nothing for them. **Left:** once it's deployed and people have played on it, run `node scripts/raid-injuries.mjs`, go through the figures with the user, and set Doc's markup and the speed of rest. If nearly everyone comes out in the same state, rethink the feature before RS-2.
- [ ] **RS-2. The body on the profile.** The format, migration and test; every raid ending in the table; deploying with the body you have; rest over time. Ships together with RS-3, or players would be hurt with no way to heal.
- [ ] **RS-3. Healing.** Quick heal and Doc in shared code and on the server, with tests (the meds chosen, Doc always dearer than the meds, nothing taken from worn gear or the vault). The shared panel on the results screen and in the lobby, and the Deploy warning.
- [ ] **RS-4. The Recovery station.** The module's three levels, faster rest by level, and its page. **Waits for** the user's costs.

## Raid events (planned with the user)
One event a raid, from the map's pool, the same for the whole lobby. The rules are in [features/raid-events.md](features/raid-events.md): read it for every session here. Manhunt is parked in [manhunt.md](manhunt.md).

- [x] **EV-0. The bank, planned again from nothing.** Built on East Avenue from `scripts/calder-bank-plan.mjs`; its rules are in calder.md → Major places. The old plot is a shut building.
- [ ] **EV-1. Events, and the bank job for players.** A map's event pool as content, one rolled at the raid's start on the server and kept in the sim state (a checkpoint version step); pieces and loot that are there only when their event is on (the drill, the second vault's finds), collision and nav included; its icon and name on the map tab; the drill placed where the bank's plan has it (the builder leaves it out today), the second vault's boxes and finds, its round door (`vault-door-round`) and its entry in `rooms-keep.json` taken away; the drill started and stopped by anyone, its progress kept, its sound with a reach (a switch's noise is heard map-wide today), and the second vault's door opening when it's through. The loot rates count the vault at its event's odds. **Not switched on in the live game until EV-2.**
- [ ] **EV-2. AI squads play the event.** The event as a stop on a squad's route, hearing it (the AI's hearing takes no part in switch noises today), the careful approach by both ways down, starting the drill, guarding while it runs, taking the find and leaving with it. A player's running drill is left running and fought over. Sim tests for each, and headless raids counting how often a squad comes, finishes and gets out.
  - **Read:** features/ai.md.
- [ ] **EV-3. Judge the bank job in play, with the user.** How long the drill takes, how often squads come, whether the lobby can be held and attacked, and what the second vault should pay. Settle this before building another event.
- [ ] **EV-4. The rest of the pools.** Agree the table in raid-events.md → Open questions with the user, then one session an event, the Blackwater container first. **Waits for** EV-3.

## Calder (planned 2026-12-09 with the user)
A five-party city map that sets the bar on its own: an abandoned evacuation point in a business district. Purpose, places and rules: [features/maps/calder.md](features/maps/calder.md). Every session re-runs the generator, passes the overlap check and reads `node scripts/map-report.mjs calder --compare port` before handing over.

- Finished sessions: CA-1 to CA-7, CA-9 and CA-10; CA-8 dropped (the user's call).

A review against the plan-first standards (map-work.md) found Calder passes its gates but its insides and outsides predate them. `node scripts/map-rooms.mjs calder --all` lists every room.

- [ ] **CA-15. Calder's places, judged and re-planned** *(user's call: many are low quality beside Blackwater's)*. The streets, spawns, extracts, plaza and theme stay. First judge every place in the game by level-design/reviewing-a-poi.md and mark it keep, rework, replace or cut; then settle the site plan once, with the user; then rebuild one place at a time from its own plan sheet. **Ahead of CA-12 and CA-13**, which may be spent on buildings that go.
  - **Decided** *(user's calls)*: the hunting store is deleted; the gas station's repair bay closes so the two don't compete; the bank is planned again from nothing (EV-0), its place settled in this site plan.
  - **The site plan is approved** *(user's call)*: `node scripts/calder-rework-plan.mjs` draws it, a fire station in the southwest corner included. Build order: mechanic depot, bank, southwest corner, supermarket, then the rest; the hunting store stands until the fire station is ready. The bank's front doors go at the south end of its plot, where two squads' walks come out nearly even; at the north end the east spawn has it to itself.
  - **The mechanic depot is built** (calder.md → Places). **The bank is built** (EV-0). Next: the southwest corner's fire station. The phone repair closes with it, as the site plan says. The gas station's repair bay still has to close.
  - **The hunting store's loot goes with it** *(user's call)*: its scopes and civilian guns move nowhere, not to the fire station or the pawn shop. The fire station has a draw of its own. Its plan sheet: `node scripts/calder-firehouse-plan.mjs`.
  - **Read:** map-work.md; calder.md; port-lessons.md.
- [ ] **CA-12. Outsides that say what the building is.** The office's plaza face and the shops read as boxes with one sign beside the hotel, the museum and the hunting store; none is dressed with the kit (`dresser`). Each by exteriors.md, its own look, named from the street.
  - **Read:** exteriors.md; calder.md → Places.
- [ ] **CA-13. Rooms the review found.** The shops' floors holding little for their size (one shop at a time from a plan in `scripts/calder-shop-plans.mjs`, each judged for its play first; all done but the west half of the gas station's forecourt, which is still open paving with long lines, where a car wash would need new prefabs; bot raids' extraction on Calder swings threefold from one shop's rebuild to the next at the default raid count, so judge a scav or spawn change here on a longer run).
  - **Read:** planning-a-building.md; port-lessons.md → Rooms.
- [ ] **CA-14. Loot in reach by spawn.** The north spawn's reach holds far more than the south-west's and the east's (`node scripts/loot-heatmap.mjs calder`). The heat map's warnings are set against Calder itself, so they can't see it; decide a limit of Calder's own, then move loot or spawns and run the bot raids.
  - **Read:** calder.md → Edge band and spawns; level-design/checking.md → Spawns.

## Downtown (planned with the user)
The city map meant to replace Calder. Purpose, rules and open questions: [features/maps/downtown.md](features/maps/downtown.md). Its bones and outsides are built from the user's picture, with the riverwalk below them.

- [ ] **DT-1. The user's walk of the bones.** Their notes on the layout, the outsides, the riverwalk and its crossings.
  - **Read:** downtown.md.
- [ ] **DT-2. The insides.** Every place is built from its plan sheet; what is left is the passes over the whole map. The bank with its vault level, the luggage shop, the headquarters, the small places round the plaza, the police station, the hotel, the department store and the small places on the streets, on the far bank and in the riverwalk's walls are built; the locksmith's key, the armory's (sometimes at the station's front desk), the card room's (sometimes in the hotel's cloakroom) the fur vault's (sometimes in the store's cash room) and the arms store's (always in the security company's key room), and all their loot, lighting and AI come with the map's own passes, and the vault stays shut until EV-1. Sightlines, starts, enemies and loot come after.
  - **Read:** map-work.md; planning-a-building.md; downtown.md.
- [ ] **DT-3. How bodies move in water** *(the user wants it reworked, later)*. Today it only slows a walk. Agree with the user what it should do first; Downtown's river is where it will show most.
  - **Read:** downtown.md → The riverwalk; `waterDepth` and wading in `packages/shared/src/sim`.

## Map tools (planned 2026-11-12 with the user)
Tools for building many maps together: faster loops, better-measured layouts, less repetition, fewer tokens. MK-1 to MK-6 are done. The rest land when a map session needs them. **Kit rule: a generator piece written once lives in its map script; written a second time, it moves to `scripts/mapkit/` with a sim test** (tech/editors.md → Map kit). Tool decisions go in tech/editors.md (editor and board) and level-design.md (the report's measures and yardsticks).

- 6 finished sessions.

- [ ] **MK-7. Plan variants.** For a room or building, generate several plans into a numbered top-down sheet (with each plan's report numbers: entrances, longest line, cover count), the user picks by number, and the pick is written into the map. For a map's stores and in-between pieces.
  - **Read:** MK-3 and MK-4's notes.
- [ ] **MK-8. Editor overlays.** The report's heatmaps (long lines, open patches, AI sight coverage) painted on the ground in the map editor, updated after an edit settles, so a problem shows while reshaping.
- [ ] **MK-9. Make the face check a gate.** Every prefab passes `node scripts/coplanar-faces.mjs --prefabs` (it meets every face at any turn, skips invisible colliders and faces lying against a box, so it replaces `prefab-flicker.mjs`, whose remaining hits are those). Make it a gate in the content test for prefabs, then retire `prefab-flicker.mjs`. Maps and item models still list pairs (see MK-10).
- [ ] **MK-10. Coplanar faces in the tutorial.** `node scripts/coplanar-faces.mjs --maps` lists flush faces of two colors that tear. Generators pull their own boxes' and cylinders' faces back before writing (mapkit/generated.mjs); the tutorial has no generator, so fix its pairs by hand: walls, prefabs set flush, as Port's container spacing, kitchen run and customs wall were. Port passes.
  - **Read:** tech/editors.md (navigation overlay); MK-4's notes.
- [ ] **MK-11. Flow runs.** Headless raids (AI-9's runs) with simple player bots (spawn, a POI, an extraction) logging positions, fights and deaths to heatmaps: where fights happen, which routes get used, which areas nobody visits. A pointer, not a verdict: bots don't play like the user.
  - **Read:** AI-9's notes (archive); design/ai.md.

- [ ] **MK-12. Extracts you find by sight.** The raid no longer marks extracts in the world (ui.md → Raid HUD), so each must read as an exit from the place itself: a kit in `scripts/mapkit/` of things that belong there (an exit sign, a lit gate, a flare stand, a painted arrow), set by each extraction zone on Port and Calder. Agree the kit and how each kind of extract looks with the user first; a paid or no-backpack exit should look like one.
- [ ] **MK-13. Detached parts in shipped prefabs.** `node scripts/prefab-detached.mjs` lists prefabs whose parts hang joined to nothing (vehicle mirrors and flaps, stair and tank details, debris). Fix the real gaps in each prefab's own script or with `write-prefab.mjs --replace`; keep wall-hung parts and deliberate debris in `scripts/mapkit/detached-keep.json` with the reason. Then make it a full gate in the content test, like MK-9.
  - **Read:** docs/props.md; features/raids.md (Extraction).

**Token habits for map sessions** (in force now; CLAUDE.md's lean-token rule applied to maps): query maps and prefabs with scripts (`map-report`, `prefabs.mjs`, a `node -e` over the JSON), never read a map file; read a map's summary in its design file, then search; one report table per check, not logs; roadmap notes a few lines, detail in the map's design file.

## Characters: our own body and animations (planned 2026-11-12 with the user; reworked 2026-11-13 onto our own systems)
Replace the Quaternius mannequin and clips with our own, **before the real armor and equipment models**, so gear is modeled against the final body. The pack is CC0, so this is for fit and look, not licensing. **Claude authors the body, poses and clips; the user only reviews them** in a viewer (no editing tools: the user won't hand-edit models or clips, and Claude works from scripts, numbers and pictures; the user's call, 2026-12-14). Design: design/overview.md → Characters (look target, body plan). Read: that section, tech/client.md (character rendering), [props.md](props.md) → Worn gear.

**Our own systems, not the pack's (2026-11-13, the user's call):** our own skeleton in `content/`, our own clip format and player, no GLB, `GLTFLoader` or `AnimationMixer`. Reuse what exists: body pieces are item-model parts made in the **item editor** (palette, budget, faceting), pictures come from **`item-shot.mjs`**, the clip viewer is a tab of the item editor. **The pack stays the default** behind `?body=own` until CH-5 lands legs and stance, so the game is never left in a T-pose.

- 21 finished sessions (CH-1 to CH-6c).
**Order (the user's call, 2026-12-14):** CH-5 onward, so clips are authored on the final skeleton.
**CH-6, upper-body actions,** played over any stance, split by what tells another player most (the user's call): reloads, then meds, then the hold, then the knife and throw. Recoil, hands on the gun (IK) and turning to the aim stay in code. No animations for searching, packing mags, levers or anything else another player doesn't see (`net/view.ts` decides what they see). **The gun hold was retuned in CH-1** (sights at the eye, butt in the shoulder; tech/overview.md → Characters); knife ready, slash and empty hands are code poses there too; the hold is shaped by keys over the look (`content/holds`); each gun's arm zones are its own, drawn at each aim and pitch (`sim/zone-table.ts`). After any hold change: `node scripts/anim-check.mjs --zones`, then re-measure shots to kill.
- [ ] **CH-6d. Knife and grenade.** Knife ready and slash as clips or keys (the slash starts and ends with a jump from the ready pose, and passes close by the guard hand), and the grenade throw. Also the hands' turns on the gun (`HANDS` in `render/skeleton-pose.ts`); the fist on the knife is done (`render/knife-hold.ts`).
- [ ] **CH-7. Drop the pack.** Remove `mannequin.glb`, `scripts/build-character.mjs`, the GLB loading, the `@gltf-transform` and `meshoptimizer` dependencies if nothing else uses them, and update the docs. `/perf` and the map view (`dev/map-view.ts`) still draw the pack's mannequin: move them to our body first, so perf's character cost is ours.
- [ ] **CH-8. Guns and arms pull in at walls.** Standing or crouched by a wall, a gun and the arms holding it are drawn through it (only the hits are stopped, `hit-zones.ts` → `throughWall`). Pull the hold in or lower it as the wall nears, as Tarkov does, in the sim (a state the zones and the muzzle follow, so it can't be shot from) and in the drawn pose, then drop `throughWall` if nothing still needs it. Not by pushing the body off the wall *(the user's call)*: tried, and an AI facing its target across a wall's end stuck rounding the corner. **Read:** [features/movement-and-controls.md](features/movement-and-controls.md) → The body's room by walls; `sim/body-fit.ts`.

## The next port map (planned 2026-12-18 with the user)
A new port map built on what Port taught (port-lessons.md): smaller than Port, larger than Calder, six parties and eight PMC squads, not square, terraced ground, every building's job and rooms planned and sized before any geometry. Port itself is deleted (git tag `port-archive`).

- [ ] **HB-2. Finishing the places.** Every place on draft C stands with its outsides, grounds and loot, each from its own plan script and builder (`scripts/blackwater-*-plan.mjs`, `scripts/blackwater-*.mjs`). Still open:
  - **Customs' Long Room** stays empty for now: judge its cover once it can be walked.
  - **Customs is over its worth in the loot plan** by about what its document drawers hold; settle it with the filing cabinets, not by thinning its other rooms.
- **Blackwater's baked light is less true than Calder's**: `node scripts/light-probe.mjs blackwater` finds the light drawn on its floors further from the true light than Calder's. Find the cause before judging it by eye.
  - **The Dorms' halls:** block 1's straight hall is one long line between its two end doors, and block 2's west hall another between its west end door and the corner's (settle how to break both); rails on the stairs; the corner lounge looks down the west hall.
  - **Read:** maps/blackwater.md; port-lessons.md; level-design.md; exteriors.md for each building's outside.
- [ ] **HB-4. The Marshal's men, judged in play.** Built ([features/bosses/marshal.md](features/bosses/marshal.md)) and not yet seen in a raid: their names, looks and kits, how often they're in, and how hard they are. They have no `overwatch` spots on Blackwater, so the marksman ducks between shots; marking some in the woods is map work (none may look onto a spawn, a top place or the quays). Their circuit takes in only the east pines; the west woods have none.
- [ ] **HB-5. Opening Blackwater.** The eleven quests are written (`blackwater-` ids) and not yet played: judge their text, rewards and the two new quest items (`radio-log`, `patient-list`) in a raid. The raid is open.

## The Serova lab (planned 2026-12-27 with the user)
The third map: an enclosed biotech lab on three levels for five squads, where medical loot comes from. Purpose, rules and open questions: [features/maps/serova-lab.md](features/maps/serova-lab.md). A concept sketch of all three levels, to scale, is [reference/serova-lab-sketch.svg](reference/serova-lab-sketch.svg). Nothing is built.

- [ ] **SL-1. The calls that shape the plan.** With the user, before any drawing: the map's name and id, its tier and whether entering costs something, which of Port's lessons bend here (draws apart, map-wide alarms), and the three ideas the sketch leans on (fog, water, machine noise). Each goes into serova-lab.md.
  - **Read:** maps/serova-lab.md → Open questions.
- [ ] **SL-2. What an indoor map costs.** A test block of stacked rooms with glass, measured before the map is planned to depend on it: draw calls with levels above and below, the light bake with no sun indoors, the nav bake across stairs and a gantry.
  - **Read:** features/rendering-and-performance.md; features/lighting.md; features/ai.md.
- [ ] **SL-3. The plan sheet, block by block.** The sketch redrawn as plan scripts and sheets at scale, one block of one level at a time (the clean-room block, the chamber block, the middle, the freight hall, then the levels above and below). Each is judged for its play before the next, starting with the faults the sketch still has, and goes to the user as ranked findings with the sheet.
  - **Read:** map-work.md; maps/serova-lab.md; level-design/planning-a-building.md; level-design/reviewing-a-poi.md → Judging the play.
- [ ] **SL-4. Building it.** After SL-3: each block from its own plan script and builder, as Blackwater's buildings are, with the map gates and before and after shots on every hand-over.
  - **Read:** map-work.md; props.md.
- [ ] **SL-5. Serova's look.** The brand color and sign, the stripe on the medical items that carry it, and the keys as items.
  - **Read:** props.md; maps/serova-lab.md → The company.
- [ ] **SL-6. Loot and opening.** Loot last, for the whole map: the medical, electronics and intel lean, the key rooms and where their keys turn up, `node scripts/loot-check.mjs`. Then the spawns, the ways out and their switches, the raid file, and quests of its own.
  - **Read:** features/looting/map-loot.md; features/raids.md.

## Environment: woods, ground and rocks (planned 2026-12-19 with the user)
The natural ground between places, made with care: a new kit, authored woods, blended ground. Rules in [features/environment.md](features/environment.md). First used on the next port map (draft C).

- [ ] **EN-4. Wind.** Foliage sways on the graphics card; no per-frame CPU work.
- [ ] **EN-6. Woods on draft C.** Stands drawn on the plan with jobs and densities, every tree and clump placed, the named landmarks, clutter patches filled by rule; a check for trees on roads, in buildings, on steep ground or overlapping; draw calls and frame cost measured on a test area first.

## Painkillers and injectors (planned 2026-11-12 with the user)
Consumables that give **timed effects**: painkillers hide pain, injectors boost (or cost) something for a while. They go in the sim (`packages/shared`), so the raid server runs them. The Hangar's rule holds: only items change your character, and only in a raid (hangar.md). Each session puts its new stats in the item editor. Sessions after PK-1 are a first cut; PK-1 may reshape them.

- [ ] **PK-1. Finish the design with the user.** No code. Settle the questions below, write the answers into design/damage-and-health.md (a new Timed effects part) and tech/items-and-inventory.md, then rewrite PK-2 onward to fit.
  - **Read:** design/damage-and-health.md (Limbs, Healing, Feeling hurt); design/combat.md (Sights move); design/movement.md (Stamina); hangar.md (Trauma bay); tech/items-and-inventory.md (meds).
  - **Questions, most important first** (Claude's suggested default in brackets):
    1. **What does a painkiller cost you?** With no downside it just switches PS-1 off. [It lasts a while (about 2–4 minutes), and as it wears off you get a short tremor; no other cost.]
    2. **What does a painkiller hide?** There are no splints (the user's call): surgery alone fixes a broken limb, and painkillers and injectors are what will get you through one, legs included. Broken-arm sway and aim time, the low-health tremor and breathing, the pain edge? **Does it quiet the blacked stomach's groans that enemies hear?** That one changes fights. [All of PS-1 and the arms' sway, but not the arms' aim time; groans quieter (half the range), not gone.]
    3. **Which injectors, and what each does.** Candidates: stamina (longer sprint, faster refill), steady aim (longer breath, less sway), regen (slow HP back on non-blacked zones), stop bleeding, carry more weight, faster healing. [4–5 to start, each with one benefit and one side effect (tremor, stamina drain, slower aim, a little HP loss; never hunger or thirst, which the game has none of).]
    4. **Stacking:** the same one twice (refresh, extend or nothing), different ones together, an overdose rule? [Same one refreshes the timer; different ones stack; no overdose.]
    5. **Using them:** use time, can you move or aim while injecting, do they go in the heal picker or their own slot or button? The controller has no buttons left (PC controller notes). [Injectors ~1.5 s, pills ~2 s, walking allowed; they join the heal picker (hold heal), never the tap heal.]
    6. **Do enemies use them?** PMCs popping painkillers and a stim when hurt would make them tougher. [PMCs use painkillers only, later, in an AI session; scavs and Jug don't.]
    7. **HUD:** effect icons with time left, and a tell when one is about to end. [A row of small icons under the body with a ring for time left, blinking the last 10 s.]
    8. **Where they come from:** loot rarity, vendors, quests, vendor barters (features/vendors-and-quests.md → Barters). [Painkillers common in medical loot and sold by the medic; injectors rare loot and bartered; none sold early.]
    9. **Duration ticks in the sim, not the client**, and effects end at extraction and death (nothing carries out of a raid). [Yes.] (Zombies mode was archived 2026-11-13.)
- [ ] **PK-2. Timed effects and painkillers.** A sim system for timed effects on a character (start, tick, end, saved in state, no per-frame allocation), the effect kinds PK-1 settles for painkillers, the hook in `updateSway`, a painkiller item or two, use from the heal picker, item editor fields, tests.
  - **Read:** design/damage-and-health.md (Timed effects); tech/shared-sim.md; tech/items-and-inventory.md; tech/editors.md.
- [ ] **PK-3. Injectors.** The injectors PK-1 picks, their benefits and side effects on the PK-2 system, the HUD effect icons, item models in the house style, item editor fields, tests.
  - **Read:** design/damage-and-health.md (Timed effects); docs/props.md (item models); tech/editors.md.
- [ ] **PK-4. Into the game.** Loot tables, vendor stock and barters, quests if any.
  - **Read:** design/damage-and-health.md (Timed effects); features/vendors-and-quests.md (Barters).

## Replays: recorded raids for admins
Purpose, rules and open questions: [features/replays.md](features/replays.md). The raid server records each raid's inputs and the API's database keeps them; the same build runs it again exactly, with every character and each player's view. Admin only; there is no death replay (the user's call).

- [ ] **RP-3. What recording costs.** The viewer plays a raid on its own build's kit, with the player's screens (features/replays.md → The viewer), and real raids from the deployed raid server replay matched. Still to do: measure what recording adds to a tick and to the room's memory (coop.md C10) and a full raid's stored size.
  - **Read:** features/replays.md (The viewer, Open questions); features/admin-board.md; coop.md Phase 7 (C32, C33).

## Scav runs (design agreed with the user)
A raid with a free random kit, for playing on after a loss and learning a map without risk. Open to everyone, without a Hangar module. **Don't start until the Hangar's upgrade costs are final and enough people play for raids to overlap** *(user's call)*. All numbers here are first guesses.

**The rules**
- **You keep 3 items, at most one of them rare or better** *(user's call)*. Chosen after extracting; the scav crew takes the rest, and the kit's own gun counts as a pick. Keeping everything would pay for loot volume with no stake and make the Hangar too easy.
- **You join a raid part-way through,** in a seat freed by a player who died or left. A live raid is always tried first, then a prepared one (below).
- **AI scavs are friendly until you hurt one,** then hostile for the rest of the raid. Bosses, AI PMCs and every player, other player scavs included, are hostile throughout.
- **Nothing marks you as a player,** so others have to judge.
- **Dying costs only the wait:** about 30 minutes from the end of the run.
- **No XP, quests, leaderboards or vault.** A map's level limit still applies. Your body is a healthy one of its own ([recovery.md](recovery.md)).

**Prepared raids, for when no live one has a seat** *(user's idea: snapshots of raids part-way through)*
- **Made ahead from bot raids, never from real players' raids.** A real one would mint copies of players' gear, need its living players replaced, and be known to whoever played it.
- **Several a map, saved at different minutes** (say 6, 9 and 12), and made again when the map, its loot or the shared code changes.
- **On use:** a new random seed, loot rolled again in unsearched containers, and more containers emptied to match how often real players have searched each by that minute. Only those rates come from real raids.
- **Never the same one twice running for a player,** and open to other scavs once started.
- **It must not pay better than joining a live raid.** If it does, empty more containers.

**The sessions**
- [ ] **SR-1. Prove a bot raid can be saved and joined.** Bot raids already run on the raid server's own loop (`scripts/bot-raids/`). Save one part-way with `RaidLoop.checkpoint`, restore it with a new seed and no players, and put a new player in. Settle what happens to the scripted players and their kits, which mustn't become free high-value loot. If it can't work, rethink the prepared raids with the user before going on.
- [ ] **SR-2. Sides for players.** A player on the scavs' side, and hurting one ending it (`packages/shared/src/sim/factions.ts` tells sides by the AI's faction, which players don't have). A checkpoint version step if the state changes. Tests for each pair of sides.
- [ ] **SR-3. Joining a running raid.** The raid server lets no one join once a raid runs ([coop.md](coop.md)), so this changes that rule: finding a raid with a free seat and enough time left, a spawn out of every player's sight, the extracts a scav gets, and the player limit held.
- [ ] **SR-4. Prepared raids.** The script that makes them, where they're stored, the search rates from real raids, and falling back to one. **Waits for** SR-1 and SR-3.
- [ ] **SR-5. The run itself.** The kit, the wait, the button, and the picks on the results screen, with the server enforcing the wait and the picks.
- [ ] **SR-6. Check what it pays.** A scav run's income an hour against a normal raid's, live and prepared, and how many raids each Hangar level takes with and without scav runs. If they shorten the whole Hangar by more than about 10–15%, cut the picks or lengthen the wait. **Before scav runs open to players.**

## App Store and monetization (planned 2026-11-12 with the user; just before an App Store release)
The user's brief: **a few dollars** for extra vault squares, an extra stash page or containers, maybe other ideas. **No ads of any kind.** Opt-in ads for a convenience may come once there are a lot of players, **never forced**. Rules: design/overview.md → Monetization.
- [ ] **MZ-1. Settle what's for sale (design with the user, no code).** Write the answers into design/overview.md → Monetization and hangar.md, then rewrite MZ-3 onward (and platforms.md where it touches purchases) to fit. **Conflicts with settled design to settle first:**
  - **Vault squares** are the one thing that survives death. hangar.md makes the Secure locker the most expensive module and "the only lasting advantage", and design/inventory-and-ui.md rules out extra vaults from quests ("the secure locker stays the one way to a bigger vault"). Selling them skips the top of the progression, matters in co-op, and would be pay-to-win in a future PvP mode (where Tarkov drew its worst criticism).
  - **Stash pages** are gated by the Stash module and bought with money, "one path, not two" (hangar.md). Selling one adds a second path.
  - **Containers:** item and ammo cases are ruled out (category pages replace them).
  - **Claude's suggestion:** sell what doesn't touch raids or progression: **cosmetics** (gun colors, outfits, lobby plinth and Hangar decor) and a **supporter pack**, plus at most **one extra stash page beyond the cap** (storage, not power). Keep the vault out of the store.
  - Also decide: prices and how many products; one-time purchases only (no subscriptions or loot boxes); whether the web/PC version sells too (Stripe), and that a purchase on one platform counts on the other.
- **The apps themselves** (API outside our origin, client versions, the iOS, Android and Steam builds, store releases) are [platforms.md](platforms.md), session by session; its P0 settles the open questions first.
- [ ] **MZ-3. Purchases on the server.** In-app purchase through StoreKit (required for digital goods on iOS; check the current rules on linking out to web payments). The server checks every transaction with Apple (App Store Server API), handles refunds from Apple's server notifications, and has **Restore purchases**. **Purchases are stored apart from the profile and survive wipes** (paid items can't be wiped); a wipe gives them back on the fresh profile. Tests for granting, refunds and restore.
- [ ] **MZ-4. The store in the game.** A Store screen in the lobby, the products MZ-1 picks granted from purchases, admin tools to grant or revoke by hand, and a playthrough on TestFlight with sandbox purchases.
- **Later, not scheduled:** opt-in rewarded ads for a convenience (say a shorter scav cooldown), only once there are a lot of players, never forced, never needed to progress. It would add an ad SDK, Apple's tracking prompt and privacy labels.

## Quests (planned 2026-11-13 with the user; re-planned 2026-12-09)
The whole set is being redone: the plan is [reference/quest-plan.md](reference/quest-plan.md), its shape agreed with the user. Rules: features/vendors-and-quests.md (Quests, Quest chains, Objectives). The quests that don't need Blackwater are in the game.

- [ ] **QX-1. Fill out Calder and Blackwater to vendor level III.** About 26 more quests, to 14 a vendor. First the list, for the user to review, in quest-plan.md; then the files. Level III can't be reached until they're in. Use places and conditions the set doesn't, and keep the early ones to about a raid. Raise `LEVELS_OPEN` to 3 (`scripts/mapkit/quest-climb.mjs`). **To decide with the user:** raising `MOST_OPEN` (four open at once is a long queue for a set this size; Claude suggests about ten), and whether a vendor's card says that a level waits on a later map. `quiet-work` asks for a gun and suppressor sold only at level III: until then they have to be found. **Read:** reference/quest-plan.md → The shape.
- [ ] **QX-2. The Serova lab's quests**, about seven a vendor, after SL-6; it suits `medic` and `attachments-vendor`.
- [ ] **QX-3. The fourth map.** Choose it with the user; its quests, about six a vendor, open level IV.
- [ ] **Category pages (cases) as quest rewards** (the user's call): a reward that unlocks one case, one per kind. Guns, Ammo and Meds exist; add Materials, Documents and Treasures (which item categories each takes is to settle with the user), then the rewards. The pages, their checks and auto sort exist (hangar.md → Stash); `categoryPages` in shared profile.ts returns none until a reward sets them. **Read:** hangar.md → The modules, Sizes.
- [ ] **Map names in objective text:** shared `objectiveText` writes map ids as words ("on calder"), not the map's name; give it the raids' display names so the Quests tab, the raid's Quests tab and the editors read right.
- [ ] **The stash's + explains cases** (the user's ask): tapping the + by the stash tabs opens a modal on what cases are (one per kind, from quest rewards) and which you have, with the way to more stash rows (the Stash module in the Hangar). **Read:** hangar.md → The modules.

## Attachments from the user's list (planned with the user)
The parts, and how to turn their marks into points: [reference/attachment-list.md](reference/attachment-list.md). Rules: [features/weapon-stats.md](features/weapon-stats.md). Each part gets a model in the house style ([props.md](props.md) → item models), a value and a rarity, a place in the `attachments` loot table and an offer at `attachments-vendor`. Delete a slot's section from the list once it's built.

- **Which guns get which slots** *(agreed with the user; adjust in each GM session)*. Foregrip and rear grip: m416, akm, adar, mcx-spear, mpx, ak-74m, aks-74u, rpk-16, saiga-12, scar-h, g3, mp7, m250. Foregrip only (the grip is part of the body): mp5, ump45, k10. Barrel, only where the list has barrels: m416, akm, ak-74m, mp5, mp7, mp-133, saiga-12, aa-12. None of the three: pistols, awm, sv-98, r93, sks, svt-40, pkm, as-val, vss, uzi, uzi-pro, aug-a3, p90.

## Monitoring (planned 2026-12-12 with the user)
The rules: [features/monitoring.md](features/monitoring.md). Each builds on the admin board's records; the raid server's parts land with their multiplayer sessions in [coop.md](coop.md).
- [ ] **MO-1. Device gaps.** A raid in progress marked in storage and cleared on a clean exit, reported as a crash at the next launch; WebGL context loss and failed asset or script loads reported; the build and device on every report. *Done when* a tab killed mid-raid shows on the board as a crash on its next launch.
- [ ] **MO-2. The raid's record.** With C14–C15: one record per raid when its object shuts down (players and AI, duration, how each left, resets, resumes, reconnects, late ticks), and each player's network figures on their result; a board page for them. *Done when* a raid of bots on the deployed server shows there.
- [ ] **MO-3. Costs and quotas.** A scheduled Worker reads Cloudflare's usage figures: a warning before a free-plan quota runs out, an alert for an object awake longer than a raid can last, and the cost per raid on the board. *Done when* a raid left running past its end raises the alert.
- [ ] **MO-4. The morning report and right-away emails.** A scheduled Worker (Cron Triggers, free) builds the report in features/morning-report.md from the board's records and emails it each morning in the user's timezone (America/Chicago) by Cloudflare's `send_email` binding to the user's verified address; the right-away emails (trouble, and good news gathered once it comes often) go the same way as they happen. Needs a domain with Email Routing on the account (the user's call, waiting). *Done when* a morning's report reaches the user's inbox with a deliberate new error at its top and the all-clear lines below, and a test sign-up and a second raid each send an email.
- [ ] **MO-5. Integrity.** With C16 and C21: economy checks (gains no raid or trade could give, one item in two places, market outliers and closed trading rings) and per-player cheat signals, on a board page. *Done when* a scripted duplication and a scripted perfect aimer both show there.
- [ ] **MO-6. Matchmaking health.** With C18: time waited, humans per raid and lone-human raids per queue, on the board. *Done when* a day of bot queues reads back correctly.

## After v1 (not scheduled)
- Competitive PvP raids with strangers and AI fill, phones and PCs together, every raid on a Cloudflare Durable Object. The plan, session by session, is [coop.md](coop.md).
- Weekly admin challenges (raid configs, publishing from the server without a redeploy).
- NPC listings on the player market (features/market.md; decide first). Trading with friends.
- Desktop (Steam) and phone apps: [platforms.md](platforms.md).
- Gyro aiming, water slowing movement, more attachment slots.
- Inventory icons drawn from item models (left out of session 18b).

## Loot balance (planned 2026-12-14 with the user)
A short run, closed when done: a check that catches bad items and tables, then fixing what it finds. Rules go into [features/looting.md](features/looting.md) and its parts. `node scripts/loot-check.mjs` finds the problems. LB-5 goes last (table and blend changes move the weights); LB-2 whenever the user has placed the boxes. The last session deletes this section.

- [ ] **LB-2. Painting spots from the user's boxes.** Mythics roll from their category's blends now, never a spot of their own (features/looting/top-finds.md). **Remind the user:** place a box where a painting should lean, id `loot-paintings` (not `todo-`, which means a prop request), on Calder and Blackwater. Each box becomes a leaning spot rolling `all-paintings` (`lean`), `oneOf` across boxes with one id, folded into the map's loot script (`calder-loot.mjs`, Blackwater's when it's made) so a re-run keeps it; then remove the boxes. Set chances against the map's `rarity-targets`, and run the overlap check and `loot-check`.
- [ ] **LB-5. Weight review.** Work through `loot-check`'s `median` warnings with the user: fix each, or keep it with a reason. Keep each map inside its `rarity-targets`. Within a rarity a cheaper item is never less likely, so a cheap item that's too common can't be cut below the pricier ones beside it: take it out of a busy table instead, or keep it. Also `dehumidifier` vs `portable-dehumidifier` (merge or make them look clearly different), and rename `protein-power` to `protein-powder`.

## UI rework (planned 2026-12-14 with the user)
The aim: one house style across every screen (it reads as two games now: the main menu's style, and plain "Back"-button pages for vendors, market and hangar) and screens that work on a phone held sideways. System first, then screens, one at a time; never a big-bang rewrite. Every session checks its screens with the `look` skill on phone (`--phone`) and PC, before and after, and changes no game rules. The conventions live in [ui.md](ui.md); read it at the start of every session.

- Sessions UI-1 to UI-9 finished; the conventions are in [ui.md](ui.md).
- [ ] **UI-10. Short names on item tiles.** Tiles should show a short name that fits, like `combat-helmet` showing "Summit", not its full name. Two causes: `ItemTile` (`packages/client/src/ui/kit/item-tile.tsx`) uses `shortName` only on 1-wide tiles, and many items have no `shortName`. Tiles show `shortName` always, at every size *(the user's call)*; the full name stays in the tooltip and inspect view. Give every item without one a `shortName` (a script that lists them; the user signs off on the names), and make `shortName` required in the item schema once all have one. Check stash, vendors, market and raid loot with `look` on phone and PC.

## Performance and size (planned 2026-12-14 with the user)
Numbers first, then budgets, then tests that hold them, then the real devices' numbers. The raid server's cost per tick is coop.md's (C10's benchmark), not this section's. Budgets live in one JSON file the checks read; a new feature doc (features/performance.md, from the template) holds why each budget exists and what to do when one is broken, never the numbers.

**Found while planning:** every item and prefab is bundled into one script the client loads at startup (about 10 MB raw, 1.3 MB gzipped, in the last build), so the lobby parses every prefab and a raid parses every item model whether it needs them or not.

- [ ] **PF-2. Download and startup.** Split content by what a screen needs: the lobby loads item data and icons but no prefab or item models; a raid loads its own map's prefabs and the models it can show; content the server bundles is unaffected. Drop the pack's mannequin.glb with CH-7. Measure time to the lobby and to a raid before and after.
  - **Read:** a run of `scripts/perf-report.mjs`; the client's content loader (`content.ts`); `scripts/bundle-content.mjs` (the server's side, which stays whole).
- [ ] **PF-3b. Allocation under budget.** `perf-report.mjs --build` fails on allocation (Calder 56 KB a frame against 20, in an unminified `--alloc` build, which names the functions) and on long frames. `perf-report.mjs --maps port --alloc` lists where; what's left in the sim is fractions boxed across small function calls (`walk`, `groundAt`, the AI's `behave` and `look`), spread thin (`scripts/raid-bench/alloc-profile.mjs`), and inside three, `projectObject` and the built-in sort's work arrays. The iterators and arrays that were left are gone; fractions boxed across calls are V8's alone (Chrome, Android, the raid server), not Safari's, so decide whether the budget should be measured in WebKit before rewriting `walk` for it. The report's minute also counts the first build of every loose item's model, which a real raid does on its first tick: move that into loading or leave it out of the minute. Then make "no collection in the minute" a check before a deploy.
  - **Read:** `scripts/perf-report.mjs`; features/rendering-and-performance.md → Rules.
- [ ] **PF-4. Numbers from real devices.** Every raid reports, with its result: device and build, frame time (median, 95th percentile, frames over 50 ms), the worst minute and where the player stood, JS heap peak, and resolution scale. A board page by device and map, and a morning report line when a build's frame times get worse. Ties into Monitoring (MO-1 reports context loss and crashes, which on iPhone are mostly memory).
  - **Read:** features/monitoring.md; features/admin-board.md.
- [ ] **PF-7. Indexed chunks.** If the raid's memory is over budget (`perf-report.mjs --build`). Box faces drawn as 4 shared vertices with an index instead of 6: about a fifth less vertex memory. The bake's face splits, sealed runs, detail mark and per-vertex file all assume whole triangles, so they change with it.
  - **Read:** a run of `scripts/perf-report.mjs`; `render/geometry.ts`, `render/map.ts`, `render/light-bake.ts` (the file and `applyBake`).
- [ ] **PF-8. Detail by distance.** If far views or a full raid's characters go over the budgets. Distant characters drawn from a cheaper body; a draw-distance choice in the graphics setting for weak phones. Keep what a player can hide behind or be seen past: a prop left out far away must not change who can see whom.

  - **Read:** a run of `scripts/perf-report.mjs`; `render/map.ts`, `render/character-body.ts`, the graphics setting.

## Tools for Claude (planned 2026-12-14 with the user)
Tools that let a session check its own work, find the right script and measure what it can't feel. A tool only helps if sessions know it exists: each one lands with a line in CLAUDE.md saying when to run it. The raid server's cost per tick is already measured (`scripts/raid-bench`, MO-2), so it isn't here. `scripts/check.mjs` is where new checks plug in.

## End-to-end tests (planned with the user)
The rest of the suite, most valuable first; the raid round trip, getting back into a raid and death are built. **Read:** features/end-to-end-tests.md.

- [ ] **EE-3. Two players in one party raid.** One room, and one sees the other move. Start from `scripts/raid-bench/party-browsers.mjs`.
- [ ] **EE-4. Touch at phone size.** Move, look, fire, open a container and drag an item to the backpack, with touch events.
- [ ] **EE-5. Stash and market.** Buy from a vendor, equip, reload; one account lists an item and another buys it.

## Open questions
- **Container search time** (session 10): Tarkov reveals a container's items one by one. Not designed; containers open instantly for now.
- **Melee** (raised in session 9; the user's answer, 2026-10-26): there is a Tarkov-style knife attack with good damage, for raids where you bring nothing at all and for close quarters (design.md → Core loop → Knife). Built in session 10b.

## Reminders
- **Update the stale Characters line** in design/overview.md ("The base body is … from a CC0 asset pack"; also "Animations come from the pack") to point at our own body once CH-5 makes it the default. Noted 2026-11-13.
