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
- If a session is too big, split it here before starting rather than leaving it half done.

## Milestone A: foundation and performance gate

- 2 finished sessions.

## Milestone B: a raid you can play offline (no server)

- 15 finished sessions.

## Milestone C: the meta loop and server

- 7 finished sessions.

## Milestone D: editors

- 7 finished sessions.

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

## Inventory and controls UX (planned 2026-11-08 with the user, from their mobile UI notes)
Cut at the user's call: valuables going to the vault by themselves, item and ammo cases, and extra vaults from quests (design.md → Inventory and UI → Not doing).

- 7 finished sessions.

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

## Tutorial (planned 2026-11-09 with the user)
See design.md → Tutorial for the flow and the user's calls (offline before sign-in, nothing kept, a barbed-wire crawl and a bandage, a harmless scav who fires back, a key in his pocket, out through an extraction).

- 3 finished sessions.

## Item editor before the content push (planned 2026-11-09 with the user)
Before building a lot of content and reworking gun and reticle models. Today's guns have 15–28 parts; detailed ones may reach 60–150, and the model tab was built for one part at a time. Sessions 18 and 18b built the editor; see tech-stack.md → Editors.

- 2 finished sessions.

## The Hangar (planned 2026-11-07 with the user)
The design is [hangar.md](hangar.md). The material items and loot tables are the user's.

- 9 finished sessions.

- [ ] **Re-evaluate where high-tier Hangar inputs come from** (the user's ask): check every upgrade input against hangar.md → Where required items come from (3+ tables, 2 maps, or sold), then place or swap. Known gaps: `microreactor` (no table placed: Power grid IV can't be built), `the-tempest` (one painting spot a map, rare), `pool-pump-impeller-assembly`, `wide-angle-lens` (1 table each), `industrial-air-duct-fan` (2 tables). `scripts/loot-report.mjs <map> --items <rarity>` shows what rolls where. **Read:** hangar.md → Where required items come from.

- [ ] **Wipe prod before H4 ships** (no users yet): stored pages and vaults are reshaped on load, but a full old stash could fail its check.

## More Hangar modules (planned 2026-12-09 with the user)
What each is for and gives is in [hangar.md](hangar.md) → More modules. They don't depend on each other, but HM-2 waits for scav runs.

- [ ] **HM-1. Firing range.** A small flat map with targets at several distances, entered from the Hangar; a picker for the gun and its attachments by module level; nothing kept from it (no result sent to the server).
- [ ] **HM-2. Scav quarters.** Built **only after the game's own scav runs are** (SR-1, Scav runs). **Verify the requirements with the user first:** what each level costs and gives. Their idea: shorter waits, and possibly better gear for the player's scav.
- [ ] **HM-3. Trophy wall.** A page of slots and counters, items given up through the server, and what cosmetics it unlocks (ask the user; the game has none yet).
- [ ] **HM-4. Training room.** **Confirm with the user first:** it breaks the rule that the Hangar never changes your character. Then settle the perks and build them in the sim. Starting points:

  | Perk | Gain | Cost |
  |---|---|---|
  | Pack mule | Weight slows you from 32 kg | Shorter sprint |
  | Marksman | Longer held breath | Slower stamina refill |
  | Light foot | Quieter steps | Weight slows you from 20 kg |
  | Runner | Longer sprint | Louder steps |

## The Operations board (planned 2026-12-09 with the user)
Loot buys something that happens in your next raid. The rules, and Manhunt's design, are in [hangar.md](hangar.md) → The Operations board. **Manhunt is agreed; the other events aren't yet.**

- [ ] **OP-1. Verify the other events with the user, first.** No code. Go through the table below one at a time: keep, change or cut, and what each costs. Also confirm: at most two operations a raid with unused ones refunded, how that works when several players in a lobby pay, and which Power grid level unlocks what. Write the answers into hangar.md, then split OP-5 to fit.

  | Event | Map | What you start | Why it's fair |
  |---|---|---|---|
  | Supply drop | Any | Fire a flare at one of several fixed drop points; a crate lands after a delay | Seen and heard by all, never near a spawn or extraction |
  | Bank job | Calder | Cut into the deposit room: slow, the alarm ringing | You're stuck there while anyone can come; the key stays the quick, quiet way in |
  | Crack the container | Port | Cut open a sealed container in the Container Yard | As the Bank job, but in the open with many angles |
  | Call out Jug | Port | Sound a horn at a fixed spot; Jug comes to guard a cache there | He stays at that spot, so others can avoid him |
  | Ship's safe | Port | Start a timed safe on the cargo ship, which alerts the Captain's crew | The crew never leaves the ship, so only people aboard are affected |

