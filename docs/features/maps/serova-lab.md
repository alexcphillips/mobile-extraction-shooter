# The Serova lab (working name)

A hidden biotech research lab, and the map medical loot comes from: one enclosed building on three levels, dense with small rooms, glass and keyed doors, in the spirit of the genre's lab maps. It must feel tight and tense: you see another squad through glass before you can reach them, and every turn offers a door worth opening. Planned, not built.

## Rules

### Shape

- **Fully enclosed** *(user's call)*: no outdoor ground. A raid starts and ends inside the building.
- **Ours, not a copy**: the genre's lab map lends its qualities (enclosed, keyed rooms, ways out that ask for something), never its layout, names or look.
- **A knot, not wings** *(user's call)*: rooms wrap round each other and round the tall spaces. No wing that is one hallway with rooms off it; that reads as an office or a hospital. Between two blocks there are several ways across, and stairs stand at every edge.
- **Three levels, each about 85 m by 55 m** *(user's call)*: a level much smaller is too small for the squads it holds.
- **Each level has its own character** *(user's call)*: the upper level is quarters and command, the main level is the labs, the lower level is a few big machine halls. A level that is only offices or only plant rooms gives nobody a reason to go there.
- **No long straight crossing**: doors stand across the long halls, and no room is a firing lane from one side of the building to the other. A ballistics range is out *(user's call)*.

### Squads, spawns and ways out

- **Five squads of one or two** *(user's call)*.
- **Eight spawn points at the edges of the three levels, five used a raid**, no more than two on one level, each near a place and not in one, none in sight of another.
- **Four ways out, spread over the levels and the sides**, and most ask for something first: power, a switch, a wait. One is always open.

### Glass

- **Bulletproof glass seals the prizes**: a room everyone can see into from every side and enter one way (the test chamber, the clean room, the cells).
- **Ordinary glass fronts the labs and offices**, so a shot through it is heard.
- Both kinds are the sim's own (`packages/shared/src/sim/glass.ts`); the map needs no new glass rule.

### Loot and keys

- **Seven to nine keyed rooms on the whole map** *(user's call)*: more is too many keys. Good loot also sits in ordinary rooms.
- **The map leans medical first, then lab electronics and research intel.** Military is a guard's seam only; [calder.md](calder.md) leaves it for a military map. The living quarters' household loot stays thin, since Calder covers it.
- **Loot is set last, for the whole map**, as on Blackwater ([blackwater.md](blackwater.md) → Rules).

### The company

- **The lab belongs to Serova** *(user's call)*, an invented biotech company.
- **No lore** *(user's call)*: Serova is a name and a brand color on props and items, as Voltex is. No outbreak story, and nothing that leans toward zombies.

## Decisions

### Setting

- **A lab, not a hospital**: a hospital is mostly repeated ward rooms on long corridors, and its loot is one kind.
- **Not an open campus** *(user's call)*: separate buildings on a hillside read as boxes on a lawn, not as a research facility.
- **No medical buildings added to Calder or Blackwater** *(user's call)*: the gap is filled by a map of its own.

### The levels

The sketch ([serova-lab-sketch.svg](../../reference/serova-lab-sketch.svg)) draws all three to scale. It is a concept, not the plan sheet.

- **Main level**: three blocks of rooms, each round a glass or open space. The clean room and its labs to the north, the test chamber and its observation and control rooms to the west, the freight hall to the east, and a knot of small rooms between them (cells, infirmary, decon airlock, a prototype workshop block).
- **Two spaces are two floors tall**: the test chamber, sealed in bulletproof glass on both levels, and the freight hall, crossed by a gantry.
- **Upper level**: a grow hall, an operations center, the director's apartment looking down into the chamber, and the staff's living rooms.
- **Lower level**: a cryo plant, a boiler hall, a generator hall, a garage and loading dock, a deep freeze and a storm drain. The ground under the test chamber is solid.

### Keyed rooms

- Eight on the sketch: the clean room, the test chamber, the server vault and the prototype vault on the main level; the director's apartment and security control above; the deep freeze and the strongroom below.

### Ways out

- The freight lift (called, then a wait), a tunnel door (power from the control room), the storm drain (its pumps on), and a vent shaft that is always open. A way out behind a switch is already how raids work ([raids.md](../raids.md)).

## Where it lives

- Sketch: `docs/reference/serova-lab-sketch.svg`.
- Docs: [port-lessons.md](port-lessons.md), [map-work.md](../../map-work.md), the roadmap's Serova lab sessions.
- Code: `packages/shared/src/sim/glass.ts`.

## Open questions

- **The map's name and id.** "Serova lab" is a working name; maps are named for the place.
- **Its tier.** The genre's lab map is the end-game map. Where this one sits in progression, and whether entering costs something, is undecided.
- **Which of Port's lessons bend here.** The prizes sit close together by design, against "draws apart", and a way out that tells the whole map would go against the Blackwater call on map-wide alarms. Neither is confirmed by the user.
- **Fog in the deep freeze, water in the storm drain, machine noise that covers steps.** Ideas from the sketch; none is checked against the sim or the renderer.
- **What an all-indoor map of three stacked levels costs** on the phone, in the light bake and in the nav bake. Not measured.
- **Faults the sketch still has**: everything meets at the freight hall and the halls round the test chamber; the sealed chamber is a block the west half routes round; three halls run the building's full depth.
- **Serova's brand color**, and a proper check of the name against real companies before a public release. A quick search found one unconfirmed small company of that name.
