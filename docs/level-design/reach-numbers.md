# Level design: numbers that decide what's reachable

What a player and the AI can step, jump, vault, fall and see, for sizing anything that is climbed, crossed or dropped from. Part of [level-design.md](../level-design.md).

### The table

From `MOVEMENT` in `packages/shared/src/sim/movement.ts` and `AI` in `packages/shared/src/sim/ai.ts`. The code is the source: check it when a value here decides a build.

| What | Value |
|---|---|
| Walk-up step | 0.45 m |
| Jump | 0.6 m; jump plus step mantles about 1 m |
| Jump, then vault (in the air) | ledges up to about 1.7 m above your feet |
| Vault over (from the ground) | 0.45–1.1 m high, up to 1 m deep, with a gap 0.8 m tall and 0.7 m wide above it |
| Vault's far side | its floor at most 1 m below your feet, so a climb over a wall too tall to vault from the ground needs a step on the far side as well as the near: steps up of about 1 m (a jump and mantle), the wall 0.45–1.1 m above the top step, a landing within 1 m below it |
| Landing on top from a vault | needs 0.8 m clear above the top across your path. A shelf or slab within 0.8 m above it blocks the vault. |
| Headroom | 1.8 m to stand, 1.2 m to crouch, 0.6 m prone. You can't jump while crouched. |
| Capsule | 0.35 m radius, so a gap needs about 0.75 m to pass |
| Safe fall | up to about 3.9 m (12.5 m/s); about 5 m bruises, about 7 m breaks both legs |
| Ladder | 2 m/s; it drops you 0.45 m past its top, onto whatever is there |
| Terrain slope | walked up to 45° (rise over run 1), walked down at any steepness. So steeper ground you can reach must have a walkable way back up, or it's a pit. Banks down to water: 35° or less from the top to below the deep line (the water level less 1.2 m), steep only below it |
| AI nav | 0.5 m cells, climbs 0.45 m, needs 1.8 m headroom (it doesn't crouch), slopes up to 45°; ladders marked for it link their foot to their top |
| AI sight | 120° view out to 70 m; full notice takes about 3 s at 25 m and 9 s at 50 m; crouching ×0.6 |
| Fall per drop-off step | keep to 3.3 m: drops of 3.6–3.7 m already cost a couple of leg HP in the sim |
| Doors in the nav grid | it's built with every door open both ways, and an open leaf stands its width out on either side of the wall and is solid. So keep about a door's width clear of furniture, stair feet and rails on the hinge side of every doorway. A leaf beside a stair foot cut the AI off from a whole upper floor (MT-6). And make a doorway at least 1 m wide: a narrower one leaves the AI a single cell to pass, and at some positions rounding shuts it out of the room. |
| Eye-height cover outdoors | measured in MT-7: a `log-pile-tall` blocks a standing eye only along its top log, and `rock-large` collides only to 1.45 m. Piles or rocks set to one side of a lane leave its center line clear, so set tall cover across the lane at an angle, alternating from each edge (props.md → Rural, timber and rail props). |
| Two-stage drops | you keep moving forward while you fall, further at a sprint (work it out from `walkSpeed`, `sprintSpeed` and `gravity`). A ledge you drop onto from an open edge above needs to be several meters deep, or to end against something taller that stops you, or a sprinting player sails past it to the ground. A ledge about a meter deep doesn't catch anyone. |
| Foliage | parts marked `foliage` (the pine's leaves) block the AI's sight as they do a player's, but shots, grenades and sound pass through: concealment, not cover. |
