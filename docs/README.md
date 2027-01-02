# Docs: what we write and how

Docs hold what the code and content can't tell you: **what a feature is for, the rules it must keep, and why we chose it.** They don't mirror the code or content. Anything that can be read from `content/` or the code is left out, so it can't go stale.

## Where each kind of fact lives

| Fact | Lives in | Not in docs |
|---|---|---|
| Names, stats, prices, levels, weights, timings, who sells what | `content/` JSON | never copied into docs |
| How a system works in detail | the code and its tests | point to the file instead |
| Values you want to see as a table | a script that reads content (e.g. `scripts/map-report.mjs`) | generate it, don't write it |
| History (what it was, when it changed) | `git log` | no dates, no "was X" |
| Open work | [roadmap.md](roadmap.md) | finished sessions are deleted, not archived |
| Purpose, rules, decisions and their reasons | `docs/features/<feature>.md` | — |

## Writing rules for feature docs

1. **One feature per file**, written from [features/_template.md](features/_template.md). Keep it short: about 1,000 words at most. If it's longer, split the feature.
2. **No values from content or code.** No stats, prices, vendor levels, loot weights or timings. One exception: when the number *is* the decision ("no more than one fitted at a time"). Then name the file or constant that holds it.
3. **Refer to content by id, in backticks** (`attachments-vendor`, `laser-sight`), never by display name. Display names get renamed; ids are checked.
4. **No history.** No dates, "was", "renamed", "until", or "the user's request on…". State the decision as it stands now.
5. **Mark settled calls** with *(user's call)* so they aren't re-argued. Give the reason when it isn't obvious.
6. **Point to code by file path**, never by line number.
7. **Update the doc in the same session that changes a feature's purpose or rules.** A change that only moves values (tuning, new items, renames) doesn't touch docs.
8. **One `###` header per topic** (a place, a system, a screen) under the template's sections, so a session finds its part with `grep -n '^###'` and reads only that range, never the whole doc. A new topic gets its own header.

## The check

`node scripts/docs-check.mjs` checks every doc and `CLAUDE.md`. Run it after editing docs; it exits non-zero on errors.
- **Everywhere:** dead links and file paths, and backticked ids that exist nowhere in content or code.
- **Feature docs also:** vendor display names (use the id), dates and history wording, and the template's required sections. It warns on number-heavy lines and long files.

## Features

Each feature doc gets written in its own session: read the code for that feature, then ask the user the "why"s. Before asking, search the archive (below) for that one topic. Status: ☐ not written · ◐ started · ☑ written.

- ☐ **combat**: guns, attachments, recoil, aiming, grenades, melee
  - ☑ [magazine-check](features/magazine-check.md): holding reload to see roughly how full the magazine is
  - ◐ [reloading](features/reloading.md): reloading from loose rounds, no magazine items, enemies' ammo (started: the rules; the work is roadmap ID-10)
- ☑ [flashlights](features/flashlights.md): lights on guns, who sees them, and glare
- ☑ [weapon-stats](features/weapon-stats.md): the shown gun stats, points, and what attachments may change (split from combat)
- ☐ **damage-and-health**: hit zones, armor, limbs, meds, timed effects
- ◐ [character-body](features/character-body.md): our body, skeleton, clips and gun actions (started: gun actions)
- ◐ [movement-and-controls](features/movement-and-controls.md): movement, stamina, touch/keyboard/pad input (started: the body's room by walls)
- ◐ [ai](features/ai.md): enemy types, squads, tactics, bosses, hearing (started: long-range pathfinding and the nav bake so far)
  - ☑ [bosses/captain](features/bosses/captain.md): the ship's boss, his crew, ambushes and pushing
  - ☑ [bosses/marshal](features/bosses/marshal.md): Blackwater's roaming squad of three, drawn to gunfire
- ☐ **inventory-and-gear**: grids, worn gear and rigs, weight, packing
  - ◐ [item-details](features/item-details.md): the item panel, its Sell, Source and Usage, and pooled market buying (started: the shell and material items; the work is roadmap ID-)
    - ◐ [item-details/usage-and-source](features/item-details/usage-and-source.md): the Usage and Source attached panels
    - ◐ [item-details/guns](features/item-details/guns.md): the gun panel: ammo, equip, stats, attachments
    - ◐ [item-details/ammo](features/item-details/ammo.md): the ammo panel: split, penetration, damage, firearms
    - ◐ [item-details/armor](features/item-details/armor.md): the armor panel: durability, protection, effects, coverage
    - ◐ [item-details/bags-and-rigs](features/item-details/bags-and-rigs.md): the bag and rig panel, and stored bags rolled and empty
    - ◐ [item-details/attachments](features/item-details/attachments.md): the gun part panel: effects, type, fits, fitting by dragging
    - ◐ [item-details/meds](features/item-details/meds.md): the med panel: HP or uses, activation time, what it does
    - ◐ [item-details/repair-kits](features/item-details/repair-kits.md): the repair kit panel, vest and helmet kits, and how repairs start
  - ☑ [mail](features/mail.md): messages, and what migrations and the market give back
- ◐ [looting](features/looting.md): how loot is rolled and checked: rarity, tables, blends, the loot check
  - ◐ [looting/containers](features/looting/containers.md): what can be searched, how full, what each kind holds
  - ◐ [looting/safes-and-records](features/looting/safes-and-records.md): safes and what they roll, filing cabinets and records
  - ◐ [looting/top-finds](features/looting/top-finds.md): mythics, paintings, the shuttle robot, each map's targets
  - ◐ [looting/map-loot](features/looting/map-loot.md): giving a map its loot, how its spread is judged, keys and key rooms
  - ◐ [looting/in-raid](features/looting/in-raid.md): searching, reach and sight, items on the ground
- ◐ [raids](features/raids.md): raid flow, spawns, waves, zones, extraction, switches, doors (started: extraction only)
  - ◐ [raid-events](features/raid-events.md): one event a raid from the map's pool, which AI squads play too (planned, not built)
- ☑ [vendors-and-quests](features/vendors-and-quests.md): vendors, barters, rep and levels, quests, XP
- ☑ [market](features/market.md): the player market: listing, buying, escrow and collecting, and its transactions
- ☑ [leaderboards](features/leaderboards.md): the Rankings page: boards, their scoring, periods and friends
- ☑ [profile-page](features/profile-page.md): your stats and raid history, opened from your level and name on the main menu
- ◐ [admin-board](features/admin-board.md): the owner's board: player changes, what the game records for it, and its pages
- ◐ [monitoring](features/monitoring.md): errors and crashes on devices, the raid server's health, costs and quotas, integrity, alerts (started: the rules; the work is roadmap MO-1–MO-6)
  - ◐ [morning-report](features/morning-report.md): the owner's daily report by email and phone (started: the rules; built in MO-4)
- ◐ [replays](features/replays.md): the raid server's recording of a raid and running it again, for admins (started: recording, replay, the board's list and a player's-view viewer; what the viewer lacks is roadmap RP-3)
- ☐ **hangar**: the base between raids
- ◐ [profile-and-server](features/profile-and-server.md): accounts, saves, wipes, social, admin (started: stash saves, limits on abuse, dev powers)
- ☐ **coop**: raid server, sync, party
- ☐ **hud-and-ui**: HUD, menus, stash screens
- ◐ [rendering-and-performance](features/rendering-and-performance.md): rendering, chunk merging, the phone budget (started: freeing the map's memory, dynamic resolution)
  - ◐ [lighting](features/lighting.md): the sun and sky every face is shaded by, per map (the sun and sky, baked shadows, what moves darkened where it stands, and flashes lighting the room)
- ☐ **audio**
- ☐ **tutorial**
- ☐ **editors**: map, item, loot, quest, sound editors, layout board
- ☐ **content-pipeline**: formats, schemas, compile, bundling
- ☑ [end-to-end-tests](features/end-to-end-tests.md): browsers playing the real game against every server, before a deploy
- ◐ [environment](features/environment.md): woods, ground and rocks between places, authored with care (planned)
- ☐ **maps/<map>**: one per playable map, covering its layout intent and areas
  - ☑ [maps/port-lessons](features/maps/port-lessons.md): what Port taught, good and bad, as rules for the maps after it
  - ◐ [maps/blackwater](features/maps/blackwater.md): the next port map, a dock basin with a few places each worth the trip (draft)
  - ◐ [maps/calder](features/maps/calder.md): the five-party city map, an abandoned evacuation point in a business district (planned, not built)
  - ◐ [maps/serova-lab](features/maps/serova-lab.md): the third map, an enclosed biotech lab on three levels where medical loot comes from (planned, not built)
  - ◐ [maps/downtown](features/maps/downtown.md): the city map meant to replace Calder, a headquarters and plaza ringed by small places, over a sunken riverwalk (bones built)

## Other docs (older format, to be trimmed)

These come from before this system. They are kept because no code holds what's in them, but they still carry values and history. Trim them to the rules above when a session touches one.
- [roadmap.md](roadmap.md): open work.
- [map-work.md](map-work.md): where any map session starts: the steps, the rules most often broken, the map-only standing rules.
- [props.md](props.md): the house style for props and item models.
- [optics.md](optics.md): how to build optics to the bar they need (the reference build, anatomy, budget, aimed checks, reticles).
- [level-design.md](level-design.md): what we look for in tactical layouts: the principles, and a table of its parts in `docs/level-design/` (planning a building, reach numbers, the review checklist, checking, the map report, reviewing a POI).
- [ui.md](ui.md): the house style for screens outside the raid (color roles, type, spacing, page anatomy, shared pieces).
- [exteriors.md](exteriors.md): how to dress a building's outside to the bar, without changing how it plays.
- [coop.md](coop.md): the multiplayer plan (PvP raids on Cloudflare).
- [platforms.md](platforms.md): the plan for desktop (Steam) and phone apps.
- [customization.md](customization.md): the plan for choosing your character's look (examples first).
- [manhunt.md](manhunt.md): a squad that hunts you, parked by the user.
- [hangar.md](hangar.md): the Hangar plan. Partly stale (crafting was removed for barters).

## The archive

The old docs (the design and tech folders, roadmap-done, the two indexes and the map docs) were deleted and are kept under the git tag `docs-archive`. Search them for one topic at a time, never in bulk; they're often out of date, so check what they say against the code:

```sh
git grep -n -i "<topic>" docs-archive -- docs
git show docs-archive:docs/design/combat.md | grep -n -i -A3 "<topic>"
```

The deleted map Port, its scripts and its doc are kept the same way under the tag `port-archive`.

A roadmap **Read:** line that names an old doc (`design/…`, `tech/…`) means that file in the archive, until the feature doc exists.