- [ ] **OP-2. Manhunt: the squad and the hunt.** In the sim: who they fight (a faction of their own in `factions.ts`, with other players left alone until they shoot), coming in at an edge, the rough fix on where you are, leaving when you're dead or out. Start from the late squads (`squads.ts`) and the Captain's fix (`skill.aboard`). Tests for each rule.
- [ ] **OP-3. Manhunt: roles and clearing rooms.** The pusher, flanker and watcher, and the assault on a room. Today's grenade AI (`considerThrow` in `ai.ts`) can't do it: it won't throw within 10 m, while pushing, or without having just lost sight of you, and aims only straight at you. The pusher needs his own:
  - stop beside the doorway while the others get in place, opening the door if it's shut;
  - try random spots in the room, direct and off walls, and throw only if the simulated grenade (`predictThrow`) ends up in the room and he has cover from it;
  - take cover, then enter right after it goes off. Three frags each raid, about 20 s apart.
  - **Done when** a sim test has a player wait in a one-door room on each map and the squad clears it.
- [ ] **OP-4. The board.** The module's card and page, operations as content, choosing one before a raid, the server taking the loot at deployment, Power grid unlocks, and Manhunt's squad kit and cost. Starting numbers: guns worth 60,000–80,000 with mostly epic gear, about 185,000 a member; the cost, 2 `portable-satcom` and 2 `radar-system-designs` (about 141,000).
- [ ] **OP-5. The other events**, as OP-1 settles them. **Waits for** OP-1.

## Calder, the new starter map (planned 2026-12-09 with the user)
A five-party beginner map, a tier below Port: an abandoned evacuation point in a business district. Purpose, places and rules: [features/maps/calder.md](features/maps/calder.md). Every session re-runs the generator, passes the overlap check and reads `node scripts/map-report.mjs calder --compare port` before handing over.

- 8 finished sessions (CA-1 to CA-7).

