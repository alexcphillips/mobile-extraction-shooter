# The Marshal's men

Blackwater's roaming boss squad: three with unlike jobs (`marshal`, `anvil`, `wren`) who walk the woods between the inland places and come to the sound of a fight. They should feel like a trained team that turns up where the shooting is: you hear them before you see them, each one is a different problem, and a loud raid is what brings them to you.

## Rules

- **Three with unlike jobs, and each is a different fight** *(the user's call: a squad of named roles, over one boss with a crew of the same kind)*. The Marshal leads and presses; Anvil carries the machine gun and fires long bursts from where he stands; Wren has the long rifle and fights as a lookout does (features/ai.md → Lookouts). An enemy type's `guards` can be a list for this, one entry a kind.
- **They are their own characters, not anyone else's.** The squad shape is a familiar one in the genre; the names, looks and kits are this game's.
- **They walk one known circuit** through the pines between the Substation, the container depot and Customs (`MARSHAL` in `scripts/blackwater-ai.mjs`), halting at each stop. A player who has met them once knows where they walk.
- **Not every raid, off the spawns and off the top spots:** the spawn's `chance` leaves them out of most raids. No stop on the circuit sees a player spawn, they start at the stop furthest from all of them, and no stop stands against a place's fence.
- **They come to loud fights, never to a player they haven't found** *(the user's call)*. `skill.drawn`: they go to any gunfire they can hear, the AI's fights among themselves too, with the care of anyone checking gunfire: stopping short to watch, then creeping in. They are sent to where the noise was, never to where a player is. Not in a raid's first minutes (`DRAWN.after`): the first shots are fired near the spawns. A quiet player crossing the woods off their circuit is never hunted.
- **Heard before seen:** Anvil's steps carry like Jug's, and the three call to each other (features/ai.md → Talk you can act on).
- **Wren shoots from where the fight finds her.** Posted lookouts move between perches round their post; she has none, so she moves between `overwatch` spots near where she stands, or ducks where the map marks none. Her first shot at a new target lands wide, as any lookout's. Up close she fights as the others do, so getting in among the trees is the answer to her.
- **They have no ground to be held to,** unlike the Captain: no `territory`, so nothing stops them following a fight off the circuit. They walk back to it after.
- **The pull is what they carry:** the machine gun and the scoped rifle, and the Marshal's own loot roll. That keeps them apart from the Captain (his key door) and the coast guard station (firearms in number).

## Decisions

- **They work on the shared AI:** the guard squad, checking gunfire, the lookout's fight and the squad's lines are everyone's ([ai.md](../ai.md)). Only being drawn to others' fights is theirs, as a skill any enemy type could take.
- **A new squad, over Jug with guards or a hunter alone** *(the user's call)*: a lone marksman breaks "heard before seen", and a boss with a crew of one kind is the Captain again.
- **No `overwatch` spots are marked for the marksman yet:** where a perch is fair is the map's call, judged by eye, so she ducks between shots until some are placed.
- **The circuit keeps to the east pines.** The west woods hold most of the player spawns, and no circuit there stayed out of their sight.

## Where it lives

- Code: `skill.drawn` where shots are heard, and the squad lookout's spots in `keepWatch`, in `packages/shared/src/sim/ai.ts`; guards of several kinds (`guardsOf`) in `packages/shared/src/content/enemies.ts` and `packages/shared/src/sim/waves.ts`.
- Content: `content/enemies/marshal.json`, `anvil.json` and `wren.json`, their loadouts `marshal-kit`, `anvil-kit` and `wren-kit`; the circuit and spawn on Blackwater in `scripts/blackwater-ai.mjs` (`MARSHAL`).
- Tests: `packages/shared/src/sim/marshal.test.ts`. The raid runner takes `MARSHAL=on` or `off` to put them in every raid or none, and counts their kills and deaths apart from the other bosses'.
