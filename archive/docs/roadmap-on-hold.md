# On hold: roadmap sections

Sections taken out of docs/roadmap.md when their maps went on hold (the user's call). Not current work; don't follow them unless the user brings the map back.

## District (planned 2026-11-12 with the user; "Northpoint v2" while planning)
A new map, **replacing Northpoint (the user's call, 2026-11-12)**: **a suburban commercial district built on a hill, with the mall at its center**, built from scratch by generator script (the Silver Creek way) into `content/maps/district.json`. **Northpoint is not touched**; which one stays is decided after v2 plays. Story: **an evacuation point that was overrun**. Areas, size, in-between rules and building depths: design/maps/district.md (every DS session reads its summary first). As before, the user places spawns and loot.

**Bones first (the user's call):** POIs as boxes, roads and terrain heights are built, walked and discussed before any detail. The layout lives in one table in the generator (POI positions, footprints, levels, gaps), so stretching or squeezing the map after a review is a re-run. Nothing after DS-3 starts until the user approves the bones. **Every hand-over to the user (DS-3's walk and each later review) needs `node scripts/map-overlaps.mjs district` to pass first** (level-design.md → Review checklist).

- 3 finished sessions (DS-1, the sketch; DS-2, the bones graybox; RD-1, roads by hand and the ownership split).

- [ ] **DS-3. Bones review with the user.** *(2026-11-12: the first walk rejected the generated ground and roads; since RD-1 the user shapes the terrain and draws the roads by hand, then walks it again.)* Measured in the sim: walking and sprinting times between areas and edge to edge, the routes around and through the mall, open crossings over 40 m, lines of 70 m+, AI reach between levels, a first triangle and draw-call count. **Before the walk, the overlap check passes:** on 2026-11-14 it listed 30, every mall stair (main, department store, cinema) through its floor slab with no stairwell cut, and the garage ramps through the garage floors; fix them in `district-build.mjs`. The user walks it; we discuss the flow and adjust the table (size included). **The user approves the bones here.**
  - **Read:** DS-2's notes (archive) and design/maps/district.md → The bones graybox. Walk it from the raid list in a dev build (District, tagged test) or `/editor?map=district` → Play; `node scripts/map-report.mjs district` and `node scripts/district-probe.mjs` measure it. Change the table on the board (`/layout?map=district`), then `node scripts/gen-district.mjs`.
  - **Read:** level-design.md; MK-4's notes (the report does the measuring).
- [ ] **DS-4. Long-range pathfinding** (AI-4's open question): a coarse graph over the nav grid's regions, so long searches across a district stay cheap on a phone. Before any AI work.
  - **Read:** tech/shared-sim.md (navigation); design/ai.md.
- [ ] **DS-5. The mall's shell and service network.** Floors, the slope's two entry levels, storefront grid, employee halls, stockrooms, electrical, trash and security rooms, staff stairs, locked security doors and breakable access points.
- [ ] **DS-6. The mall court.** The indoor garden, the helicopter crash, the bridges, the checkpoint and field hospital; lines held near 30 m.
- [ ] **DS-7. The department store** (the user's spec: two floors, central opening, stockroom on the service corridor, receiving with a roll-up door, damaged upper floor) **and the cinema wing.**
- [ ] **DS-8. The mall's key stores and shuttered stores.** Each its own plan; generated alternatives for the user to pick from. Props are the user's detail pass.
- [ ] **DS-9. The roof terrace, the parking garage and the glass connector bridge.**
- [ ] **DS-10. The plaza (restaurant court, jeweler, bank, phone repair) and the hotel** (the command post and the boss's ground).
- [ ] **DS-11. The service quarter:** docks, the warehouse, substation, container stacks.
- [ ] **DS-12. The furniture store and the construction site.** The store is built on d2 (2026-11-16: showroom maze, the depot as the high-risk loot area; design/maps/d2.md → The furniture store). Open: the construction site.
- [ ] **DS-13. The strip row, gas station and surface lot** (the convoy wreck, armored vehicle, abandoned landing zone).
- [ ] **DS-14. The in-between:** the evacuation jam, terraces and stair cascades, the underpass, the culvert, service alleys, small structures, landscaping, evacuation leftovers; the 40 m rule measured. Split in two if it's too big.
- [ ] **DS-15. AI.** Scavs where the story puts them, patrols through the in-between and the mall's upper level, PMC points of interest, the boss at the hotel.
  - **Read:** design/ai-scavs-pmcs-bosses.md.
- [ ] **DS-16. Palette, finish and performance.** Its own palette (the approved mall finishes reused where they fit); triangles and draw calls against Northpoint and Silver Creek; a naming pass so every business name is made up.
- [ ] **DS-17. The freight elevator (built on d2 2026-11-16; open: a ranged buzzer, the AI's response, substation power; see design/maps/d2.md) (2026-11-12; replaces the rotating raid events, which the user scrapped for something consistent):** a switch near the warehouse opens a freight elevator after 10–20 s. Starting it sounds a **local warning buzzer**, heard well around the warehouse, which the AI hears as a loud sound; there are **no long global alarms** (annoying in playtests). The user's design: shallow, a door opening on loose loot, reusing Northpoint's freight elevator and switch; the fighting is in the warehouse. Open: how enemies respond (the user: spawns triggered around the warehouse; Claude: a standing scav guard, the buzzer heard by the AI, and a response squad walking in from out of sight), where the switch is, and whether it needs the substation's power. Details in design/maps/district.md.

Then the user: spawns, extractions, loot, quests. **Open:** whether District replaces Northpoint (quests, server tests and the raid id use `northpoint`) or both stay; raid length (about 25 minutes, to confirm in DS-3).