## Map tools (planned 2026-11-12 with the user)
Tools for building many maps together: faster loops, better-measured layouts, less repetition, fewer tokens. MK-1 to MK-6 are done. The rest land when a map session needs them. **Kit rule: a generator piece written once lives in its map script; written a second time, it moves to `scripts/mapkit/` with a sim test** (tech/editors.md → Map kit). Tool decisions go in tech/editors.md (editor and board) and level-design.md (the report's measures and yardsticks).

- 6 finished sessions.

- [ ] **MK-7. Plan variants.** For a room or building, generate several plans into a numbered top-down sheet (with each plan's report numbers: entrances, longest line, cover count), the user picks by number, and the pick is written into the map. For a map's stores and in-between pieces.
  - **Read:** MK-3 and MK-4's notes.
- [ ] **MK-8. Editor overlays.** The report's heatmaps (long lines, open patches, AI sight coverage) painted on the ground in the map editor, updated after an edit settles, so a problem shows while reshaping.
- [ ] **MK-9. Make the face check a gate.** Every prefab passes `node scripts/coplanar-faces.mjs --prefabs` (it meets every face at any turn, skips invisible colliders and faces lying against a box, so it replaces `prefab-flicker.mjs`, whose remaining hits are those). Make it a gate in the content test for prefabs, then retire `prefab-flicker.mjs`. Maps and item models still list pairs (see MK-10).
- [ ] **MK-10. Coplanar faces in the tutorial.** `node scripts/coplanar-faces.mjs --maps` lists flush faces of two colors that tear. Generators pull their own boxes' and cylinders' faces back before writing (mapkit/generated.mjs); the tutorial has no generator, so fix its pairs by hand: walls, prefabs set flush, as Port's container spacing, kitchen run and customs wall were. Port passes.
  - **Read:** tech/editors.md (navigation overlay); MK-4's notes.
- [ ] **MK-9. Flow runs.** Headless raids (AI-9's runs) with simple player bots (spawn, a POI, an extraction) logging positions, fights and deaths to heatmaps: where fights happen, which routes get used, which areas nobody visits. A pointer, not a verdict: bots don't play like the user.
  - **Read:** AI-9's notes (archive); design/ai.md.

**Token habits for map sessions** (in force now; CLAUDE.md's lean-token rule applied to maps): query maps and prefabs with scripts (`map-report`, `prefabs.mjs`, a `node -e` over the JSON), never read a map file; read a map's summary in its design file, then search; one report table per check, not logs; roadmap notes a few lines, detail in the map's design file.

## Characters: our own body and animations (planned 2026-11-12 with the user; reworked 2026-11-13 onto our own systems)
Replace the Quaternius mannequin and clips with our own, **before the real armor and equipment models**, so gear is modeled against the final body. The pack is CC0, so this is for fit and look, not licensing. **Claude authors the body, poses and clips; the user only reviews and makes tiny tweaks** in a small editor. Design: design/overview.md → Characters (look target, body plan). Read: that section, tech/client.md (character rendering), [props.md](props.md) → Worn gear.

**Our own systems, not the pack's (2026-11-13, the user's call):** our own skeleton in `content/`, our own clip format and player, no GLB, `GLTFLoader` or `AnimationMixer`. Reuse what exists: body pieces are item-model parts made in the **item editor** (palette, budget, faceting), pictures come from **`item-shot.mjs`**, the animation editor is a tab of the item editor on the same save plugin. **The pack stays the default** behind `?body=own` until CH-5 lands legs and stance, so the game is never left in a T-pose.

- 6 finished sessions (CH-1 to CH-3c).
- [ ] **CH-3d. Refits.** The eight older armors and rigs refitted inside the layer envelopes (the `REFIT` list in `fit-check.test.ts`); the scav jacket plating refitted to the CH-3b body and inside the armor envelope; a PMC outfit to wear the kit; the support arm's 2.5 cm on the outer rig pouch at the low ready, if a hold or pouch tweak clears it. No look approval needed (the user approved CH-3's on 2026-11-13).
  - **Read:** props.md → Fitting worn gear and The body; `node scripts/anim-check.mjs --fit --each`.
- [ ] **CH-4. Animation tools for Claude.** Cycles (walk, run, crawl) come from a gait generator with a few numbers (stride, cadence, bounce, arm swing, lean), mirrored left to right. `scripts/anim-shot.mjs <clip>` (on item-shot's page) renders a filmstrip (frames across the clip, side and front, ground line) and foot and hand trails. `anim-check` prints a table: foot slide while planted, feet through the floor, hands off the grip or magazine, joint limits, the jump at the loop seam. **`anim-check --head`** measures where each clip carries the head and writes the sim's head-offset table (`HEAD_MOVING` and the crouch numbers in `sim/hit-zones.ts`, hand-measured from the pack today), with a test that fails when clips and table disagree, so hits and the drawn head stay matched. The user's editor (an item editor tab): pick a clip, play and scrub, speed, the generator's sliders, nudge one bone on one key, saved to the same JSON.
- [ ] **CH-5. Legs and stance, and the switch.** Idle, walk, run, sprint; crouch idle and walk (**the sim's crouch lowered to about 1.1 m with it**, the user's call 2026-11-13); prone idle and crawl; jump; vault; death. Regenerate the head table. Our body becomes the default (lobby, raid, item editor's fit view); the pack stays behind `?body=pack` for comparing.
- [ ] **CH-6. Upper-body actions,** played over any stance: aim and low ready, reload per gun class, knife ready and slash, grenade throw, each med, packing mags, the magazine check (the gun's `checking`, already in other players' view; the body shows nothing for it until this clip). Recoil, hands on the gun (IK) and turning to the aim stay in code. No animations for searching, levers or anything else that tells another player nothing. **The gun hold was retuned in CH-1** (sights at the eye, butt in the shoulder; tech/overview.md → Characters); knife ready, slash and empty hands are code poses there too, with the sim's arm zones per hold; left here: the hands' turns on the gun and knife (`HANDS`, once CH-2 has hands to judge). Re-measure shots to kill after any hold change.
- [ ] **CH-7. Drop the pack.** Remove `mannequin.glb`, `scripts/build-character.mjs`, the GLB loading, the `@gltf-transform` and `meshoptimizer` dependencies if nothing else uses them, and update the docs.

## Port (planned 2026-11-25 with the user)
The big six-party map, built as the user's reference image is (its eleven places, buildings, roads, lots, grass and coast) by `scripts/gen-port.mjs`. Purpose and rules: [features/maps/port.md](features/maps/port.md). Built so far: the whole layout as massing, the cargo ship's, the break-bulk berth's (shed, stevedores' tower, grounds), the Main Warehouse's, the Customs Office's, the Harbor Offices' and the Shipyard Workshop's insides, the Container Yard, the Fuel Depot, the Worker Barracks, the Maintenance Facility, the Storage Sheds and the North Checkpoint, the boardable cargo ship, the moored ship, cranes, woods, the image's vehicles and cargo, the harbor dock, the south road's quay, the in-between, each area dressed on purpose in its own builder, spawns with their cover, the image's four extractions, and two conditional ones (the paid Boat, the no-backpack Rail Tunnel). Every session re-runs the generator, passes the overlap check, reads `node scripts/map-report.mjs port`, and checks its changes on an overlay of the image before handing over.

- [ ] **PT-1. Walk with the user.** Dev build, raid list → Port Sterling. Settle anything that reads differently from the image.
  - **Read:** level-design.md (Principles 5, 6 and 11; the open-ground check).
- [ ] **PT-15. The slipway's last decisions** (features/maps/port.md → the slipway): whether its south arm and aprons get a fence to the east road, and her quest spots (only once a quest uses them; none planned does), with the user (her loot is in, `scripts/port-loot.mjs`).
- [ ] **PT-18. The Captain's spawn chance to 30%** *(user's call)*: `cm-boss-captain` spawns every raid for testing (no `chance`, in `scripts/port-ship.mjs`); set `chance: 0.3` once Port leaves testing.
- [ ] **PT-11. Palette, finish and performance.**
- [ ] **PT-13. Maintenance Facility quest spots** (planned with the user after the facility's review; the loot is in, `scripts/port-loot.mjs`). Place each spot only once a quest uses it; none does yet:
  - **Foreman's office** (garage mezzanine): a quest for the fleet's service logs.
  - **Inspection pit** (garage): a quest to check under the truck.
  - **Control room** (workshop roof): a quest marker.
  - **Dispatch upstairs** (workshop annex): the fleet keys and the dispatch ledger, as quest items.
  - **Oil store's flammables cage**: a key quest.
  - **Open:** whether the foreman's office or the cage is a key room (one way in, through the locked door); whether the workshop's roof gets a player-only ladder at its west end.

Then the user: final extractions.

## Port notes (planned 2026-12-10 with the user)
The user's play-test notes in `content/notes/port.json`, by session; each session lists its note ids (without `note-`). Query them with `node -e`, and delete each note from the file when it's done.


## Breath, weight and stamina (planned 2026-11-11 with the user)
Aim sway makes careful shots frustrating (design/combat.md → Sights move). **Sprint speed stays 6 m/s** (the user's call). **Weight slows players only, never enemies** (the user's call). Every number below is a first guess.

- 4 finished sessions.

## Gear stats and hit zones (proposed 2026-11-11 by the user, design to confirm before building)
- All 5 sessions finished, (git log).

**Every new stat goes into the item editor in the same session that adds it** (the user's note, 2026-11-12), so all of it can be configured there.

## Magazines as items (planned 2026-11-12 with the user)
Reverses "packing rounds into magazines, multiple mags" being out (design/overview.md): the user wants it because it's fun, and it makes rigs worth their slots. Loose rounds stay as what you pack from. Every number below is a first guess. Each session puts its new stats in the item editor.

- 4 finished sessions; none open.

## Stocks and weapon footprints (planned 2026-11-12 with the user)
A gun's grid size follows its state, and stocks become parts you swap. Each change is set per item in the item editor; many attachments change nothing. **Saved stashes that no longer fit are fine: prod gets wiped** (no players yet; the user's call), so no stash migration.

- 2 finished sessions; none left.

## Pain and tremors (planned 2026-11-12 with the user)
Painkillers hiding it come with Painkillers and injectors (below).

- 1 finished session; none open.

**No suppression effects** (near misses blurring or muffling): dropped by the user, 2026-11-12. **Enemies get no headset hearing**: the cough's range does the job (the user's OK).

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

## Replays: death replay and recorded sessions (planned 2026-11-12 with the user)
The sim runs at 30 ticks a second from inputs with seeded random numbers, but **bit-exact determinism was never required** (the raid server is authoritative), so replaying from inputs has to be made exact first, then kept exact by tests.

- [ ] **RP-1. Exact replays.** Find and remove what can make two runs of the same inputs differ (time read from the clock, `Math.random`, iteration over unordered collections, anything the client feeds back into the sim). A test runs raids twice from the same seed and inputs and compares a **state hash every second**. Then **a recording**: the raid's seed, content version and build, a full state snapshot at the start, the inputs per tick (compact: a few bytes a tick, changes only), and a state hash every second so a replay that drifts is caught where it drifts. **Known limit:** JavaScript engines may disagree on `Math.sin`, `Math.exp` and the like in the last bit, so an iPhone (Safari) recording may drift on a PC (Chrome or Node). Replays of iPhone recordings run in WebKit (Playwright), or the recording carries a full snapshot every 30–60 s to re-sync from.
  - **Read:** tech/shared-sim.md; tech/overview.md.
- [ ] **RP-2. Death replay.** When you die, watch the last **10–15 s** again from the killer's eyes (then from yours, a toggle), with the damage log's hits and zones beside it, then the post-raid screen. **It's the same recording as RP-1 and RP-3** (the user's note, 2026-11-12: one recording, the inputs that rebuild the whole match). Replaying from the raid's start would mean re-simulating up to 20 minutes at the moment you die, so the phone also keeps a snapshot every 5 s in a ring buffer as a shortcut to start from, then plays the recording's inputs from there with the same renderer. **Measure the snapshot first:** if it costs more than about 2 ms or allocates a lot on a phone, keep cheaper transform frames (positions, facing, pose, shots for characters near you) instead, which can't drift (a separate, local-only record; the uploaded recording stays inputs). Skippable, and off for zombies (leave zombies alone). In co-op, the host's state is what's replayed (later, with coop.md).
  - **Read:** design/damage-and-health.md (HUD, damage log); tech/client.md; RP-1's notes.
- [ ] **RP-3. Recorded sessions for debugging, monitoring and analytics.** Upload a raid's recording (RP-1) for a whole raid, then replay it on a dev machine to see a reported bug or a crash exactly. Sample a share of raids, plus every raid that hits an error or a slow frame. On the server: store them, an admin list with filters (map, build, device, errors), and a viewer. Analytics come from the same data (where people die, what kills them, how long raids last, extraction rates). **Before real users:** recordings are game inputs only, never the screen (the user's note, 2026-11-12), but they're still tied to an account, so the privacy policy (needed for accounts anyway) says they're kept for debugging and stats, with a retention limit (say 90 days). A consent prompt or opt-out isn't planned; check that's still right if analytics go beyond fixing and balancing the game, or for EU players. Upload size cap: gzip, and 20 minutes of inputs should be well under 1 MB.
  - **Read:** tech/server.md; tech/client.md; RP-1's notes.

