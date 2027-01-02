# Level design: planning a building

How to lay out a building's floors before any geometry is built. The rules are the user's calls; a map's own choices (which room goes where) stay in its doc. Part of [level-design.md](../level-design.md).

### The method, in order

Work out how the real place runs, then make it good to fight in. The other way round gives shapes no builder would pay for, and the user sees them at once. The example to copy is `scripts/downtown-bank-plan.mjs`.

1. **Say what the place is for on this map**, and list what the user has settled about it. A picture they share is a source of ideas, not a plan to trace.
2. **List everyone and everything that uses it**: customers, staff, goods, the plant that keeps it running. For each: where they arrive, where they stop, what they handle, where they leave. Look up how the real place is run when you aren't sure.
3. **Give each group its own part of the building**, with its own way in, its own rooms in the order it uses them, and its own stair off to the side where that group goes. Most rooms fall out of this, each with its reason.
4. **Let the parts meet in as few places as the real one would** (a counter, a grille, the door of a vault). Those places are the fights, so put the main objective by one.
5. **Join neighboring parts until the floor loops**, through rooms that would open on both. A dead end is for a key room, an event's room, or a small room whose loot is modest.
6. **Spread the prizes so each way in is the best way to a different one.** Then where to enter is a decision. Measure the walk from every way in to every prize; one way in that is shortest to all of them is a fault.
7. **Add one or two ways in that the place never meant to have**, each with a story and a price: a wall dug through from next door, a lift jammed between floors that you can drop down and not climb. They come out short of the prize, never in it.
8. **Draw it**: rooms colored by group, each group's way as a line. A line that crosses another group's rooms, or walks round something, shows a fault before any measuring does.
9. **Ask of every stair, hall and door: would the owner have built it there, and why?** Faults this catches: a stair in the middle of the floor people queue on, a passage right round a room only so that it loops, a door onto a place that has nothing to do with the building. Give it a true reason or take it out.
10. **Only now measure the fights and mend them** (next section), then judge the play ([reviewing-a-poi.md](reviewing-a-poi.md)) and hand over the sheet with its worst faults named.

### Mending a sightline with the building itself

- **Set the target first**: for an objective people hold, next to no spot sees it and every way in at once.
- **Mend with what the place would have**, cheapest first: slide a door so two don't line up; turn a room round the corner of another room that has its own use; set the objective back in a recess; thicken or run on a wall that is already there. Never a loose piece put down to block a view.
- **Try several fixes side by side.** Copy the floor in a scratch script, change one door or wall in each copy and print the same numbers for all. It takes a second, and the first guess is often not the best.
- **Weigh the way through as well as the number.** Of two fixes, take the one that keeps a comfortable gap, even when the other hides a little more.
- **Look at the sheet after every change**, at the prefabs' measured sizes. Numbers miss a label over a table or a piece that is really three times as wide.

### The plan sheet

- **Tools:** `scripts/mapkit/plan-sheet.mjs` draws the sheet and prints what's wrong with it; `scripts/mapkit/plan-watch.mjs` says who can watch what and how far each walk is. A plan script gives them a `--watch` option that prints both.

