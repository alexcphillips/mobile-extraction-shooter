# Manhunt (parked)

An elite PMC squad hunts you: beat them and their gear is yours. **Parked by the user:** nothing depends on it, and it's the dearest squad AI in the plans. Don't start it until they bring it back. It had a place on the Hangar's Operations board, which is gone, so how a player starts one is open.

## Rules
You pay to have an elite PMC squad hunt you: beat them and their gear is yours.
- **Who they fight** *(user's call)*: your whole party, and nobody else. Scavs, PMCs, bosses and the squad all ignore each other. Another player is left alone unless they shoot the squad; then it fights that player.
- **No markers on screen** *(user's call)*: the game draws no symbols pointing at people. Their arrival is a distant radio call that only the hunted party hears.
- **They come at an edge, well away and out of every player's sight, after a head start** of about 6 minutes, varied so it can't be timed. At least 80 m away.
- **They know roughly where you are, never exactly** *(user's call)*: the building, not the room; outdoors, a rough area. Refreshed now and then, so moving quietly shakes them for a while.
- **Three, each with a role** *(user's call)*: the **pusher** closes in and clears rooms; the **flanker** comes from another side and waits for contact; the **watcher** hangs back with a longer-range gun over your way out. The last one alive turns cautious.
- **Waiting in a one-door room never works** *(user's call)*. They don't file through the door: the watcher and flanker take their places, the pusher grenades the room, then they go in. Grenades again if you stay. Out of grenades, the pusher and flanker enter together.
- **The pusher likes to open with a grenade** in any building or room fight *(user's call)*. It needn't be accurate, only end up in the room, thrown or bounced, and not at your feet every time. He takes cover from it, though AI can't be hurt by their own squad's grenades, or it looks like cheating.
- **When you die or get out, they walk to an edge and leave**, lootable on the way.
- **Expensive to start** *(user's call)*: their gear is rare to epic, mostly epic, so the cost is set against what their kits are worth. Guns have no rarity tiers, so theirs are picked by value. One hunt a raid.

## The work, if it comes back
- **The squad and the hunt.** In the sim: who they fight (a faction of their own in `factions.ts`, with other players left alone until they shoot), coming in at an edge, the rough fix on where you are, leaving when you're dead or out. Start from how squads are spawned (`startSquads` in `squads.ts`) and the Captain's fix (`skill.aboard`). Tests for each rule.
- **Roles and clearing rooms.** The pusher, flanker and watcher, and the assault on a room. Today's grenade AI (`considerThrow` in `ai.ts`) can't do it: it won't throw within 10 m, while pushing, or without having just lost sight of you, and aims only straight at you. The pusher needs his own:
  - stop beside the doorway while the others get in place, opening the door if it's shut;
  - try random spots in the room, direct and off walls, and throw only if the simulated grenade (`predictThrow`) ends up in the room and he has cover from it;
  - take cover, then enter right after it goes off. Three frags each raid, about 20 s apart.
  - **Done when** a sim test has a player wait in a one-door room on each map and the squad clears it.
- **Its kit and cost.** Starting numbers: guns worth 60,000–80,000 with mostly epic gear, about 185,000 a member; the cost, 2 `portable-satcom` and 2 `radar-system-designs` (about 141,000). At those a good party profits every time, against the Hangar's rule that it doesn't print money: settle that first.
- **Clearing a room may be worth more on the ordinary PMC squads**, where every raid would gain from it.
