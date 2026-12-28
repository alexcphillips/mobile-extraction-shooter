# Quest examples

The quests that ran on the deleted map Port, kept as examples for the redesign. They are out of the game, and nothing here is agreed for Blackwater. Each quest's own file beside this one has its full text, objectives and rewards.

The user's view of the old quests *(the user's call)*: there are too few and their difficulty climbs wrong, but some are good. So the redesign writes more of them with a better climb, and doesn't move these over one for one. A new quest takes a new id, because players who finished one of these have it saved as done.

## On Port, and how each could work on Blackwater

| Quest | Vendor | On Port | On Blackwater | What the place adds |
|---|---|---|---|---|
| [Car 7193](car-7193.json) | Armorer | Mark a boxcar in the rail yard | Mark the stalled wagon in the middle of the rail tunnel | A reason to go into the dark, on a route others use |
| [Down the line](down-the-line.json) | Armorer | Leave by the rail tunnel with loot found in the raid | Leave by the west portal with loot found in the raid | The lever in the rail depot, then a run against the gate |
| [Boarding party](boarding-party.json) | Armorer | Kill armored PMCs aboard the ship | The same, aboard the ship at the berth | A fight on the Captain's ground, with his crew about |
| [Lights out](lights-out.json) | Guns and ammo | Charges on the substation's transformers | The same, in the Substation's compound | Several stops in one walled place, each in a different part |
| [The Captain](the-captain.json) | Guns and ammo | Kill the Captain | The same, on his new ship | The map's boss as the end of a chain |
| [Panel readings](panel-readings.json) | Attachments | Read the panels on the substation's platform | Read the panels in the cable landing station | Sends players to a small place at the map's edge, not to the Substation twice |
| [The ledger](the-ledger.json) | Fence | Find the smugglers' room and copy their ledger | Find Customs' seizure room, then copy the second set of books in the transit shed's tally office | Two places, with a crossing between them |
| [Dead drop](dead-drop.json) | Fence | Stash cigarettes behind a false wall without killing a scav | Stash them in the ship chandler's rope store, under the same rule | Quiet work in the harbor row |
| [The log](the-log.json) | Fence | Get the ship's log out, then stash it in the Calder bank | Get it out of the Captain's cabin or the bridge, then the same | The ship without having to kill the Captain, and a second map |
| [Next run](next-run.json) | Medic | Stock a rescue boat's trauma kit early in the raid | Stock the trauma kit in the pilots' office, against the clock | A race across the map from any spawn |
| [Walk it off](walk-it-off.json) | Medic | Leave the map with a broken limb | The same, by any way out | No spot: the injury is the challenge |

The spots are drawn on the map by `node scripts/blackwater-loot-plan.mjs`.