## Scav runs (proposed 2026-11-12, design to confirm)
- [ ] **SR-1. Play a raid as a scav.** **Verify the requirements with the user first** (the list below). Scav runs are open to everyone, without a Hangar module. A random scav kit (from the scav loadouts), on a cooldown, so losing your gear never locks you out and you can learn a map for free. **To decide:** cooldown length; whether scavs treat you as one of them (and what breaks that: shooting a scav); which maps, spawn points and how late in the raid you join; whether PMCs are hostile (yes, as now); what you can take home (all of it to the stash, as in Tarkov); quests and XP on a scav run or not; and how far the Scav quarters (hangar.md, HM-2) shorten the cooldown. Reuses scav loadouts, spawns and the AI's sides.
  - **Read:** design/ai-scavs-pmcs-bosses.md; design/raids-and-maps.md; hangar.md.

## App Store and monetization (planned 2026-11-12 with the user; just before an App Store release)
The user's brief: **a few dollars** for extra vault squares, an extra stash page or containers, maybe other ideas. **No ads of any kind.** Opt-in ads for a convenience may come once there are a lot of players, **never forced**. Rules: design/overview.md → Monetization.
- [ ] **MZ-1. Settle what's for sale (design with the user, no code).** Write the answers into design/overview.md → Monetization and hangar.md, then rewrite MZ-2 onward to fit. **Conflicts with settled design to settle first:**
  - **Vault squares** are the one thing that survives death. hangar.md makes the Secure locker the most expensive module and "the only lasting advantage", and design/inventory-and-ui.md rules out extra vaults from quests ("the secure locker stays the one way to a bigger vault"). Selling them skips the top of the progression, matters in co-op, and would be pay-to-win in a future PvP mode (where Tarkov drew its worst criticism).
  - **Stash pages** are gated by the Stash module and bought with money, "one path, not two" (hangar.md). Selling one adds a second path.
  - **Containers:** item and ammo cases are ruled out (category pages replace them).
  - **Claude's suggestion:** sell what doesn't touch raids or progression: **cosmetics** (gun colors, outfits, lobby plinth and Hangar decor) and a **supporter pack**, plus at most **one extra stash page beyond the cap** (storage, not power). Keep the vault out of the store.
  - Also decide: prices and how many products; one-time purchases only (no subscriptions or loot boxes); whether the web/PC version sells too (Stripe), and that a purchase on one platform counts on the other.
