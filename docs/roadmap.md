# Roadmap to v1

**v1 =** a solo PvE game that's fun to play on an iPhone:
- one handmade map, built in the map editor;
- the full loop: stash → vendors and quests → raid → extract or die;
- persistence on the server;
- the map and item editors working well enough to make more content.

Co-op, weekly challenges, the flea market and trading are post-v1.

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
  - Items, prefabs, loot tables, enemies and a boss, quests and vendors, fitted to the map.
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
- ~~**(AI-4) PMCs don't survive Northpoint's scavs.**~~ The user's call (2026-11-08): they fight scavs only when they meet them (AI-9). **Still open:** every PMC is still dead within about 12 minutes, 40% of them to rival PMC squads in the first 2 minutes (squads start at player spawns and their routes meet). They already ignore each other's gunfire (AI-9), so they meet because their routes cross. **The user's call (2026-11-08): PMC against PMC is fine; routes keep squads apart early** (AI-9).
- ~~**(AI-14) PMCs still kill Jug on his ground**~~ AI-15 and AI-16 (PMC spawns, no blunt damage): Jug lives 3 of 6, PMCs kill each other once in 6 raids.
- ~~**Scavs against armor** (AI-16)~~ Fine as it is (the user's call, 2026-11-08). AI-11 kept too.
- ~~**(AI-18) Without Jug, rival PMC squads kill each other early**~~ AI-19's areas: 3 killed by rivals in the first 5 minutes (12 before).
- **PMCs are all dead by 15–20 minutes** (AI-9's and AI-10's measurements): attrition against scav waves, not the PMC count or squad size. Healing and better cover (AI-10) raised their kills (49 to 60 a 6-raid run) but not their survival: they win about 2.5 to 1, and meet more scavs than that. Sharpening them against scavs doesn't help either: a far harder scav handicap (AI-11) gave the same 15 minutes. Fewer scavs or slower refills, routes that keep PMCs off scav ground, or accept it (you mostly meet them early)?
- ~~**(AI-4) Path-search spikes**~~ Done as DS-4: long paths plan on a coarse graph of regions first, then search only that corridor; built at load, one detailed search per path *(user's calls)*. Rules and reasons in features/ai.md → Long paths. On the Mac, Port's long searches now all reach their goal at about 1 ms (most gave up at the budget before), and Silver Creek's raids no longer have a search over 5 ms.
- **(DS-4) Fewer AI-vs-AI kills on Silver Creek?** After the coarse graph, 12 headless raids had fewer scav and boss deaths to PMCs (wide spread, may be chance). Check whether PMCs now really go round the boss's ground early, as `ROUTES.bossPath*` meant, before tuning anything (features/ai.md → Open questions).
- **(AI-4) Switches:** should PMCs open switch doors (the main shutter's siren, the fire exit's chain) to leave? Today they skip those extractions.
- **(AI-7) PMCs kill Jug early.** In all 4 peaceful raids a PMC squad killed him within 6 minutes (as early as 46 s): bold and charging, he walks out to their gunfire and straight at a squad of 2–4, and his armor is only head and chest. Intended (PMCs thin him out, as they do in Tarkov), or should he leave PMCs be unless they come onto his ground or shoot him, or be tougher against AI?
- ~~**(AI-7) Enemies face −z on their first tick**~~ Fixed 2026-11-08 (AI-8 → Follow-up), with a wider arc search so the roof throw still works.
- ~~**Enemies never treat their wounds**~~ (found 2026-11-08: Jug won against every PMC squad in 3 of 6 Northpoint raids, then bled to death 8–11 minutes in). **The user's call (2026-11-08): no healing.** Jug is meant to be aggressive, not to stop and heal; bleeding out after a big fight is fine.
- [ ] **Boss spawner spawns the map's boss** (the user's request, 2026-11-08). The admin Boss spawner spawns Jug everywhere for now (`content/items/boss-spawner.json`, `spawns: "jug"`). Later it should spawn the boss of the map you're on (Jug on Northpoint, `boss-scav` on the test map and the Mall), e.g. by reading the map's boss wave. `spawns` is one fixed id today, so it needs a way to say "this map's boss".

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

- [ ] **Wipe prod before H4 ships** (no users yet): stored pages and vaults are reshaped on load, but a full old stash could fail its check.

## Silver Creek, the starter map (planned 2026-11-09 with the user)
See design/maps/silver-creek.md for the layout and the user's calls (a Customs-style rectangle about 320 × 150 m, spawns at both ends and extracts at the far end, trees kept to the edges, five river crossings, three landmarks). Sketch: https://claude.ai/artifact/9v38f2y7U7tuf5cdKBxc84. As with Northpoint, the user places spawns and loot, and the bones are approved before detail. The sketch still shows a church; it's now the fire lookout, office and sheds (MT-3).

- 12 finished sessions. v1 of the map is built; it hasn't been played yet.
- 2026-11-17 (not a session): the engine shed reworked: the loco shop on its south wall (machine shop, battery room, crew room, foreman's office), a balcony and a gangway onto the switcher's hood, the oil house, the fuel and sand stand, loot and five quest marker spots (design/maps/silver-creek.md → Engine shed). Built, not walked by the user yet. New prefab `freight-crate`.
- 2026-11-17 (not a session): the loader crane rebuilt (engine house a room), the rollway, the boom shack and the log jam dressed, loot there and in the kilns (design/maps/silver-creek.md → Log deck, Loot).
- 2026-11-17 (not a session): the company town: the fake safe a metal cabinet, electrics in the office and the station's stockroom, a cash register (new prefab) and fridge in the store, the box truck's wheels solid, and an open-ground pass (runs over 40 m 3,088 → 1,042 m²).
- 2026-11-17 (not a session): the kiln quest series deleted (Under the mill; Kiln four was already gone); Proper protection now follows Local Recon; the quest editor's tests moved onto that chain.
- 2026-11-17 (not a session): kiln 4 made the foreman's lockup: a footlocker (`luxuries`, `safe-jewelry`) and the tool chest (`mill-best-parts`) by placement loot overriding a prefab's container (compiler, tested), loose luxury and part; the stash crate, `kiln-stash` and the medical crate gone.
- 2026-11-17 (not a session): kiln 4's key room filled (stash crate, briefcase, medical crate, jewelry case with a loose roll behind its door, salvage and stash spots); tables `kiln-stash` reworked, `kiln-salvage` new; container `kiln-stash`; prefab `jewelry-case` (silver-creek.md → Kiln 4).
- 2026-11-17 (not a session): the foreman carries the kiln key (15%, three uses) and posts one guard on the filing loft (design/ai-scavs-pmcs-bosses.md → Foreman; loadout `carried` chance and uses, spawn `guardPatrols`, tested).
- 2026-11-17 (not a session): loot rules game-wide: mythic valuables and epic+ paintings loose only (out of `high-value`, `household`, `industrial`, `intel`, `lab-tech`, `medical-loot`, `military-tech`, `electronics`, `computer-parts-highend`, `cash-room-safe`; new loose tables `craftwork-prize`, `mythic-intel`, `mythic-medical`, `mythic-household`; test `scripts/mapkit/loot-rules.test.mjs`). New items into tables: `rigs` (in footlockers 0.12, lockers 0.15, weapon crates 0.3), the two surgery meds in `medical`, one-item tables for the eight keycards (unplaced). Open: the `military` table's mythic ammo and armor (raids-and-maps.md → Tables).
- 2026-11-17 (not a session): Silver Creek's loot pass: new tables `craftwork`, `craftwork-fine`, `fridge-home`, `till`; `household` lost its craftwork (every map); fridges, craftwork, household and the substation placed (silver-creek.md → Loot pass).
- 2026-11-17 (not a session): the redo of the rest of the map: the west extracts made places (company gate, trailhead), an open-ground pass on the middle and east (runs over 40 m map-wide 2,365 → 827 m²), ridge loot (silver-creek.md → The west extracts, Open-ground pass, Ridge loot).
- 2026-11-17 (not a session): eight spawn points round the edge with hard cover and no sight between neighbors, far-end extracts, enemy clearance from the spawns used (sim change, tested) (silver-creek.md → Spawns and extracts).
- 2026-11-17 (not a session): the fake-cover scan made a map tool, `scripts/map-fake-cover.mjs` (tech/editors.md → Fake-cover scan).
- 2026-11-17 (not a session): the fake-cover pass over the rest of the map (silver-creek.md → Fake-cover pass): poles, wheels, logs, the crane's outriggers, the excavator's stick and more made solid; the jam's tangle kept drawn on purpose.
- 2026-11-17 (not a session): the rail yard: an open boxcar at the dock, the caboose, section house and speeder shed made rooms, freight crates, the tower's bracing and chute solid, the portal dressed, loot and three quest spots (design/maps/silver-creek.md → Rail yard, dressed). New prefab `boxcar-open`.
- 2026-11-17 (not a session): the teepee burner dressed; the jack ladder made solid as a dead-end ramp perch (the user's pick), the waste conveyor solid where the overlap check allows (design/maps/silver-creek.md → The sawmill core). New rule: no fake cover (level-design.md 6a).
- 2026-11-17 (not a session): the rest of that list: the headgate house made a room (toolbox), the jack ladder's run and guide boom, a skiff and loose logs on the pond, the scaler's shack (scale book, quest spot) and paint marks on the log deck.
- 2026-11-17 (not a session): the bunkhouse and cookhouse dressed; footlockers, a fridge and two loose spots (design/maps/silver-creek.md → Bunkhouse).
- 2026-11-17 (not a session): the water tower and pump house dressed, a tool chest in the pump house (design/maps/silver-creek.md → Water tower).
- 2026-11-16 (not a session): the powerhouse on the south bank, the third electrical place (design/maps/silver-creek.md → Powerhouse). Built, not walked by the user yet. Same day: the saw hall's filing loft, catwalk, lumber shed, windows and paint (→ The sawmill core).
- [ ] **MT-14. Electrical spots near the ends:** a few containers' worth each, so every spawn has a low-risk option: a signal hut by the rail yard, the gas station's stockroom, a utility room in the company office.
  - **Read:** design/maps/silver-creek.md → Electrical places; level-design.md.

Later, not counted in v1 of the map:
- [ ] **MT-13. Conditional extracts:** the paid log truck by the road bridge is to be the map's contested central extract (2026-11-17, the user's PvP-minded spawn plan, silver-creek.md → Spawns and extracts); the train (the switcher can't reach the tunnel as the tracks stand: clear a track or skip the route, silver-creek.md → Rail yard; power it at the engine shed: bring or charge the switcher's batteries in the loco shop's battery room, the user's go-ahead 2026-11-17; the `sc-quest-shed-batteries` spot is there for it; road 2 is kept clear out east; switches already exist), the paid log truck, the raft. Water slows you since 2026-11-16 (waist deep, 70% speed); splashes, if wanted then.
  - **Read:** design/raids-and-maps.md (extractions, switches); tech/content-formats.md.

## Map tools (planned 2026-11-12 with the user)
Tools for building many maps together: faster loops, better-measured layouts, less repetition, fewer tokens. MK-1 to MK-6 are done. The rest land when a District session needs them. **Kit rule: a generator piece written once lives in its map script; written a second time, it moves to `scripts/mapkit/` with a sim test** (tech/editors.md → Map kit). Tool decisions go in tech/editors.md (editor and board) and level-design.md (the report's measures and yardsticks).

- 6 finished sessions.

- [ ] **MK-7. Plan variants.** For a room or building, generate several plans into a numbered top-down sheet (with each plan's report numbers: entrances, longest line, cover count), the user picks by number, and the pick is written into the map. For District's stores (DS-8) and in-between pieces.
  - **Read:** MK-3 and MK-4's notes.
- [ ] **MK-8. Editor overlays.** The report's heatmaps (long lines, open patches, AI sight coverage) painted on the ground in the map editor, updated after an edit settles, so a problem shows while reshaping. Before DS-5.
- [ ] **MK-9. Make the face check a gate.** Every prefab passes `node scripts/coplanar-faces.mjs --prefabs` (it meets every face at any turn, skips invisible colliders and faces lying against a box, so it replaces `prefab-flicker.mjs`, whose remaining hits are those). Make it a gate in the content test for prefabs, then retire `prefab-flicker.mjs`. Maps and item models still list pairs (see MK-10).
- [ ] **MK-10. Coplanar faces in Silver Creek and the tutorial.** `node scripts/coplanar-faces.mjs --maps` lists flush faces of two colors that tear. Generators now pull their own boxes' and cylinders' faces back before writing (mapkit/generated.mjs), so re-run `gen-silver-creek.mjs` (diff the user's hand edits first) and fix what's left in the scripts: walls, prefabs set flush, as Port's container spacing, kitchen run and customs wall were. Port passes.
  - **Read:** tech/editors.md (navigation overlay); MK-4's notes.
- [ ] **MK-9. Flow runs.** Headless raids (AI-9's runs) with simple player bots (spawn, a POI, an extraction) logging positions, fights and deaths to heatmaps: where fights happen, which routes get used, which areas nobody visits. A pointer, not a verdict: bots don't play like the user. Before DS-15.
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
- [ ] **CH-6. Upper-body actions,** played over any stance: aim and low ready, reload per gun class, knife ready and slash, grenade throw, each med, packing mags. Recoil, hands on the gun (IK) and turning to the aim stay in code. No animations for searching, levers or anything else that tells another player nothing. **The gun hold was retuned in CH-1** (sights at the eye, butt in the shoulder; tech/overview.md → Characters); knife ready, slash and empty hands are code poses there too, with the sim's arm zones per hold; left here: the hands' turns on the gun and knife (`HANDS`, once CH-2 has hands to judge). Re-measure shots to kill after any hold change.
- [ ] **CH-7. Drop the pack.** Remove `mannequin.glb`, `scripts/build-character.mjs`, the GLB loading, the `@gltf-transform` and `meshoptimizer` dependencies if nothing else uses them, and update the docs.

## Port (planned 2026-11-25 with the user)
The big six-party map, built as the user's reference image is (its eleven places, buildings, roads, lots, grass and coast) by `scripts/gen-port.mjs`. Purpose and rules: [features/maps/port.md](features/maps/port.md). Built so far: the whole layout as massing, the cargo ship's, the break-bulk berth's (shed, stevedores' tower, grounds), the Main Warehouse's, the Customs Office's, the Harbor Offices' and the Shipyard Workshop's insides, the Container Yard, the Fuel Depot, the Worker Barracks, the Maintenance Facility, the Storage Sheds and the North Checkpoint, the boardable cargo ship, the moored ship, cranes, woods, the image's vehicles and cargo, the harbor dock, the south road's quay, spawns with their cover, and the image's four extractions. The random in-between was removed (the user's call): until PT-12 is done, most areas have long open runs. Every session re-runs the generator, passes the overlap check, reads `node scripts/map-report.mjs port`, and checks its changes on an overlay of the image before handing over.

- [ ] **PT-1. Walk with the user.** Dev build, raid list → Port. Settle the name, and anything that reads differently from the image.
  - **Read:** level-design.md (Principles 5, 6 and 11; the open-ground check).
- [ ] **PT-12. The in-between, on purpose.** Each area's ground between the buildings dressed by design in its own builder, as the harbor dock and the south quay are: no random placement (only woods stay random). Meet the open-ground cap except at deliberate long crossings (level-design.md Principle 11), and give each long line a counter-position. One session each, the extractions' approaches first:
  - **b. West:** Customs Office, Radio Hut (the Substation is done).
  - **c. North:** North Checkpoint (the Container Yard and the Fuel Depot are done).
  - **d. Middle:** Dorms, Truck Yard, Maintenance Facility, Back Lane (the Main Warehouse's grounds are done).
  - **e. East:** Storage Sheds (the yard south of them is done), Boat Jetty, Trawler (the Cargo Docks' grounds, the Shipyard Workshop's grounds, the Tug Base and the tower crane's yard are done).
  - **Read:** features/maps/port.md (the in-between rules); level-design.md (Principles 5, 6, 11; the review checklist). Start from `node scripts/map-report.mjs port --zone <area>`.
- [ ] **PT-15. The slipway's last decisions** (features/maps/port.md → the slipway): whether its south arm and aprons get a fence to the east road, and her quest spots, with the user (her loot is in, `scripts/port-loot.mjs`).
- [ ] **PT-18. The Captain's spawn chance to 30%** *(user's call)*: `cm-boss-captain` spawns every raid for testing (no `chance`, in `scripts/port-ship.mjs`); set `chance: 0.3` once Port leaves testing.
- [ ] **PT-19. PMCs onto the player spawns** when those come back (features/maps/port.md → Enemies): `pmcs.pmcSpawnsOnly` off and the PMC points in `scripts/port-ai.mjs` removed; re-check that squads start apart and out of sight.
- [ ] **PT-11. Palette, finish and performance.**
- [ ] **PT-13. Maintenance Facility quest spots** (planned with the user after the facility's review; the loot is in, `scripts/port-loot.mjs`):
  - **Foreman's office** (garage mezzanine): a quest for the fleet's service logs.
  - **Inspection pit** (garage): a quest to check under the truck.
  - **Control room** (workshop roof): a quest marker.
  - **Dispatch upstairs** (workshop annex): the fleet keys and the dispatch ledger, as quest items.
  - **Oil store's flammables cage**: a key quest.
  - **Open:** whether the foreman's office or the cage is a key room (one way in, through the locked door); whether the workshop's roof gets a player-only ladder at its west end.

Then the user: final extractions, quests.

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
Consumables that give **timed effects**: painkillers hide pain, injectors boost (or cost) something for a while. They go in the sim (`packages/shared`), so co-op hosts agree. The Hangar's rule holds: only items change your character, and only in a raid (hangar.md). Each session puts its new stats in the item editor. Sessions after PK-1 are a first cut; PK-1 may reshape them.

- [ ] **PK-1. Finish the design with the user.** No code. Settle the questions below, write the answers into design/damage-and-health.md (a new Timed effects part) and tech/items-and-inventory.md, then rewrite PK-2 onward to fit.
  - **Read:** design/damage-and-health.md (Limbs, Healing, Feeling hurt); design/combat.md (Sights move); design/movement.md (Stamina); hangar.md (Trauma bay); tech/items-and-inventory.md (meds).
  - **Questions, most important first** (Claude's suggested default in brackets):
    1. **What does a painkiller cost you?** With no downside it just switches PS-1 off. [It lasts a while (about 2–4 minutes), and as it wears off you get a short tremor; no other cost.]
    2. **What does a painkiller hide?** Broken-arm sway and aim time, the low-health tremor and breathing, the pain edge? **Does it quiet the blacked stomach's groans that enemies hear?** That one changes fights. [All of PS-1 and the arms' sway, but not the arms' aim time; groans quieter (half the range), not gone.]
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
The sim runs at 30 ticks a second from inputs with seeded random numbers, but **bit-exact determinism was never required** (tech/shared-sim.md: the co-op host is authoritative), so replaying from inputs has to be made exact first, then kept exact by tests.

- [ ] **RP-1. Exact replays.** Find and remove what can make two runs of the same inputs differ (time read from the clock, `Math.random`, iteration over unordered collections, anything the client feeds back into the sim). A test runs raids twice from the same seed and inputs and compares a **state hash every second**. Then **a recording**: the raid's seed, content version and build, a full state snapshot at the start, the inputs per tick (compact: a few bytes a tick, changes only), and a state hash every second so a replay that drifts is caught where it drifts. **Known limit:** JavaScript engines may disagree on `Math.sin`, `Math.exp` and the like in the last bit, so an iPhone (Safari) recording may drift on a PC (Chrome or Node). Replays of iPhone recordings run in WebKit (Playwright), or the recording carries a full snapshot every 30–60 s to re-sync from.
  - **Read:** tech/shared-sim.md; tech/overview.md.
- [ ] **RP-2. Death replay.** When you die, watch the last **10–15 s** again from the killer's eyes (then from yours, a toggle), with the damage log's hits and zones beside it, then the post-raid screen. **It's the same recording as RP-1 and RP-3** (the user's note, 2026-11-12: one recording, the inputs that rebuild the whole match). Replaying from the raid's start would mean re-simulating up to 20 minutes at the moment you die, so the phone also keeps a snapshot every 5 s in a ring buffer as a shortcut to start from, then plays the recording's inputs from there with the same renderer. **Measure the snapshot first:** if it costs more than about 2 ms or allocates a lot on a phone, keep cheaper transform frames (positions, facing, pose, shots for characters near you) instead, which can't drift (a separate, local-only record; the uploaded recording stays inputs). Skippable, and off for zombies (leave zombies alone). In co-op, the host's state is what's replayed (later, with coop.md).
  - **Read:** design/damage-and-health.md (HUD, damage log); tech/client.md; RP-1's notes.
- [ ] **RP-3. Recorded sessions for debugging, monitoring and analytics.** Upload a raid's recording (RP-1) for a whole raid, then replay it on a dev machine to see a reported bug or a crash exactly. Sample a share of raids, plus every raid that hits an error or a slow frame. On the server: store them, an admin list with filters (map, build, device, errors), and a viewer. Analytics come from the same data (where people die, what kills them, how long raids last, extraction rates). **Before real users:** recordings are game inputs only, never the screen (the user's note, 2026-11-12), but they're still tied to an account, so the privacy policy (needed for accounts anyway) says they're kept for debugging and stats, with a retention limit (say 90 days). A consent prompt or opt-out isn't planned; check that's still right if analytics go beyond fixing and balancing the game, or for EU players. Upload size cap: gzip, and 20 minutes of inputs should be well under 1 MB.
  - **Read:** tech/server.md; tech/client.md; RP-1's notes.

## Scav runs (proposed 2026-11-12, design to confirm)
- [ ] **SR-1. Play a raid as a scav.** A random scav kit (from the scav loadouts), on a cooldown, so losing your gear never locks you out and you can learn a map for free. **To decide:** cooldown length; whether scavs treat you as one of them (and what breaks that: shooting a scav); which maps, spawn points and how late in the raid you join; whether PMCs are hostile (yes, as now); what you can take home (all of it to the stash, as in Tarkov); quests and XP on a scav run or not; whether the Hangar can shorten the cooldown. Reuses scav loadouts, spawns and the AI's sides.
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

## Quest objectives overhaul (planned 2026-11-13 with the user)
The brief is in features/vendors-and-quests.md → Planned. **Each objective kind and condition goes into the quest editor in the session that adds it**, as with the item editor. **The sim records facts** (kills with their details, zones entered, interactions, the exit used); **shared `quests.ts` judges them** against objectives, so the server's `/end`, the results screen and the in-raid Quests tab use the same rule, and co-op hosts need nothing extra. Quest content is rewritten in place, not migrated (prod gets wiped; no-migrations rule).

- [ ] **QO-1. Finish the design with the user.** No code. Settle the questions below, write the answers into features/vendors-and-quests.md (Planned) and tech/quests-and-vendors.md (the objective schema), then rewrite QO-2 onward to fit.
  - **Read:** features/vendors-and-quests.md (Quests, the overhaul brief); design/raids-and-maps.md (zones, extraction); docs/coop.md (Decided).
  - **Questions, most important first** (Claude's suggested default in brackets):
    1. **When is a quest item banked?** [Once you **extract** with it, it stays in the quest inventory until it's used, through any number of deaths. Before that it's lost on death. Vendor-given items are banked from the start. That one rule covers the logbook, the cross-map checkpoint and the markers.]
    2. **Can a quest fail for good?** "Without killing scavs" and "survive this raid" could fail the quest or only reset that raid's try. [Reset the raid's try only. Nothing fails for good, since permanent fails cause burnout too.]
    3. **"Broken limb" means whose?** [Yours, as Tarkov's "while suffering from…" conditions; the target's state isn't tracked well enough to judge.]
    4. **Weapon build: keep the gun or hand it over?** [Keep it. The objective checks a gun in your stash and ticks, so a build you liked isn't taken.]
    5. **The stat scale.** Gun stats are multipliers now, so thresholds need shown numbers: ergonomics and stability 0–100 made from the mods, weight in kg, capacity the loaded magazine, range in m. [Derived numbers shown in the details panel, with the formulas in combat.md.]
    6. **Negative rep:** can losing rep drop a vendor level you've reached? [No: rep can fall, levels stay. The loss slows the next level.]
    7. **Interactions' drawn screens:** a real minigame each, or a themed hold-to-use overlay (art and a progress bar per kind)? [Overlay. Five minigames would be a project of their own on a phone.]
    8. **Zone conditions in 3D:** "the mill" vs "the tunnels under the mill" need heights, but named zones are flat. [Quest zones: a named zone with an optional floor and ceiling and a **hidden** tick (no map label), drawn in the map editor.]
    9. **Kill credit in co-op:** the killer only, or the party? [The killer only, as XP already works.]
- [ ] **QO-2. Found in raid on death, and hand-overs.** Dying or going missing strips FIR from what the raid gained, the vault included; brought-in FIR stays (`settleFound` runs on every outcome now, so a GPU vaulted in a raid you die in comes out FIR). Hand-over objectives get `found` (FIR only), any source, or money. Editor fields, tests.
  - **Read:** features/vendors-and-quests.md (Hand over, overhaul brief); tech/quests-and-vendors.md; `settleFound` in sim/raid.ts.
- [ ] **QO-3. The objective model.** Quest format 2: steps, objectives as `kind` + conditions + count + scope (one raid or cumulative), raid-wide modifiers. A raid **record** the sim fills and `/end` takes (replacing `investigated`, `killed`). One judge in shared `quests.ts` for the server, results screen and Quests tab. Port the five quests and the existing kinds (investigate, extract with a quest item, hand over). The editor shows steps and gets a condition list. Tests.
  - **Read:** tech/quests-and-vendors.md; tech/editors.md (quest editor); QO-1's notes.
- [ ] **QO-4. Quest zones and discovery.** Zones with floor and ceiling and the hidden tick, in the map editor. The sim records zones entered; the discover objective, with "and survive". The zone condition for later kinds. Tests.
  - **Read:** design/raids-and-maps.md (Named zones); tech/editors.md (map editor); docs/level-design.md only if placing zones.
- [ ] **QO-5. Eliminations.** `DeathEvent` gains what the judge needs: weapon and its attachments, distance, killing hit zone, victim type and faction, the killer's zone, worn gear and status. The eliminate kind and every condition from the brief, in the editor's condition list. Tests per condition. Split it if the editor part runs long.
  - **Read:** design/damage-and-health.md (hit zones, limbs); tech/shared-sim.md; QO-3's notes.
- [ ] **QO-6. The quest inventory.** Its own grid in the gear and the raid inventory: items land there, can't be moved out, dropped, sold or vaulted. Banking as QO-1 decides; vendor-given items. Quest items stop going through the normal grids (`takeQuestItems` goes). Cross-map chains work. Tests.
  - **Read:** design/inventory-and-ui.md; tech/items-and-inventory.md; tech/quests-and-vendors.md.
- [ ] **QO-7. Place, mark, interact and stash.** Quest spots on maps with a kind (place, interact, stash), hold-to-use with an overlay per kind, a time window from the raid's start, placing a quest-inventory item, leaving regular items. Power is a kind that does nothing yet. Editor fields, tests.
  - **Read:** design/controls.md (use button); tech/editors.md; QO-6's notes.
- [ ] **QO-8. Extraction objectives and conditions.** Extraction zones get requirements: pay x, or no backpack. The extract objective (by a given exit, or with FIR worth ≥ x), "search a place" (enter a loot area or open a container), raid-wide modifiers. Tests.
  - **Read:** design/raids-and-maps.md (Extraction).
- [ ] **QO-9. Gun stats and build objectives.** The shown stats from QO-1 (ergonomics, stability, weight, capacity, range) in the gun's details panel, then the build objective (thresholds and named attachments, checked against stash guns). Editor fields, tests.
  - **Read:** design/combat.md (attachments, stats); design/inventory-and-ui.md (Item details).
- [ ] **QO-10. Vendor objectives and rep trade-offs.** A "reach level n with a vendor" objective, and rewards that take rep from other vendors. Editor fields, tests.
  - **Read:** features/vendors-and-quests.md (Vendor levels).
- [ ] **QO-11. A quest content pass.** Rework Silver Creek's starter chain and write a showcase set that uses every kind, including one chain across two maps with a checkpoint. Check the spots on the maps with the tools, never by reading map files. Required items follow hangar.md → Where required items come from.
  - **Read:** features/vendors-and-quests.md; design/maps/ for the maps used.

## Attachments from the user's list (planned with the user)
The parts, and how to turn their marks into points: [reference/attachment-list.md](reference/attachment-list.md). Rules: [features/weapon-stats.md](features/weapon-stats.md). Each part gets a model in the house style ([props.md](props.md) → item models), a value and a rarity; loot tables and vendors come in a later content pass. Delete a slot's section from the list once it's built.

- **Which guns get which slots** *(agreed with the user; adjust in each GM session)*. Foregrip and rear grip: m416, akm, adar, mcx-spear, mpx, ak-74m, aks-74u, rpk-16, saiga-12, scar-h, g3, mp7, m250. Foregrip only (the grip is part of the body): mp5, ump45, k10. Barrel, only where the list has barrels: m416, akm, ak-74m, mp5, mp7, mp-133, saiga-12, aa-12. None of the three: pistols, awm, sv-98, r93, sks, svt-40, pkm, as-val, vss, uzi, uzi-pro, aug-a3, p90.

## After v1 (not scheduled)
- Co-op vs. AI, phones and PCs together (a player's device hosts, others connect over WebRTC; client movement prediction, shared loot rolls, quest items only for the holder). The plan, session by session, is [coop.md](coop.md).
- Weekly admin challenges (raid configs, publishing from the server without a redeploy).
- NPC flea market (explain it and decide first). Trading with friends.
- Gyro aiming, water slowing movement, more attachment slots.
- Inventory icons drawn from item models (left out of session 18b).

## Open questions
- **Container search time** (session 10): Tarkov reveals a container's items one by one. Not designed; containers open instantly for now.
- **Melee** (raised in session 9; the user's answer, 2026-10-26): there is a Tarkov-style knife attack with good damage, for raids where you bring nothing at all and for close quarters (design.md → Core loop → Knife). Built in session 10b.
- **Saved stashes after item changes** (session 18): shrinking an item can make a saved profile fail the server's checks, and the server then refuses every stash save for it. Before release, decide how to repair profiles when content changes (drop or move what no longer fits on load, say).
- **Silver Creek's PMCs late in the raid** (MT-9; eased 2026-11-11, when the map got edge waves and 3 squads: 0.8 PMCs a raid left at 15 minutes): with weak scavs they mostly lived (20 of 33 at 15 minutes) and leave by the ends' extractions at 75–90% of the raid, so a starter extracting late may meet a geared squad there. Fine as the map's danger, or keep Silver Creek's squads off the ends (their own extraction, or leaving earlier)?

## Reminders
- **Update the stale Characters line** in design/overview.md ("The base body is … from a CC0 asset pack"; also "Animations come from the pack") to point at our own body once CH-5 makes it the default. Noted 2026-11-13.
