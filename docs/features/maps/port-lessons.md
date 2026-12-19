# Port's lessons

What Port taught, good and bad, as rules for every map after it, the next port map first. Port grew past what it could keep up: a good flow and beautiful exteriors over interiors that read as rooms poured in to fill a shell. Read this before planning any map or building.

## Rules

### Order of work

- **Job first, footprint last** *(the user's call)*. For each building, in order: its job on the map, its hot spot and the reason that spot holds something, its rooms and what each is for, their sizes, and then the footprint that wraps them, with the exterior styled round that. Port went the other way, with outlines traced from an image and rooms poured in to fill them. That's why its interiors feel random.
- **A plan sheet shows rooms furnished, at scale, with the walking space.** The Dorms had an approved floorplan and still came out too tight to walk round, because the sheet showed walls and labels, not the beds and lockers in them.
- **Reuse a look, never a shell.** The good exteriors (Decisions, below) carry over as styles: rooflines, trims, fencing, signage. Their footprints don't, because they were sized for the rooms that didn't work.

### Rooms

- **Open and simple, like the Substation's control house** *(the user's call)*: few rooms, each big enough to walk round what's in it, readable at a glance on both floors.
- **Every room has a reason** for the building's job. If a building can't fill its floor with rooms that have reasons, shrink or split the building. Never pad it with rooms.
- **Fewer walls and doors.** A door goes where the room behind it needs one. A hallway goes only where the real place has one, and it never runs as a plain corridor lined with blank doors. Port's maze floors (Customs upstairs, the Ferry Terminal's second floor, the supply ship's decks) came from too many small rooms off narrow halls.
- **Furniture fits the room's job, in both directions.** No small room crammed so you can't walk through it (the Dorms' rooms), and no big room holding one desk (the Tug station, the berth shed, Storage Shed 2). Cover inside comes from the room's own furniture, never from pieces scattered to break sight lines (the Ferry Terminal's hall).

### Map shape and scope

- **Not square, not flat, not a grid** *(the user's call)*. The outline follows a coast or a basin, and the ground has terraces joined by ramps, stairs and cut roads. Terrain should change how you cross the ground without leaving dead ground. Port's square, flat outline with traced roads reads as a grid.
- **Never force routes** *(the user's call)*: water or terrain never splits the map so that a trip is either the long way round or through one choke point. That's why a horseshoe round an open bay was turned down.
- **Draws toward the edges, a crossing in the middle.** The top places sit apart toward the edges. The middle is a crossing with cover and modest loot (on the next port map, a bridge jammed with evacuated cars). Both Port (the Dorms) and Calder (its stores and big places) pull everyone to the middle.
- **Fewer places, each worth the trip.** A place is a draw with loot that justifies the walk, or it's route and cover. Nothing in between. Port's dozens of places cost more upkeep than they added.
- **Sized to be looted in one raid** *(the user's call)*. A party should be able to reach the places it picked, search them, sort its bag and get out within the raid timer. Port is too big to loot and sort through comfortably even in a long raid.

### Hot spots

- **A hot spot needs a reason to hold its loot**: a vault, a seizure cage, a citadel. Customs and the cargo ship work because of this. The Main Warehouse was meant to be the main hot spot but has no room that would hold anything of value, so it never became one.

### Spawns

- **A pool of single spawn points for PMC squads, not one opening place per squad** *(the user's call)*. Port gave each squad its own area to walk straight to, which made the start too calm. Points are picked one per squad from a pool and can sit on opposite sides of the same building, so squads compete early without a predictable fight at the spawn or instant deaths. Spawn points never see each other at eye height.

## Decisions

### What Port does well

- **The flow and the high-level layout** *(the user's call)*: an open road network with several ways between places, top spots spread round the map.
- **Exteriors** *(the user's picks)*: the Dorms, the Ferry Terminal, the Main Warehouse, the Shipyard Workshop, the Storage Sheds and their fencing, the Coast Guard station, the Maintenance Facility's workshop, the harbor plot's buildings, the Back Lane row (the Smokehouse, the fish shop, sets the standard for small buildings), the Truck Yard's tally sheds, and the keeper's house as the simpler style. How they're made: [exteriors.md](../../exteriors.md).
- **Routing pieces:** the military barrier wall across the road by the car park, which spices up the routes, and the bridge joining the Customs buildings.
- **The Substation's control house** is the interior reference: open, simple, easy to read.

### What Port does badly

- **Interiors:** too many rooms, walls and doors. Rooms are too small (the Dorms', the Container Yard's offices, its customs inspection building, the berth office) or too empty (the Tug station, the berth shed, the supply ship's mess, Storage Shed 2, parts of the Main Warehouse).
- **Clutter:** cover dropped to break sight lines makes rooms messy and hard to walk through (the Ferry Terminal's hall, the Shipyard Workshop's main room).
- **Finish the checks missed:** plain cubes standing in for detail, a head-height slab across the berth shed, loose parts and floor gaps on the tugs. Each map pass should catch these before the user's walk does.
- **Scope:** too big and too many places to bring up to Calder's standard, one builder script per piece.

### Calder's examples

- **The hunting store** is the best interior example so far. **The hotel** is a fair layout whose rooms need clearer jobs and contents. **The office** struggles with its rooms; don't use it as a reference.

## Where it lives

- Notes: the user's notes on Port, by place and room, are in `content/notes/port.json`.
- Docs: [port.md](port.md) (Port's own rules, frozen with the map), [level-design.md](../../level-design.md), [exteriors.md](../../exteriors.md).

## Open questions

- **Room sizes as numbers** for a check to enforce: the narrowest a room may be, the most doors per room, the least clear floor round furniture. Measure the Substation's control house and the hunting store against Port's flagged rooms, propose the numbers, and settle them with the user before the next port map's place plan (roadmap HB-2).
