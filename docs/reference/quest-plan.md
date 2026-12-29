# Quest plan

The plan for redoing every quest: how many, in what order, how hard, and what each one asks. The shape is agreed (Questions, below); single quests can still change as they're written. As each part is built its rules move to [vendors-and-quests.md](../features/vendors-and-quests.md), and this page goes when the quests are in.

## Questions

| Question | The user's answer |
|---|---|
| Are nine quests a vendor right? | Yes |
| Should level IV wait until Blackwater opens? | It waits on later maps: Calder and Blackwater reach III, the Serova lab and a fourth map IV |
| Should killing a real player count? | Yes, for both quests and XP |

## What is wrong with the set in the game

1. **Killing a real player didn't count**, for quests or XP. Fixed: they count as PMCs.
2. **Two quests wait on a key that almost never turns up.** The bank's and the server room's keys are each on the whole of Calder in about one raid in thirty, for all parties together. Both quests sit in the middle of a chain, so everything after them waits too.
3. **The levels have a hole in them.** The quests open steadily up to level 6. The next needs level 11, but every quest before it only brings a player to level 7. At roughly 500 XP a raid (an estimate) that is about 55 raids with nothing new.
4. **One chain a vendor means one hard quest stops that vendor.** And every quest is needed for the top level, so none can be skipped.
5. **No vendor can reach the top level.** The reputation isn't there without the quests that went with Port.
6. **One quest names an exit the player may not have.** Each Calder spawn opens only two of its four extracts, so a quest for one named exit depends on where you start.

## The shape

