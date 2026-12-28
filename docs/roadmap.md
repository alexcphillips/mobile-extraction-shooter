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

- [ ] **AI-23. PMCs travel like players.** On a route a PMC walks at full pace along the path and faces along it (`walkRoute`, `sprintRoute`, `moveTo`), the same down a corridor as across a yard. Pace and eyes come from the ground instead: open ground is crossed in dashes from cover to cover, with a halt behind each to look; indoors, near its stop and near where it last heard anything it walks; it stops at a doorway or the edge of the open before going through. Its eyes go to what could hold someone (openings, windows, the way it heard a shot, behind it now and then), not down the path. Short halts to listen, more of them near major places. This needs how open each nav node is, from the nav bake (static, like the regions), not rays each tick. It re-opens the user's call that PMCs walk their routes (they zoomed between loot spots): the dashes are short and end in a halt, so a sprint still means something. Confirm with the user before building.
- [ ] **AI-24. Squads move as squads.** Followers hold offsets behind the leader (`SQUAD.formation`, `followSpot`) and watch their side only once stopped. Loose and uneven instead: each picks its own way within a spacing band, staggered, watching its sector as it walks; at a crossing or a door one moves while the other covers, then they swap; nobody bunches in a doorway. A solo PMC is unchanged by this. Needs AI-23.
- [ ] **AI-25. A place is worked, not visited.** A stop is a point walked to, then every member searches at once facing its container (`lootStep`, `joinLeader`), or stands at a choke turning (`wait`). Arriving, a squad halts short with a view of the place, goes in by a door, and searches with one member on watch at the way in (a solo looks up between containers and breaks off at a noise). Sometimes it holds a spot over the approach for a while before moving on, and it leaves by another way than it came where there is one. Signs of someone are read: an opened door, a searched container, a body make it wary of the place. Start at `walkRoute`, `lootStep`, `pickStop`.
- [ ] **AI-26. Contact means cover.** Seeing you, a PMC walks at you to its range, sidesteps in the open until `AI.expose` runs out or it's hit, hides, and peeks from the spot it left; losing you on a hold roll, it stands where it is to watch the angle. Exposure becomes a judgment of the threat: a target facing it armed or firing sends it to cover at once, firing on the way (as `takeCover` does); a target that hasn't seen it is shot from where it stands. It closes by bounds between cover (the ambushers' `startBound` and `advance`), holds an angle from cover, and never repeats a peek that was shot at. Start at the `engage`, `cover` and `peek` cases of `behave`, `fight`, `findCover`. Cost to weigh: more cover searches per fight against `coversPerTick`.
- [ ] **AI-27. A fight is read, and remembered.** Hold, push and rush are dice. Each PMC reads the fight instead (its health and ammo, who is left on each side, who has cover, who saw whom first) and presses, holds, moves to another angle, or breaks off: back out of sight to treat its wounds (`treating`), then back in or away. A squad's read is shared, so two don't push while one retreats. After the fight it doesn't `calmDown` to unaware: it stays wary for minutes, keeps where the threat went, and travels and works places as on dangerous ground (AI-23, AI-25). A mate's death or body does the same. Needs AI-26.
- [ ] **AI-28. Aim like a hand.** `aimAt` swings its error round the target on a sine with all recoil pulled out, and a moving target adds error but never lag. A hand instead: a flick that lands off, a correction, then tracking that trails a mover and catches up when it stops, with recoil climbing in a long burst. The outcomes are held where the user set them: the same shots to kill and share of head and face deaths in `shots-to-kill.measure.test.ts`, still and strafing.
- [ ] **AI-29. Heard means hold (scavs and PMCs).** Footsteps and glimpses are walked straight up to (`investigate`). Heard close and coming nearer, or from the other side of a door or corner, an enemy holds: it picks the opening the noise's path to it comes through (as `startHold` picks a way up), backs to cover beside it, aims at it and waits, then creeps in aimed if nobody comes. One of a group holds. It must be fair to walk into: the full reaction time on first sight, a bounded wait, and a tell you can hear, which for scavs is a voice line (they call out when they hear someone, as Tarkov's do), so this adds the scav's `voice` lines. Start at `listenForSteps`, `heardAt`, `suspect`.
- [ ] **AI-30. Scavs have nerve, and lose it.** Scavs never treat wounds or back off (`fallingBack` is the ambushers' alone). Badly hurt, or the last of its group, a scav breaks contact, bandages if it carries one, and comes back only wary; never all of a group at once. Scavs get AI-26's cover with some indiscipline left in (`erratic`), so they stay unlike PMCs.
- [ ] **AI-31. Body language.** Peeks lean round a wall's edge (the player's lean, so the head-only aim rule applies), a crouch behind low cover while searching or holding; prone and jumping only if play shows a need. Judge after AI-26 in play.
- [ ] **AI-32. Spots a person would pick (do before AI-25).** Cover, flank and hold spots are sampled at random near the enemy each time (`findCover`, `findFlank`, `findVantage`), so it stands wherever a sample landed. The nav bake marks the spots instead, static like the regions: cover by the directions it hides from, overwatch spots with a view of a place's ways in, and the corners and doorways worth holding. The searches pick among those first and sample only where there are none. A map can add, move or forbid a spot by hand (a new marker kind, in the editor), so a place can be told where its defenders stand. Cost to weigh: the bake's size and time, and every map re-baked.
- [ ] **AI-33. PMCs differ from each other (after AI-27).** Every PMC has the one skill block, so every squad decides alike. A temperament rolled per PMC and stored on it (careful, aggressive, one that holds and waits) biases AI-27's read, AI-23's pace and how long AI-25 holds a spot; a squad takes its leader's. Few, and told apart in play by what they do, not by a label.
- [ ] **AI-34. Roles: the marksman and the lookout.** No enemy holds a roof or a window with a long gun, and features/ai.md → PMC kits bars a marksman style while the AI fights the same with every gun. A role that fights its own way lifts that: it keeps its distance, holds an AI-32 overwatch spot, fires slow aimed shots, moves after a few, and falls back rather than push. Scav lookouts at a map's marked spots first; a PMC marksman style after. A long shot must have a tell (a glint or a first miss), so it isn't a death from nowhere. Confirm with the user before the PMC style.
- [ ] **AI-35. The other gun.** An enemy with an empty magazine waits out the reload wherever it is. Close to its target it draws its sidearm instead (if it carries one), and reloads the long gun once out of sight. Loadouts that should have a sidearm get one. Melee charges only if play asks for them.
- [ ] **AI-36. Scavs take from the dead.** PMCs search the bodies they kill; scavs take nothing and nobody swaps guns. A scav near a body nobody is fighting over searches it and takes a few things, and takes a gun better than its own (its rounds with it). What it took is on its body when it dies. Kept inside the PMCs' few-items rule, so bodies aren't stripped before a player gets there.
- [ ] **AI-37. Talk you can act on.** Enemies shout on spotting someone and on throwing. Lines for reloading, a mate down, pushing, falling back and losing sight, said only when true and only in earshot, so a listening player learns what the squad does next. Scav lines come with AI-29's. Needs the voice lines themselves (a question below).
- [ ] **AI-38. Shot at from nowhere.** A near miss or a hit from someone unseen makes an enemy alert, and only Jug has a response of his own (`hurtUnseen`). Trace what a scav and a PMC do next, then give them one: off the line of the shot to cover that hides from that way (AI-32), prone or low if there's none, and a squad looking for the shooter from cover, not walking into the open toward it.
- [ ] **AI-39. Doors.** Enemies open a door on their way and leave it (`openDoorAhead`). A PMC closes the door of a room it holds or searches, and comes through one it expects someone behind from the side of the frame, not the middle. With AI-25's signs, a door found changed makes it wary.

