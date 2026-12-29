# Raid events

One thing on the map that's different this raid and worth fighting over. It gives a raid a reason beyond the nearest loot, and a moment where everyone decides whether to go, wait for whoever does, or stay away. Planned, not built; the sessions are in [roadmap.md](../roadmap.md) → Raid events.

## Rules

### Which event is on
- **One event a raid, picked at random from the map's own pool, the same for the whole lobby** *(user's call)*. The server rolls it with the raid.
- **Everyone is told which it is from the raid's start**, on the map tab: **an icon at its place** *(user's call)* and its name. No marker in the world and no countdown on the HUD: past the map tab, you follow it by sight and sound.
- **While a map's pool holds one event, some raids have none**, or that event stops being one and its finds are in every raid.

### Playing one
- **Free to start** *(user's call)*. The price is time, noise and having to hold the place.
- **Anyone can start it, stop it or take what it opens.** What's been done stays done, so coming second is a plan too.
- **It's heard about as far as gunfire, never across the whole map**, and the sound says how it's going: running, stopped, finished.
- **It pays in one or two very good finds, never a pile, or opens a room already worth the trip.** Either way what's taken counts toward the map's loot targets ([top-finds.md](looting/top-finds.md)).
- **Never at a spawn or an extraction, and the place has more than one way in.**

### AI squads
- **They play the event as players would** *(user's call)*: start it, guard it, take the best of what it opens and leave the map with it. So a player can beat them to it, hit them while it runs, take it over, or catch them on the way out. The find is on the body of whoever carried it.
- **Only squads already in the raid go, on foot from where they are.** None is spawned for an event. They fill the spawns players don't use, so real players replace them as lobbies fill.
- **Usually one squad, sometimes a second, sometimes none**, so waiting there for them never becomes the sure way to play.
- **They go because they planned to** (the event is a stop on their route) **or because they heard it**, likelier the longer it runs.
- **They know the place, not where you are.** They stop short, watch, and come in from more than one side.

### The bank job (Calder)
The first event built *(user's call)*. The bank has two vaults *(user's call)*: the safe deposit room, which its key opens in any raid, and a second one at the other end of the vault level that only the looters' drill opens, only in a bank job raid.
- **The drill and the looters' kit are there only when the event is on** *(user's call)*. In any other raid the second vault is a shut door with nothing at it.
- **The drill runs by itself once started**, so you hold the lobby and both ways down instead of standing with a button held. Anyone can switch it off, to listen or to stop someone else's job, and it carries on from there.
- **The second vault is small and holds one or two top finds, only in a bank job raid.** The lobby outside it is worth the trip in every raid, so it isn't dead ground without the event. The deposit room's loot and its key (`bank-deposit-key`) are untouched by the event, so the key is worth carrying in every raid.
- **The bank still isn't Calder's richest place averaged over raids** ([maps/calder.md](maps/calder.md)), though it may be while its event is on.
- **One way into the second vault**: whoever is inside can be trapped, so someone has to watch the lobby.
- **Next to no spot in the drill's lobby watches both ways in and the drill together**, with the drill standing there or not.

## Decisions

- **Events belong to maps, not to a Hangar module** *(user's call)*. Paying before the raid meant paying for something you might never reach, and needed rules for refunds and for several players paying.
- **A vault of its own, not a second way into the deposit room** *(user's call)*: sharing the room made the key worth less, and let a key holder empty it before the drill was through.
- **An event's drill or lever is an exception to enemies never pulling a switch** ([raids.md](raids.md) → Extraction), which holds everywhere else.
- **An event's find is an exception to how little a PMC takes** ([ai.md](ai.md)): the squad came for it.

## Where it lives

- Code: not built. It starts from `packages/shared/src/sim/switches.ts` (a switch, its timer, a panel that vanishes), `packages/shared/src/sim/spawn-roll.ts` (what's rolled at the start) and `packages/shared/src/sim/routes.ts` (squads' stops).
- Content: `scripts/calder-bank-plan.mjs` and `scripts/calder-bank.mjs` (the bank and its plan; the plan shows where the drill stands, the builder leaves it out until EV-1, and `vault-door-round` fills the second vault's doorway).

## Open questions

The rest of each pool is proposed, not agreed. Four kinds, so a map's event is mostly placing, not new mechanics:

| Kind | Blackwater | Calder |
|---|---|---|
| Cut it open | a sealed container in the depot yard, a different one each time | an army truck in the motor pool |
| Call it in: it lands after a delay | a crate on the coast guard helipad, from the watch room | an aid crate in the plaza |
| Power it up: start it in one place, it opens in another | the Substation opens a cage in the transit shed | the depot's generator brings down a lift in the office lobby |
| Take it from them: an AI crew is there already | smugglers at the wagon in the rail tunnel (against the tunnel's rule of modest loot) | looters in the supermarket's aid depot |