- **44 quests, nine a vendor** (eight for guns and ammo), in three bands.
- **Two strands a vendor.** The story strand (S1 to S5) goes to places and tells what the vendor is after. The trade strand (T1 to T4) can mostly be done on any map. The strands are woven into four chains across the vendors, so one to four quests are open at any time *(user's call)*; a hard quest stops only its own chain.
- **The reputation is set for four maps** *(user's call)*. Level II takes 5 of a vendor's quests, level III 12, level IV 24. The set below reaches II; it's to grow to about this many a vendor, in quests that can be done by then:

| Maps open | Quests a vendor | Reaches |
|---|---|---|
| Calder and Blackwater, the set below | 9 (guns and ammo 8) | II, and about half of III |
| Calder and Blackwater, filled out | 14 | III |
| and the Serova lab | 21 | most of the way to IV |
| and a fourth map, not chosen | 27 | IV, with some left over |

- **There are always quests to spare**, one at II, two at III, three at IV. Each quest gives the same reputation. Spending stays as it is.

## How hard: a budget in raids

| Band | PMC levels | Raids it should take | What it may ask |
|---|---|---|---|
| 1, learn | 1–3 | 1–2 | A place, common finds, a few scavs, one PMC. The cheapest kit is enough. No lock, no named exit |
| 2, prove it | 4–7 | 2–4 | One condition on a fight, a gun build, a locked room, usually with its key given |
| 3, risk it | 8–11 | 4–8 | Blackwater's far places, two things in one raid, a boss, a strong build |

- **Every quest's raids are worked out, not guessed** (`scripts/quest-climb.mjs`): finds from the map's loot, for a player who goes where the item is; kills, searches, survival and income from real raids. Over its band fails; under it is only a note, since raids can't show how fought over a room is.
- **What real raids showed** (few so far, from a handful of players: measure again with `--measure` before trusting a close call): a player searches far fewer containers than was guessed, and nearly every kill is at close range. So hand-overs ask for fewer, and long shots are shorter.
- **A quest may wait on a PMC level with nothing else open** *(user's call)*. The script shows such waits; it doesn't fail them.
- **A quest into a locked room usually comes with its key** from the quest before, with one use left, in place of cash. **Some may ask the player to find the key** *(user's call)*: the script shows how many raids that is likely to take, apart from the quest's own.
- **Blackwater's first quest at each vendor sits in band 2** *(user's call, over all eleven in band 3)*: it follows the vendor's third story quest, so Blackwater opens to a player as soon as Calder's places are done. Each is one place and no fight asked for; the second ones and the ship's are band 3.
- **One change at a time:** a quest is made harder by a place, a condition or a risk, never by a bigger count alone.

## The quests

"Keep" is as it is, "change" is an old quest reworked, "new" is new. Map: C Calder, H Blackwater, – any.

### Guns and ammo: fights with a condition

| | Quest | Asks | Map | Band | From |
|---|---|---|---|---|---|
| S1 | Street sweep | Kill four scavs (was five) | C | 1 | change |
| S2 | Contractors | Kill one PMC, AI or player (was two) | C | 1 | change |
| S3 | Hold the line | Find the checkpoint, then kill three scavs from inside it | C | 2 | keep |
| S4 | Lights out | Set charges on the Substation's transformers and get out | H | 2 | change |
| S5 | The Captain | Kill the Captain | H | 3 | change |
| T2 | Room by room | Kill three of anyone inside the hotel | C | 2 | new |
| T3 | Long shot | Kill two of anyone from 40 m or more with a bolt gun (was three PMCs from 80 m) | – | 2 | change |
| T4 | Clean sheet | Kill two PMCs in one raid and get out | – | 3 | new |

### Attachments: builds and electronics

| | Quest | Asks | Map | Band | From |
|---|---|---|---|---|---|
| S1 | Spare relays | Hand over one power relay found in raid (was three) | – | 1 | change |
| S2 | Third floor | Find the locked server room's door in the office building. Gives its key | C | 1 | new |
| S3 | Voltex racks | Get into the server room and check the racks | C | 2 | change |
| S4 | Panel readings | Read the panels in the cable landing station | H | 2 | change |
| S5 | Watch log | Take the radio log from the coast guard station and get out with it | H | 3 | new |
| T1 | Bench test | Build an ADAR with a red dot and a compensator | – | 1 | keep |
| T2 | Close work | Build an MP5 with a laser and quick handling (no suppressor: none is sold before level III) | – | 2 | new |
| T3 | Glass work | Two headshots on anyone with a 3x scope or stronger (was three PMCs) | – | 2 | change |
| T4 | Quiet work | Build a suppressed M416 with its recoil tamed | – | 3 | keep |

### Armor: getting out alive, and scouting

| | Quest | Asks | Map | Band | From |
|---|---|---|---|---|---|
| S1 | Way out | Get out alive | C | 1 | keep |
| S2 | Know the ground | Go into the hotel and the bank, then get out by any exit (was four places and one exit) | C | 1 | change |
| S3 | The long way round | Go into the museum, the hunting store and the laundromat in one raid, and get out | C | 2 | new |
| S4 | Dead wagon | Mark the stalled wagon in the middle of the rail tunnel | H | 2 | change |
| S5 | Down the line | Leave by the west portal with a set value of found loot | H | 3 | change |
| T1 | Dressed for it | Kill three scavs in a bump helmet and soft vest | – | 1 | keep |
| T2 | Pay your way | Get out with a set value of found loot | – | 2 | new |
| T3 | Weight | Kill two PMCs while wearing strong body armor | – | 2 | new |
| T4 | Boarding party | Kill three of anyone aboard the ship, and get out | H | 3 | change |

### Medic: the evacuation

| | Quest | Asks | Map | Band | From |
|---|---|---|---|---|---|
| S1 | Shelter stores | Hand over one water and one bandage found in raid (was two and three) | – | 1 | change, now first |
| S2 | The register | Find the hotel's registration desks | C | 1 | change |
| S3 | Aid depot | Leave bandages at the supermarket's depot, then check the laundromat's decontamination line | C | 2 | new, half of The register |
| S4 | Next run | Stock the pilots' office trauma kit early in the raid | H | 2 | change |
| S5 | Sick bay | Bring the patient list out of the coast guard station | H | 3 | new |
| T1 | Case notes | Hand over one laboratory notebook | – | 1 | new |
| T2 | Field dressing | Hand over one tourniquet found in raid (was a sterile dressing pack) | – | 2 | change, later |
| T3 | Walk it off | Get out with a broken limb | – | 2 | change |
| T4 | The operating list | Hand over a medical supply crate found in raid (was that and a surgery case) | – | 3 | change |

### Fence: contraband and locked rooms

| | Quest | Asks | Map | Band | From |
|---|---|---|---|---|---|
| S1 | Smokes | Hand over one pack of cigarettes | – | 1 | new |
| S2 | Case the bank | Find the deposit room's door. Gives its key | C | 1 | new |
| S3 | Deposit boxes | Get into the deposit room | C | 2 | change |
| S4 | The ledger | Find Customs' seizure room, then copy the books in the transit shed's tally office | H | 2 | change |
| S5 | The log | Get the ship's log out, then hide it in Calder's bank | H, C | 3 | change |
| T1 | Shiny stock | Hand over one smartphone | – | 1 | change |
| T2 | Buy-in | Pay money | – | 2 | keep |
| T3 | Dead drop | Hide cigarettes in the museum without killing a scav. Gives the command room's key | C | 2 | change |
| T4 | Room service | Copy the list in the hotel's command room | C | 3 | new |

## Still too long

- **Walk it off:** getting out with a broken limb is guessed, not measured, and comes out too long. It stays as it is *(user's call)*.

- **Shiny stock:** a smartphone is a rare find for its level. One is asked for, long as that is *(user's call)*.

## Risks

- **Friends can feed each other player kills.** Kills in your own party won't count, as in the rankings, but two friends queueing apart could still trade them. Only three quests need PMCs, and the ones that take anyone can be done on scavs, so the prize is small.
- **Quests draw players to the same rooms.** Good for fights, bad if every new player is sent to the hotel at once: it has four quests. If raids show it too crowded, Room by room moves to the office building first.
- **Blackwater's spots can still move** until the user has walked the map, so its eleven quests are written last.
- **Everyone starts over** *(user's call)*: the new set goes live with every account's quests and vendor standing reset. Money, items, PMC level and the Hangar stay.