**Questions for the user (PMCs that play like players):**
- AI-23 needs the walk-only route rule loosened to short dashes across open ground. OK, or keep PMCs walking and vary only halts and where they look?
- AI-25: may a PMC squad hold a spot for a while (a camper you can walk into), and for how long at most?
- Where do the scav voice lines come from (AI-29)? PMCs, Jug, the Captain and the crew have them; scavs have none.
- How long a PMC stays wary after a fight (AI-27): minutes (Claude's default), or the rest of the raid?
- Where do the new voice lines come from (AI-37), for PMCs as well as scavs?
- AI-34 lifts the no-marksman rule for a role that fights its own way. Scav lookouts only, or a PMC marksman style too?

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
  | Crack the container | Harbor | Cut open a sealed container in the container depot | As the Bank job, but in the open with many angles |
  | Call out Jug | Harbor | Sound a horn at a fixed spot; Jug comes to guard a cache there | He stays at that spot, so others can avoid him |
  | Ship's safe | Harbor | Start a timed safe on the cargo ship, which alerts the Captain's crew | The crew never leaves the ship, so only people aboard are affected |

- [ ] **OP-2. Manhunt: the squad and the hunt.** In the sim: who they fight (a faction of their own in `factions.ts`, with other players left alone until they shoot), coming in at an edge, the rough fix on where you are, leaving when you're dead or out. Start from how squads are spawned (`startSquads` in `squads.ts`) and the Captain's fix (`skill.aboard`). Tests for each rule.
- [ ] **OP-3. Manhunt: roles and clearing rooms.** The pusher, flanker and watcher, and the assault on a room. Today's grenade AI (`considerThrow` in `ai.ts`) can't do it: it won't throw within 10 m, while pushing, or without having just lost sight of you, and aims only straight at you. The pusher needs his own:
  - stop beside the doorway while the others get in place, opening the door if it's shut;
  - try random spots in the room, direct and off walls, and throw only if the simulated grenade (`predictThrow`) ends up in the room and he has cover from it;
  - take cover, then enter right after it goes off. Three frags each raid, about 20 s apart.
  - **Done when** a sim test has a player wait in a one-door room on each map and the squad clears it.
- [ ] **OP-4. The board.** The module's card and page, operations as content, choosing one before a raid, the server taking the loot at deployment, Power grid unlocks, and Manhunt's squad kit and cost. Starting numbers: guns worth 60,000–80,000 with mostly epic gear, about 185,000 a member; the cost, 2 `portable-satcom` and 2 `radar-system-designs` (about 141,000).
- [ ] **OP-5. The other events**, as OP-1 settles them. **Waits for** OP-1.

## Calder (planned 2026-12-09 with the user)
A five-party city map that sets the bar on its own: an abandoned evacuation point in a business district. Purpose, places and rules: [features/maps/calder.md](features/maps/calder.md). Every session re-runs the generator, passes the overlap check and reads `node scripts/map-report.mjs calder --compare port` before handing over.

- Finished sessions: CA-1 to CA-7, CA-9 and CA-10; CA-8 dropped (the user's call).

A review against the plan-first standards (map-work.md) found Calder passes its gates but its insides and outsides predate them. `node scripts/map-rooms.mjs calder --all` lists every room.

- [ ] **CA-12. Outsides that say what the building is.** The bank, the office's plaza face and the shops read as boxes with one sign beside the hotel, the museum and the hunting store; none is dressed with the kit (`dresser`). Each by exteriors.md, its own look, named from the street.
  - **Read:** exteriors.md; calder.md → Places.
- [ ] **CA-13. Rooms the review found.** The shops' floors holding little for their size (one shop at a time from a plan in `scripts/calder-shop-plans.mjs`, each judged for its play first; all done but the west half of the gas station's forecourt, which is still open paving with long lines, where a car wash would need new prefabs; bot raids' extraction on Calder swings threefold from one shop's rebuild to the next at the default raid count, so judge a scav or spawn change here on a longer run).
  - **Read:** planning-a-building.md; port-lessons.md → Rooms.
- [ ] **CA-14. Loot in reach by spawn.** The north spawn's reach holds far more than the south-west's and the east's (`node scripts/loot-heatmap.mjs calder`). The heat map's warnings are set against Calder itself, so they can't see it; decide a limit of Calder's own, then move loot or spawns and run the bot raids.
  - **Read:** calder.md → Edge band and spawns; level-design/checking.md → Spawns.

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

- [ ] **HB-2. Finishing the places.** Every place on draft C stands with its outsides, grounds and loot, each from its own plan script and builder (`scripts/harbor-*-plan.mjs`, `scripts/harbor-*.mjs`). Still open:
  - **Customs' Long Room** stays empty for now: judge its cover once it can be walked.
  - **Customs is over its worth in the loot plan** by about what its document drawers hold; settle it with the filing cabinets, not by thinning its other rooms.
  - **The light bake** waits for the user's word that the buildings are finished: take `harbor` off `SKIPPED` in `light-bake.mjs` and bake it then; until then check.mjs's draws gate measures it without a current bake.
  - **The Dorms' halls:** block 1's straight hall is one long line between its two end doors, and block 2's west hall another between its west end door and the corner's (settle how to break both); rails on the stairs; the corner lounge looks down the west hall. AI never enters 1-101, 1-102, 1-105 or block 2's utility room: doors facing each other across the hall close the nav grid there. Shifting one door of each pair would fix it, but the blocks change only on the user's word.
  - **The Substation's open truck bed** is cut off from walkable ground, so nobody can reach what it holds (`node scripts/loot-reach.mjs harbor` lists it).
  - **Read:** maps/harbor.md; port-lessons.md; level-design.md; exteriors.md for each building's outside.
- [ ] **HB-4. The roaming boss squad.** After the woods (EN-6): its circuit, how it comes to fights and its rules (features/maps/harbor.md), with its own doc under bosses/ and tests, like the Captain's.
- [ ] **HB-5. Opening Harbor.** Before the map ships: quests of its own, part of redoing all of them (the user's call: there are too few, and their difficulty climbs wrong). The ones that ran on Port are out of the game, kept as examples in [reference/quest-examples](reference/quest-examples/README.md), each with how it could work on Harbor. A new quest takes a new id, never one of theirs: a player who finished the old one has it saved as done. Then the raid stops being a draft.

## The Serova lab (planned 2026-12-27 with the user)
The third map: an enclosed biotech lab on three levels for five squads, where medical loot comes from. Purpose, rules and open questions: [features/maps/serova-lab.md](features/maps/serova-lab.md). A concept sketch of all three levels, to scale, is [reference/serova-lab-sketch.svg](reference/serova-lab-sketch.svg). Nothing is built.

- [ ] **SL-1. The calls that shape the plan.** With the user, before any drawing: the map's name and id, its tier and whether entering costs something, which of Port's lessons bend here (draws apart, map-wide alarms), and the three ideas the sketch leans on (fog, water, machine noise). Each goes into serova-lab.md.
  - **Read:** maps/serova-lab.md → Open questions.
- [ ] **SL-2. What an indoor map costs.** A test block of stacked rooms with glass, measured before the map is planned to depend on it: draw calls with levels above and below, the light bake with no sun indoors, the nav bake across stairs and a gantry.
  - **Read:** features/rendering-and-performance.md; features/lighting.md; features/ai.md.
- [ ] **SL-3. The plan sheet, block by block.** The sketch redrawn as plan scripts and sheets at scale, one block of one level at a time (the clean-room block, the chamber block, the middle, the freight hall, then the levels above and below). Each is judged for its play before the next, starting with the faults the sketch still has, and goes to the user as ranked findings with the sheet.
  - **Read:** map-work.md; maps/serova-lab.md; level-design/planning-a-building.md; level-design/reviewing-a-poi.md → Judging the play.
- [ ] **SL-4. Building it.** After SL-3: each block from its own plan script and builder, as Harbor's buildings are, with the map gates and before and after shots on every hand-over.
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
The whole set is being redone: the plan is [reference/quest-plan.md](reference/quest-plan.md), its shape agreed with the user. Rules: features/vendors-and-quests.md (Quests, Quest chains, Objectives). The quests that don't need Harbor are in the game.

- **Harbor's quests** are HB-5's: the eleven in the plan, level IV, which they open (`LEVELS_OPEN` in `scripts/mapkit/quest-climb.mjs`), and Harbor added to that script's live maps.

- [ ] **Category pages (cases) as quest rewards** (the user's call): a reward that unlocks one case, one per kind. Guns, Ammo and Meds exist; add Materials, Documents and Treasures (which item categories each takes is to settle with the user), then the rewards. The pages, their checks and auto sort exist (hangar.md → Stash); `categoryPages` in shared profile.ts returns none until a reward sets them. **Read:** hangar.md → The modules, Sizes.
- [ ] **`shiny-stock` is too long for its levels:** `fence` sells from a draw now, so its hand-over can't be bought and `node scripts/quest-climb.mjs` flags it. Fewer of the item, another item, or a later level; settle it with the user when the `fence` quests are redone.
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

- [ ] **LB-2. Painting spots from the user's boxes.** Mythics roll from their category's blends now, never a spot of their own (features/looting/top-finds.md). **Remind the user:** place a box where a painting should lean, id `loot-paintings` (not `todo-`, which means a prop request), on Calder and Harbor. Each box becomes a leaning spot rolling `all-paintings` (`lean`), `oneOf` across boxes with one id, folded into the map's loot script (`calder-loot.mjs`, Harbor's when it's made) so a re-run keeps it; then remove the boxes. Set chances against the map's `rarity-targets`, and run the overlap check and `loot-check`.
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

## Open questions
- **Container search time** (session 10): Tarkov reveals a container's items one by one. Not designed; containers open instantly for now.
- **Melee** (raised in session 9; the user's answer, 2026-10-26): there is a Tarkov-style knife attack with good damage, for raids where you bring nothing at all and for close quarters (design.md → Core loop → Knife). Built in session 10b.

## Reminders
- **Update the stale Characters line** in design/overview.md ("The base body is … from a CC0 asset pack"; also "Animations come from the pack") to point at our own body once CH-5 makes it the default. Noted 2026-11-13.
