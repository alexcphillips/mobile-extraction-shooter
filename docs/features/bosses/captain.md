# The Captain

The port maps' boss (`captain`): the master of the ship in port, who works her halls with his crew (`ship-crew`) and knows when you've come aboard. He should feel like a careful, dangerous opponent on his own ground: he holds angles, comes for you corner by corner, and makes you fight the ship's corners on his terms, never a rush at you down a corridor.

## Rules

- **He works his ship's halls with two crew (`ship-crew`)** *(user's call)*, few enough for a small ship. He roams them on a patrol, the crew following; on Harbor it takes in every level, from the bridge down to the car deck.
- **They know when you're aboard, roughly** *(user's call: a rough fix, not your exact place)*. The spawn's `ground` names a zone (`cargo-ship`, the hull's outline); with `skill.aboard`, while a player is inside it, every so often each gets a fix on them, off by a few meters, as if the crew were calling it in. The first fix alerts them; they still need to see you to shoot. A fix always lands on ground walkable to where you are, never through the wall of the passage you're in. Ashore, nothing. The zone is their ground all over (`skill.territory` counts it whole), so they follow you anywhere on her but not off her.
- **Nothing lures them off the ship** *(the user's call)*. Their ground is the zone and only the zone, with no reach round their patrol and no roam past it. Gunfire from the quay gets a look, not a visit, and a chase stops at her rail. A test fires from the quay and checks that none of them steps off.
- **He plays it tactically: holds angles, then pushes, never rushes** *(user's call: not hyper-aggressive, no straight-line run at you; he doesn't have to hide)* (`skill.ambush`). Knowing where you are but not seeing you, he first holds an angle: he takes the way you'd come to him, picks the last turn on it far enough off (a doorway, a corridor's end), and holds a spot off to the side of it that sees the turn and is hidden from the stretch before it, aimed. Coming round, you meet him ready: quicker to fire, aim already near. A new fix that would bring you round the same turn keeps him where he is; one that changes your way moves him.
- **Held a while with you still aboard, he comes for you corner by corner.** Each bound walks him, aimed, to just short of the next turn on his way to you, where he holds the angle on the stretch past it before the next. He never sprints toward you (only to a spot away from you), and never walks straight at where you went; with no bound left to make (close, or no way round), he walks the last of it in aimed. Seeing you, he fights as anyone would, cover and peeks included.
- **He falls back as the fight goes against him.** Once his crew has lost someone since his last ambush or bound, or he's badly hurt, he stops pushing and his next ambush is further from you than he is.
- **The crew drive you onto him (`skill.drive`).** Knowing where you are, they push at a sprint, pathing round the line he's watching, so they come at you from the far side and you're pushed toward his turn, not caught between them and him in his line of fire.

## Decisions

- **The ship's hull outline is his ground, a zone (`cargo-ship`)** rather than a radius round his patrol: her decks are long and his patrol keeps to the halls, so a radius left her quay-side deck off his crew's ground.
- **He works on the shared AI**: the guard squad, cover, fights and the nav are everyone's ([ai.md](../ai.md)); only sensing, ambushes, bounds and driving are his and his crew's, as skills any enemy type could take.

## Where it lives

- Code: `setAmbush`, `startBound`, `pushOn`, `senseAboard` and `driveAvoid` in `packages/shared/src/sim/ai.ts`, tuned by `AMBUSH`; his ground set at spawn in `packages/shared/src/sim/waves.ts`.
- Content: `content/enemies/captain.json`, `content/enemies/ship-crew.json`, their loadouts `captain-kit` and `ship-crew-kit`; his spawn, patrol and zone on Harbor in `scripts/harbor-ship.mjs` (`captain`, `shipZone`), on Port in `scripts/port-ship.mjs` and `scripts/gen-port.mjs`.
- Tests: `packages/shared/src/sim/captain.test.ts`.