- **A furnished sheet at scale comes first** *(the user's rule)*: every room, door, stair, window and piece of furniture at its true size, each room measured, shown to the user and reshaped with them before a wall is built. Reference sheets: `scripts/blackwater-dorms-plan.mjs`, `scripts/blackwater-customs-plan.mjs` (the header lists what the sheet can draw).
- **Borrowing from a proven classic level is fine:** take its ideas (how its buildings sit, how its floors flow), never its plan as drawn.

### Laid out as the real place works

- **No random scatter** *(the user's rule)*: every piece on a plan, indoors or in a yard, stands where the place's work would put it. Placing pieces one by one to break up views reads as scatter, however good the sightlines measure, and is rejected.
- **Find the place's order first, then furnish it:** what comes in, where it goes, what stands in rows. Racks and containers stand in parallel rows with one aisle width, docks line up with the aisles, desks and benches share a line. Repeated pieces keep one spacing.
- **Break long views with that order, not against it:** a wall between two halls, a gap in each row staggered from the next row's, a tunnel through a rack, a vehicle at work in a lane.
- **A big floor is split into halls you can tell apart,** each with its own job, not one hall filled with cover.
- Reference: `scripts/blackwater-depot-plan.mjs`, where rows, docks and chutes come from shared spacings rather than coordinates typed one at a time.

### Rooms

- **No room smaller than the room rule** *(the user's call)*: at least 4 m wide and 19 m², and at least 55% of its floor walkable round its furniture; no tiny bathrooms. The numbers live in the plan script (`RULE`), and the sheet marks any room that breaks them. The built map is measured against the same numbers by `scripts/map-rooms.mjs`.
- **Draw every leaf open before placing furniture** *(the user's notes on Downtown)*: an open door must leave the way past it clear, so it opens into an aisle, not at the end of a counter, and a small room with two doors has its table against a wall. Two seats face each other with room for legs between.
- **Don't repeat one lootable piece to fill a room** *(the user's call)*: two lockers and a rail of jackets say what the room is; the rest is stock that doesn't open.
- **Doors don't face each other across a hall, or stand within a leaf's swing of a hall's end door** *(found on the Blackwater Dorms)*: the AI's nav grid keeps clear of every open leaf, and leaves that meet close the hall and the rooms past them to every enemy. Stagger the doors along the hall; `scripts/map-rooms.mjs` lists what the AI can't reach on the built map.
- **Every room has a reason** for the building's job; a floor that can't be filled with reasons is shrunk or split, never padded. Each one's loot follows its job, and its value follows its exposure: a room by a side door stays plain.

### Halls and doors

- **Halls are open floor:** no door inside a hall or where two halls meet. A hall that reaches an outside wall ends in an outside door.
- **Halls loop.** A hall can snake round a room rather than dead-end, and a through room (a records hall, a briefing room) can close the loop on a floor.
- **A door goes where a route needs it,** never to fill a wall. Too many doors and small rooms is what made Port's floors a maze ([port-lessons.md](../features/maps/port-lessons.md)).

### Stairs

- **Inside stairs stand in walled stairwells** *(the user's call)*, open at the foot and at the head. **Never a door in front of a stair** *(the user's rule)*.
- **A stair goes where people arrive:** off the hall or lobby behind the front door or a bridge, rising the way the building reads. Never out in the open mid-floor, and never in a room of its own with nothing else in it.
- **One open feature stair** in a hall is allowed per building, as its centerpiece.

### Windows

- **A few wide windows, each placed where a view earns it** *(the user's call)*: over a counter, onto an arrival point, into an atrium. Never a wall filled with small panes.
- **An atrium is walled round** with those windows, not an open balcony, unless the map says otherwise.
- **Bulletproof glass is rare and always wears its wire grid** (`bulletproof` on a pane or a wall opening): both sides see each other and neither can shoot, so it belongs where that standoff sends people round by another way in. Players trust that plain glass breaks, so never use one for the other's job.

### Loot rooms

- **The busy main room is unlocked with two ways in** *(the user's call)*: a high-traffic room is worth more to a map than another key room.
- **A key room sits one locked door deep, behind an ordinary room,** with no window on its outside walls *(the user's calls)*, so it can't be watched from outside. Its one way in is the exception in [level-design.md](../level-design.md) principle 3.
- **What a loot room holds, its key and what the room is worth** are loot rules, not layout: [features/looting/map-loot.md](../features/looting/map-loot.md) → Keys and key rooms.

### Wrecked rooms

- **A collapse is a route on purpose:** a fallen floor is a walkable way between floors and a second way into the room below, built from walkable collapse prefabs (`scripts/blackwater-collapse-kit.mjs`) and proved with a walk test (`scripts/mapkit/collapse-kit.test.mjs`). It changes who reaches the room below, so weigh that room's loot again. The outside walls stay whole.