- [ ] **MZ-2a. API and sign-in that work outside our own origin** (can be done any time; sooner is cheaper). An API base URL in the client, a bearer token for the app beside the web's cookie, CORS for `capacitor://localhost`. tech/overview.md → Platform.
- [ ] **MZ-2b. Client versions.** The client sends its version; the server refuses below a minimum and the app says to update. Decide how many versions content and save formats stay compatible for, and **stop wiping prod** from the first store release (migrations come back).
- [ ] **MZ-2c. The App Store build.** Capacitor with the built client bundled in (never loaded from our URL), landscape lock, status bar and home indicator hidden, safe areas, audio unlock and gamepad checked in WKWebView; Apple developer account, TestFlight. **Apple's rules:** a full game, not a website wrapper (guideline 4.2), no links out to web pages or payments; **account deletion in the app** (5.1.1(v)); a privacy policy and privacy labels (RP-3's recordings included); account recovery (email or Sign in with Apple), since a paid account behind a password with no reset is a support problem. **Read:** tech/overview.md → Platform; tech/server.md.
- [ ] **MZ-3. Purchases on the server.** In-app purchase through StoreKit (required for digital goods on iOS; check the current rules on linking out to web payments). The server checks every transaction with Apple (App Store Server API), handles refunds from Apple's server notifications, and has **Restore purchases**. **Purchases are stored apart from the profile and survive prod wipes** (no migrations for now, but paid items can't be wiped); a wipe gives them back on the fresh profile. Tests for granting, refunds and restore.
- [ ] **MZ-4. The store in the game.** A Store screen in the lobby, the products MZ-1 picks granted from purchases, admin tools to grant or revoke by hand, and a playthrough on TestFlight with sandbox purchases.
- **Later, not scheduled:** opt-in rewarded ads for a convenience (say a shorter scav cooldown), only once there are a lot of players, never forced, never needed to progress. It would add an ad SDK, Apple's tracking prompt and privacy labels.

## Quests (planned 2026-11-13 with the user; re-planned 2026-12-09)
Every vendor's six-quest chain is written (QC-1 to QC-6). Rules: features/vendors-and-quests.md (Quests, Quest chains, Objectives). Quests are rewritten in place, never migrated.

- [ ] **Category pages (cases) as quest rewards** (the user's call): a reward that unlocks one case, one per kind. Guns, Ammo and Meds exist; add Materials, Documents and Treasures (which item categories each takes is to settle with the user), then the rewards. The pages, their checks and auto sort exist (hangar.md → Stash); `categoryPages` in shared profile.ts returns none until a reward sets them. **Read:** hangar.md → The modules, Sizes.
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
- Gyro aiming, water slowing movement, more attachment slots.
- Inventory icons drawn from item models (left out of session 18b).

## Loot balance (planned 2026-12-14 with the user)
A short run, closed when done: a check that catches bad items and tables, then fixing what it finds. Rules go into [features/looting.md](features/looting.md). Order: LB-1 first, LB-5 last (table changes move the weights); LB-2 whenever the user has placed the boxes. The last session deletes this section.

- [ ] **LB-1. The loot check.** a new script in scripts, `loot-check.mjs`, on the compiled live maps (port, calder) like `loot-report.mjs`. Bodies count too (the report leaves them out). **Errors** (exit non-zero) mean something is certainly wrong:
  - an item no table holds;
  - an item no live map can roll;
  - a table nothing rolls;
  - a table rolled often but with too few items (`fridge-food` and `fridge-home` have 3);
  - within one rarity in a table, a pricier item weighted above a cheaper one (looting.md → Decisions; `protein-power` was the example).

  **Warnings:**
  - an item far above or below its rarity's median;
  - one item taking a big share of a container's rolls;
  - an item category's share of a map's loot outside its intended band.

  Intent lives in a keep file beside it, `loot-check-keep.json`, each entry with its reason:
  - each item category's volume band, as a share of a map's loot (Household bulk, Medical item scarce, Craftwork rare). The bands can differ by map: Port is industrial, Calder isn't;
  - items allowed one spot (mythics);
  - items kept off Calder on purpose.

  Loose-only placement (mythic valuables, high-tier paintings) is already enforced by `loot-rules.test.mjs`; don't repeat it here.

  Thresholds go in the script header. Add a test that proves each error fires. Then add a CLAUDE.md standing rule (run it after adding or changing an item, table or container, and fix its errors) and a looting.md rule.
- [ ] **LB-2. Mythic loose spots from the user's boxes.** **Remind the user first:** place a box on each map where a mythic should lie, id `loot-<what>` (`loot-slow-cooker`, `loot-red-paintings`; not `todo-`, which means a prop request). Then for each box: a loose spot rolling the right table (`mythic-household`, `mythic-paintings`…), `oneOf` across boxes with the same id. Fold them into the map's loot script (`port-loot.mjs`, `calder-loot.mjs`) so a re-run keeps them, then remove the boxes. Run the overlap check and `loot-check`; every never-rolled mythic must now roll.
- [ ] **LB-3. Tables that are too small.** For each table `loot-check` flags (`fridge-food`, `fridge-home`, `bar`, `contraband`, `marine-kit`, `hydraulics`, `port-fuel`, `computer-parts-highend`; `till` is cash on purpose), count existing items that belong there. Recommend one of three per table: add them, make a new item, or keep it small with a reason in the keep file. The fridge is already split: `fridge-parts` holds the refrigerant and control board, so the food tables need only food and drink.
- [ ] **LB-4. Containers that should split.** Find tables so broad that a search reads as random (`industrial` has 50 items, `household` 26) and container kinds that roll the same thing under two looks. First case: `toolbox` and `tool-cabinet` both roll mostly `hand-tools`. Proposed: the toolbox holds hand tools and consumables; the standing tool chest holds power tools and machine parts, never empty, a better find. Agree the splits with the user before changing content.
- [ ] **LB-5. Weight review.** Work through the warnings left after LB-3 and LB-4. Fix each one or add it to the keep file with a reason. Known: `thermobrew` (2.8× the uncommon median, mostly from `household`), `ram-stick` (8×), `black-gold-coffee-beans` (6.6×), `ssd`, `gold-watch` (in 10 tables); low: the medical, lab and fancy-food items, `port-fuel`. Also `dehumidifier` vs `portable-dehumidifier` (merge or make them look clearly different), and rename `protein-power` to `protein-powder`.

## UI rework (planned 2026-12-14 with the user)
The aim: one house style across every screen (it reads as two games now: the main menu's style, and plain "Back"-button pages for vendors, market and hangar) and screens that work on a phone held sideways. System first, then screens, one at a time; never a big-bang rewrite. Every session checks its screens with the `look` skill on phone (`--phone`) and PC, before and after, and changes no game rules. The conventions live in [ui.md](ui.md); read it at the start of every session. **Before UI-2:** ask the user to commit their work in progress in `style.css` and the pages, so the rework is its own diff.

- [ ] **UI-2. Tokens.** Put `ui.md`'s values into CSS custom properties: merge the duplicate sets (`--ui-muted`/`--muted`, `--ui-line`/`--line`, `--ui-panel`/`--panel`), replace the raw hex colors and one-off font sizes with tokens, name the breakpoints. One money formatter in the client for every place money shows. Add a check script, a new script in scripts, `ui-check.mjs`, that lists raw colors and font sizes outside the token block, with a keep list for real exceptions (rarity art, vendor hues); it must fail on a planted hex, proven by a test. *Done when* the check passes and screenshots match the before set except the money text.
- [ ] **UI-3. Shared pieces.** Build the pieces `ui.md` names as components with their CSS, and split `style.css` into one file per screen plus the shared file. Chip rows that overflow show that they scroll; disabled buttons read as disabled. No page uses them yet except one proving page. *Done when* the proving page renders them all on phone and PC.
- [ ] **UI-4. Stash and inventory.** The worst phone problems: on small tiles the name runs into the count (`m9a3` tiles, magazine tiles cut off); one "STASH" heading, not two; the worn-gear column leaves half its space empty while both lists cut off at the bottom. Give tile labels and counts fixed corners, short names on small tiles, columns that use the full height. Keep drag, favorites and layout tests green. *Done when* every tile size reads cleanly on phone with a full stash.
- [ ] **UI-5. One top bar everywhere.** Every page (vendors, a shop, market, hangar, quests, friends, settings, admin) gets the shared top bar: same back control, title, money in the one format, same quick links. *Done when* the pages differ only below the bar.
- [ ] **UI-6. Vendors and shops.** The vendor cards spend most of their height on a big letter while the level bar and "To II" say little: show progress to the next level at a glance. In a shop: the filter chips cut off, prices all show in the danger color (unaffordable should look different from an error), search and sort take a third of the row on a phone.
- [ ] **UI-7. Hangar and quests.** The hangar puts help paragraphs where "what do I still need" belongs; lead with the missing parts and how many you have, make Build's state plain. The same pass on the quests page.
- [ ] **UI-8. Market.** Browse, sell and my listings with the shared tab bar and chip row; the locked state ("opens at level 3") and empty state from `ui.md`.
- [ ] **UI-9. Raid results and item details.** `results.tsx` and `item-details.tsx` are the two biggest screens outside the raid; put both in the house style and fit the results on one phone screen where the user can see what they brought out and what they lost.
- [ ] **UI-10. Social and settings.** Friends, party strip, lobby, settings, controls and layout settings in the house style.
- [ ] **UI-11. The raid HUD.** Evaluate, brainstorm with the user, then rework. The rule *(user's call)*: Tarkov's harshness, no arcade-shooter UI. Never hit markers, damage numbers, kill confirmations, player or enemy pings, 3D overlays or markers on people, places or loot in the world; the player reads fights from the world and learns what happened afterwards (the death log, the results). Start by listing everything `raid-screen.tsx` and the HUD draw in a raid, on phone and PC, and sort each into keep, cut or rethink against that rule and the house style; agree the list with the user before changing anything. Touch controls stay where players' layouts put them (`layout-settings.tsx`). Phone frame time must not get worse: no per-frame allocation or layout thrash in HUD updates. Write the rule and the HUD's patterns into `ui.md`. *Done when* the agreed changes are in and a raid on phone and PC shows nothing the rule forbids.
- [ ] **UI-12. Leaderboards: design the page.** A screen for ranked boards (richest, K/D, extracts, survival rate and the like). The session designs the page and its contract, not which boards ship or how each is scored. Mock it on phone and PC for the user before building: a tab or chip per board, the period (all time, this wipe, this week), friends or everyone, the top rows, and your own row pinned when you're off the page; a board that has no data yet shows a clear empty state. Agree the contract with the user: a board is an id, a title, how its value is shown (money, ratio, count, percent) and a minimum (raids played, say) before a ratio board lists you, so one lucky raid can't top it.
- [ ] **UI-13. Leaderboards: build it end to end.** Build the agreed page against a real server route so it's tested end to end, with two or three boards from data the server already has (`raids` outcomes for extracts and survival rate, `worth.ts` for wealth); K/D only if the server records kills, otherwise the board is defined and shows its empty state. Rules: rank only from what the server trusts (raids run on the raid server, not values the client sent), and don't scan every raid per view: keep ranks in a table updated when a raid ends and read the top rows plus the viewer's row. A test seeds accounts and checks the order, ties, the minimum and the viewer's row. Write the board rules into a new feature doc, `leaderboards.md`. *Done when* a seeded dev database shows every board on phone and PC.

## Open questions
- **Container search time** (session 10): Tarkov reveals a container's items one by one. Not designed; containers open instantly for now.
- **Melee** (raised in session 9; the user's answer, 2026-10-26): there is a Tarkov-style knife attack with good damage, for raids where you bring nothing at all and for close quarters (design.md → Core loop → Knife). Built in session 10b.
- **Saved stashes after item changes** (session 18): shrinking an item can make a saved profile fail the server's checks, and the server then refuses every stash save for it. Before release, decide how to repair profiles when content changes (drop or move what no longer fits on load, say).

## Reminders
- **Update the stale Characters line** in design/overview.md ("The base body is … from a CC0 asset pack"; also "Animations come from the pack") to point at our own body once CH-5 makes it the default. Noted 2026-11-13.
