# AI

Enemies that move and fight through the same simulation as players, on any map, at a cost a phone can carry. This doc is started: long-range pathfinding, the nav bake and the Captain are written so far.

## Rules

### Long paths (the coarse graph)

- **What a path costs mustn't grow with the map.** A long path is planned on a coarse graph of regions first, and searched in detail only inside the regions on that route (the corridor). Short paths are searched exactly as they always were.
- **"Long" is judged by the coarse route, not the straight line.** A spot a few meters away but a floor down can be a long walk round; it gets the corridor too. The thresholds are `REGIONS` in `packages/shared/src/nav/regions.ts`.
- **This is about cost, not behavior.** The AI walks and sprints as before, and paths still handle floors, stairs, AI ladders, doors, wading, and the spots a path avoids (fire, a flank's line, a boss's ground).
- **A region's nodes always reach each other, and each region on a route links to the next,** so a corridor always holds a way. Door links are always between regions, never inside one, so a locked door only closes coarse edges. If a corridor search fails anyway, the old full search runs.
- **Avoidance prices the coarse route too.** Otherwise the corridor would run straight through ground the detailed search would have gone round, and it could no longer leave the corridor to do so.
- **Static, like the nav grid:** built from it at load, never part of the sim state or of content, and a search allocates nothing.

### Scav slots and groups

- **Scavs come in slots, and a slot is one scav or a group** *(the user's call: groups, not singles, at a map's main places)*. A slot is a `oneOf` sector of enemy spawns or one spawn alone. A spawn's `group` makes its slot a squad that arrives together and walks the patrol behind its leader; each member walks the same patrol, so the rest carry on if the leader dies. A slot fills again only once all of its group is dead, and a fill counts once against the map's `scavPerSlot`, however many came.
- **Scavs never arrive near a player** *(the user's call)*. A slot fills only at a spot well away from every living player and out of their sight (`SCAV_WAVES.minDistance`), whether at the raid's start, for the first time in a wave, or again after its scavs were killed. Clearing a place has to buy time there: scavs arriving a street away, then drawn in by the fight, made winning fights bring on more of them.
- **Places hold groups; the ground between them holds singles.** A map's main places get groups. Roamers walk out and back along its roads and the land inside its edge, so a player crossing between places can still meet someone late in a raid.

### PMCs over a raid

- **Every AI PMC is in from the raid's start; none spawn in later** *(the user's call)*. In an extraction shooter the raid you enter is the raid you get: squads arriving mid-raid only hid raids going dead and routes that never brought anyone together. A raid that goes quiet is fixed at its cause (how many start, where their routes take them, how they meet), not by sending more in. Scav waves stay: scavs are the map's own, coming and going, not other PMCs.
- **PMC squads spread out early and meet at the major places gradually, later in the raid** *(the user's call: dead late raids came from squads told to avoid each other for most of the raid, and fights should come one at a time, spread out, not every squad at once)*. For the first minutes a stop near a rival squad hardly draws it (`ROUTES.apartFor`). Each squad keeps to its own area, working its minor places, until its own push time, picked per squad so they go one after another (`ROUTES.majorFrom`); then its route pushes to the major places (a map's stops marked `major`, `ROUTES.major*`), crossing the map for them, and a major place another squad is heading for draws it less (`ROUTES.claimedRate`), so squads spread over them.
- **Who holds where, and for how long, varies by raid** *(the user's call)*. A squad's area is a free one picked at random, the nearer to its spawn the likelier (`PMC_SQUADS.areaSpread`), not always the nearest; and each squad keeps to it for its own share of the raid, so they don't all leave at one moment and fill the map at once. Always the nearest made the same places held every raid, and some never. After that they go where they like, and PMC meets PMC.
- **A PMC takes only a few things in a raid** *(the user's call: they ended raids with full bags)*. It still searches containers and the bodies it kills, but takes at most one item from each, and a handful in the whole raid (`ROUTES.lootTake`, rolled per PMC); any rarity, mythics included. A container it searched is still the poorer for it, so someone having been there still shows.
- **What they're made from is copied into the state**, as for scav waves, so a saved raid and the raid server need no content to bring one in.

### PMC kits

- **A PMC rolls one of a few styles, not gear mixed at random** *(the user's call: AI PMCs should look like the players they stand in for)*. The `pmc` enemy names a weighted list of loadouts, one per style, and each PMC picks its own. A style is a kit a player would build: armor, helmet, gun, rounds, rig and pack of a level that fit together. The cheap styles are weaker by design, as a cheap player is; none is weakened to cut its loot.
- **Round levels vary inside a style**: each style has a spread of round levels for every caliber, not only its best.
- **Night vision is rare, and only on a helmet that takes it**: it rides as a fitted part of a helmet with a night vision mount, so it's worn, not carried. The content check refuses a fitted part its helmet can't take.
- **No marksman kit for a PMC** while PMCs fight the same with every gun: a bolt-action rifle on an AI that pushes like an assault PMC would play wrong. A long gun goes only to a role that fights its own way with it (Lookouts); a PMC marksman style waits on the user's call (roadmap AI-34).

### Fights between AI

- **Scavs and PMCs fight each other slower than they fight you** *(the user's call)*. Against another AI, an enemy's settled aim is worse by `AI.vsAiError`, so their fights last long enough to be heard and a PMC squad doesn't empty a place in a few shots. A scav's is worse than a PMC's (`AI.scavVsAiError`), so PMCs win most of their fights with scavs and live on through the raid, rather than being ground down by groups of them. Against a player, aim is unchanged.
- **Gunfire carries far past where it's loud** *(the user's call: AI fights heard from a distance, but not the whole map's at once)*. Past a shot's own falloff, a muffled report carries on further (`DISTANT_SHOT` in `packages/client/src/audio/spatial.ts`), so a fight well past sight is heard and has a direction. Close in, a shot sounds as it always did. Walls muffle only the near report. Like all sound, this is client only. The AI's own hearing is separate (the map's `hearingScale`).

### Where it aims on a body
- **The middle of the chest when unsure, the upper chest when sure** *(the user's call: face shots ended most fights)*. An enemy aims lower the less sure its shot is (its wander, and its hold's with the gun not up, times the range), keeping the top of that error under the chin, measured from the head zone where it is now (a runner's head drops and leans) and never aiming below the chest's middle (`AI.aimChinGap`, `aimLowest`; `aimHeightOn` in `packages/shared/src/sim/ai.ts`). Aiming at the upper chest with error that reached the face made a wander up kill outright while a wander down only wounded, so the face ended most deaths and armor just bought more rolls at it. Head and face shots should end a minority of fights, not most. The floor was the belt while a face hit killed through any helmet; now a helmet covers the face, and aim that low slipped under most vests, so armor's level counted for less than it should.
- **The shooter misses, not the dice, and range costs time** *(the user's go-ahead)*. A mover is harder to track the faster they cross its view (`AI.trackFull`), so strafing protects most up close and one running straight at it is no harder to hit; far off, what's left is the guess at how far to lead them (`AI.leadError`), which keeps strafing better than standing still. Being hit in the open should take several times longer far off than close, and a scav about twice as long as a PMC.
- **Far off, it stops to shoot** *(the user's go-ahead)*. Past `AI.standRange` it plants its feet just before a burst and moves between bursts, so it can be read and shot back at. Closer it shoots on the move. Not Jug, nor one on its way to cover.
- **A moving target is missed sideways, not over and under** *(same call)*. The error from tracking a mover (`AI.targetMoveError`, `AI.leadError`) moves the aim left and right only; its own settling error still moves it both ways.
- **Hip-fire is for close quarters only** *(same call)*. Past `AI.aimDownRange` an enemy shoulders its gun. Its rounds go where its gun points, as a player's do, so a gun at the hip or in broken arms adds to its aim error (`AI.hipError`, `AI.armError`) rather than to a cone round it.
- **Measure before retuning.** `packages/client/src/shots-to-kill.measure.test.ts` prints hits to kill, where hits land and how many deaths were a head or face shot, standing still or strafing (`MOVE=1`). Check both: a still target alone hid the strafing case. It also prints the seconds and rounds a kill took, and gives each trial its own aim path: an enemy's aim follows one path from its id, so trials that share it are one sample, not forty.
- **Over low cover it aims at the lowest part of the chest that shows** *(Claude's call)*, and at the head only when that's all there is. An enemy aims lower with range, so without this a chest-high wall hid the spot it aimed at, and it went for the head of someone whose chest was in plain view.

### How it aims (the hand)

- **Its aim sits at a spot inside its error and corrects to another, like a hand** *(the user's go-ahead on the plan: the aim swung round the target on a fixed rhythm, so hits came in a pulse)*. On a fresh sight it lands off at once (a flick), then corrects every fraction of a second, and the corrections shrink as the error settles.
- **Hit, its aim stays where it was and it holds its fire for a moment** *(the user's go-ahead: a hit counted as a fresh sight, so it swung an aim that was missing onto the player's face in the tick it fired)*. The flinch widens its error, which only its next correction uses, and landing the first hit earns time (`AI.flinchDelay`). Hits soon after don't hold it again (`AI.flinchGap`), or automatic fire would keep it from ever shooting back. A hit from someone it wasn't watching is still a fresh sight.
- **The outcomes are held where the user set them.** The spots are spread exactly as the old swing's were (mostly out toward the edge of the error, never past it), so shots to kill, where they land and the share of head and face deaths measure the same, still and strafing. Changing the spread changes those: re-measure.
- **A change of pace is trailed until it's read:** a target that sets off, stops or turns back is behind or ahead of the aim for a moment, and one that keeps its pace is caught up with. This is on top of `AI.targetMoveError`, not in place of it.
- **Recoil never climbs** *(Claude's call, from the measurement)*: pulling out less of the climb in a long burst walked it into the head and broke the user's call on head hits, so only the sideways recoil loosens the longer it fires without a break.
- **Aiming takes nothing from the raid's dice:** its draws come from the enemy's own phase and the tick, so they are the same in every engine and after a checkpoint.
- The times are `AIM` in `packages/shared/src/sim/ai.ts`. `AIM=off` in the shots-to-kill measurement and the raid runner runs the old swing for a before and after.
- **Hits knock its aim only so far off** *(the user's go-ahead)*: no further than `AI.flinchMost` past a fresh sight's error. Without a limit, steady hits kept it from shooting back at all.
- **A shell's pellets or a blast's zones are one hit** *(Claude's call)*: its aim is knocked once, as a player's aim punch is capped.

### Who it fights when several shoot

- **It stays on whoever it can see** *(Claude's call: it turned to every shot, so two people firing swung it back and forth and it kept its steady aim on each)*. Only someone who hits or nearly misses it can turn it: one plainly nearer who hits it (`AI.playerCloser`), or a player while it's fighting an AI. Hit by someone it can't see, it still gets off the line of the shot (below).
- **Out of its sight, they're still the one it's fighting** until it has neither seen nor been shot at by them for a few seconds (`AI.turnAfter`), or a group shooting at it in cover turned it with every shot. It does turn to someone it can see once they've been gone more than a moment.
- **Turning to someone new is a fresh sight:** it takes its whole reaction time, its aim wide again.

### Aiming at a head over cover
- **A head alone is a hard mark** *(the user's call: head and face were hit too often)*. When all an enemy can see of its target is the head (over cover, round a corner), it still aims there, but with `AI.headOnlyError` more error, added at once rather than settling in. A head over cover gets a few bursts' grace to drop or move, instead of being taken by the first round. A hit that lands is as deadly as before: against a head, only a working helmet counts. Checked in `packages/shared/src/sim/tactics.test.ts` (only your head over a wall).

### Walking and sprinting

- **A sprint means something** *(the user's call)*. Scavs walk whenever they're calm and walk to gunfire (`walksAbout`). They sprint only to hunt someone, get to cover, flank, run from a grenade or catch up with their group. There are no random sprints. PMCs sprint to gunfire, in fights, to catch up with their leader, to get out when the raid's time is short (`ROUTES.leaveBy`), and across open ground on their route (Traveling a route).
- **Nobody sprints blind into a room** *(the user's call)*. A doorway ahead, or a blind corner near where a hunter thinks its target is, drops it to a walk, and a hunter comes through aimed. So you hear running, then walking, then the door. Running from a grenade or to cover is exempt, and so is Jug. The thresholds are `AI.blind*` in `packages/shared/src/sim/ai.ts`.
- **An AI sprints slower than you and works up to it** *(the user's call: they looked too fast)*. It has no stamina or load to slow it, so at your speed it had the edge. Jug runs as fast as you.

### Traveling a route

- **A PMC's pace and eyes come from the ground it's on, not one walk down the path** *(the user's call: short runs across open ground; a constant walk looking straight ahead was the first thing that gave them away as bots)*. A squad's leader stops at the edge of open ground and looks over it, runs the crossing, and stops again by the first thing across to look about. Under a roof, close to walls and cover, near the stop it's heading for and near anything it heard lately, it walks. It stops before a doorway, and to listen now and then, sooner near a major place. A run is short and ends in a halt, so a sprint still means something: you hear running, then nothing, then walking. The thresholds are `TRAVEL` in `packages/shared/src/sim/ai.ts`.
- **Walking, it looks where someone could be:** toward what it last heard, behind it now and then (it slows to), else down the longest view to either side.
- **Open ground is read from the nav grid, never from rays each tick.** Each node holds how far it is from anything solid, and none under a roof (`NavGrid.clearance`), static like the links and shipped in the nav bake.
- **A squad heading out travels the same way,** without the stops to listen; with the raid's time nearly gone it runs straight out.

### Moving as a squad

- **A squad on a route keeps loose, not in formation** *(Claude's call, from the user's go-ahead on the plan: a fixed triangle on the leader's heels read as one thing on rails)*. Each follower rolls its own place behind the leader, the sides by turns, and rolls it again after every stop and fight; it drifts off it before closing up, and never takes a place in a doorway. Scav groups and a boss's guards keep the formation (`SQUAD.formation`): they're a patrol, not players.
- **Each watches its own side as it walks,** and behind now and then; the last of three or more watches the rear.
- **Open ground is crossed by turns.** While the leader runs a crossing, a follower not yet out on it stands and watches it over; across, the leader waits a while for the rest to run up before going on. A crossing too long to cover is simply run after. The thresholds are `SQUAD.loose*` and `SQUAD.bound*` in `packages/shared/src/sim/ai.ts`.

### Working a place

- **A loot stop is worked, not walked into** *(the user's go-ahead on the plan: a squad walked to a point, everyone searched at once with nobody watching, and it walked out the way it came)*. The first time the leader sees the stop from short of it, it stops and watches it before going in.
- **One keeps watch while the rest search.** The last of a squad faces the way they came in for as long as the leader searches; in a pair that leaves one searching. Alone, a PMC looks up between containers. A noise still breaks a search off.
- **Sometimes it holds before moving on:** a spot by the grid's cover near the stop that sees the way it came in, weapon up, for well under a minute *(Claude's call while the user's answer on campers is open)*. Likelier at a major place, and likeliest where it saw signs of someone. Never certain, so a place a squad has searched may or may not still have it there.
- **It leaves by another way where there's one:** for a while after a stop its path keeps off the doorway it came in by.
- **Signs of someone are read:** a body that isn't its own kill, or a container someone else searched, seen at the stop. It watches longer from outside and treats the place as somewhere it heard something. A door the squad shut and finds open again is one too (Doors).
- The thresholds are `PLACE` in `packages/shared/src/sim/ai.ts`.

### Cover and firing spots

- **Cover is where something solid is, not where a dice roll lands** *(the user's go-ahead on the plan: enemies stood wherever a random spot fell)*. The nav grid marks, for every node beside something solid, the ways it's hidden from (`NavGrid.cover`), static and shipped in the nav bake like its clearance. Looking for cover, a flank or a place to fire from, an enemy takes the nearest marked node on the right side of something first, and tries spots at random only where there's none.
- **The mark only says where to look.** Every spot is still checked against where the threat really is (hidden for cover, in sight for a flank or a firing spot), so a stale or coarse mark costs a check, never a wrong spot. Glass hides nothing.
- **A spot to hold is cover it can watch from** *(the user's go-ahead on the plan: a hold found low cover but missed a wall's corner, and searched every wall's middle to find either)*. The grid also marks the ways a node's cover is low enough to see over standing (`NavGrid.over`); the open end of cover (a wall's corner, a door's frame) shows from the cover marks alone. A search for somewhere to hold (a PMC's angle, a squad holding a place it worked, anyone waiting on footsteps) looks only at those, and takes one it sees from over its cover or round its corner leaning. Waiting on footsteps, that puts it beside the doorway, off its line, where it waited in the open before.
- **A map can overrule the grid by hand** with `aiSpot` markers, placed with the editor's marker tool: `forbid` (no enemy takes cover or holds there: cover that isn't, a perch nobody can answer), `cover` and `hold` (tried first). Moving a spot is a forbid on the old one and a mark on the new. A marked spot is still checked against the threat like any other, so a mark can't put an enemy in view. The marks aren't in the nav bake (they're read from the map when the grid is made), so changing one doesn't stale the bake.
- **Doorways and views of a place aren't marked** *(a call made building it)*: the opening to hold is read from the path to the noise, and the halt short of a place from its first sight of it, both exact where a static mark would be a guess.
- **Measure with the raid runner:** `COVER_TRY=0` runs the random spots alone for a before and after. Real cover makes fights between AI last longer, which is wanted; watch what it does to how long PMCs live.

### Contact (PMCs)

- **Time in the open is a judgment of the threat, not a timer** *(the user's go-ahead on the plan: a PMC walked at you, sidestepped in the open for a set while, hid, and peeked from the spot it had left)*. An enemy with `skill.contact` goes for cover at once from a target with a gun turned on it, firing on the way, and stands still to shoot one that hasn't turned to it (its back, busy healing, unarmed). Enemies without the skill keep the timer: scavs standing and sidestepping in the open is who they are.
- **Up close it still fights:** inside `TACTICS.closeFight` it never turns its back to go for cover. With no cover about it fights where it is and looks again shortly.
- **Out of its gun's range of a threat, it closes from cover to cover:** the cover it takes is looked for toward the target. Losing sight on a push, it works toward where the target went a corner at a time, stopping short to watch each stretch (the ambushers' bounds), and only walks in aimed for the last of it.
- **Cover it's seen in is left, and not gone back to for a while,** like cover it was hit at; otherwise it went straight back to it, over and over in plain view.
- **A peek is short and from beside its cover:** it steps out the nearest way that sees where it last saw the target, fires for a moment, and goes back. Hit on a peek, it keeps away from that cover for a while and takes other cover if there's any.
- **Holding an angle is done from behind something:** on a hold roll it moves to cover nearby it can see over, stands aimed at where it last saw the target (not where the target went after, which is round the corner), and reacts as quickly as an ambusher in place when that shows.
- The thresholds are `CONTACT` in `packages/shared/src/sim/ai.ts`. `CONTACT=off` in the raid runner runs the old fight for a before and after.

### Scavs lose their nerve

- **A scav breaks contact when badly hurt, or when it's the last of a group it fought beside** *(the user's go-ahead on the plan: scavs never treated a wound or backed off, where Tarkov's break, hide and come back)*. It goes to cover further from its target, bandages there if it carries one (a bandage only, never a medkit: scavs don't mend), hides a while, then goes back to its ground wary instead of back into the fight. Its mates' gunfire can still bring it back.
- **Never two of a group at once,** and not again for a while after, so a group doesn't melt away and a hurt scav doesn't run from every fight. Cornered (nowhere to go, or its target in sight up close), it fights.
- **With a gun turned on it, a scav mostly goes for cover sooner** than its usual while in the open, and sometimes stands its ground anyway. That is all scavs take from Contact: no standing to shoot a back, no bounds, no angle held, no read of the fight. The indiscipline is the point; it keeps them unlike PMCs.
- The shares and times are `NERVE` in `packages/shared/src/sim/ai.ts`. `NERVE=off` in the raid runner runs scavs as before for a before and after.

### Seeing into the dark

- **Someone in a dark room is seen later, and from across it not at all** *(the user's go-ahead: bots saw as well in the dark as in the light)*. It's where the target stands that counts, not the enemy: from inside the dark, a lit hall is in plain sight. Only the rooms a map names (`environment.darkRooms`, lighting.md) are dark to it, and the numbers are `AI.darkRate` and `AI.darkRange`.
- **Firing undoes it** until the burst is over, as the flashes do for a player, **and so does your flashlight** while it's on (flashlights.md), **and night vision** on the enemy's helmet.
- **It's only sight.** Steps, doors and shots are heard in the dark as anywhere, and what it has already seen it remembers.

### Reading a fight (PMCs)

- **What a PMC does when its target goes out of sight is a read of the fight, not a roll** *(the user's go-ahead on the plan: hold, push and rush were dice, so every squad decided alike and for no reason a player could see)*. It weighs who is left on each side nearby, how hurt its own side is, whether it saw the target badly hurt or with its hands full, and who saw whom first. Winning, it presses, and runs in only on an opening (a target hurt, reloading or treating itself), one of a squad at a time. Even, it holds the angle, or works round by bounds if it can't see where the target was. A small unaccountable part stays, so the same fight isn't always read the same.
- **A squad makes one read between them:** the first member to need it makes it and the rest take it for a while, so two don't push while one retreats.
- **Worn, it breaks off:** badly hurt or with nothing left to fire, it goes to cover further from the threat and stays there until it has treated itself, and its mates hold meanwhile. Up close it still fights (`TACTICS.closeFight`).
- **A losing fight is given up:** once none of the squad has seen the target for a while, they all leave it and take up their route again. A fight the squad can still see is never walked away from.
- **A fight is remembered:** for minutes after a fight, a mate's death or a body found, a PMC is wary of where the threat was. It reacts sooner, stops to listen more often, looks that way as it travels, and treats a stop near there as one with signs of someone (Working a place).
- **Cover counts in the read:** standing by cover on the target's side while the target has none is a reason to press, and the reverse a reason not to. It's read from the grid's cover marks where each stands, with no ray, so only someone right by cover counts.
- The hold and push chances in the skill block don't apply to an enemy with `skill.contact`.
- The weights and times are `READ` in `packages/shared/src/sim/ai.ts`. `READ=off` in the raid runner runs the old rolls for a before and after.

### Temperaments (PMC squads)

- **Squads differ, so they don't all decide alike** *(the user's go-ahead on the plan: every PMC had the one skill block)*. Each squad is one of a few temperaments, set when the squad is made and held by all its members: careful (slow to commit, looks longer, wants the cover on its side), aggressive (presses more, stays in a losing fight longer, stops little) and patient (rarely presses, and sits on a place it has worked).
- **A temperament only leans decisions that already exist:** the bars of the fight read and the weight of cover in it, how often it halts to listen and how long it watches a place before going in, and how likely and how long it holds a place afterward. It adds no behavior of its own and no label: a player tells them apart by what a squad does.
- **It's the squad's, not the member's,** so a squad still makes one read and moves at one pace. It's saved with the squad; a squad without one (a raid carried on from before) leans nothing.
- **It takes no dice roll of its own** (it's read from the roll that times the squad's push to the major places), so adding it moved no other roll in a raid.
- The shares and leanings are `TEMPER` in `packages/shared/src/sim/routes.ts`. `TEMPER=off` in the raid runner runs every squad even.

### Fighting someone upstairs

- **Scavs push up the stairs at you** *(the user's call)*. A scav kept fighting from below for a while goes up after you, firing as it goes, so holding the top of a stair isn't safe for good. One goes at a time while the others keep shooting. It goes by where it last saw you. PMCs and bosses don't do this. The thresholds are `TACTICS.climb*` in `packages/shared/src/sim/ai.ts`.

### Hearing them come

- **Enemies get no headset hearing** *(the user's OK)*: the cough's range does that job.
- **The AI's footsteps are heard coming, and running is loud** *(the user's call)*. Running has its own sound (`footstep-run`). A wall muffles a step less than other sounds (`STEP_WALL` in `packages/client/src/audio/spatial.ts`), and both sounds carry enough mid-range for a phone's speaker, which can't play a low thud. Your own steps stay quiet so they don't cover someone else's.

### Drawn to a noise

- **A noise brings those near it, never the whole map** *(the user's call: two grenades brought squads from every side of the map)*. A blast is heard far off, but only enemies within `AI.blastReach` go to check it, less through walls; the rest turn to look and stay, or carry on to what they were already checking.
- **At most a couple of scavs or scav groups go to one noise, the nearest** (`AI.responders`). A group counts as one. PMC squads and a boss with his men decide for themselves and aren't counted.
- **Each big map scales the AI's hearing down** (`hearingScale` in the map's file), so a shot at one place isn't heard at the next. Players hear as far as ever.

### Holding for footsteps

- **Steps heard close and out of sight are waited for, not walked up to** *(the user's go-ahead on the plan: nobody heard steps behind a door and held the doorway, the most human thing a defender does)*. The enemy finds the opening its way to the steps passes out of its sight through (the door or corner they'd appear at), backs to cover nearby that sees it, or stays where it stands, and waits aimed. Steps in plain view, or far off, are handled as before.
- **It must be fair to walk into:** the wait is bounded, after which it creeps in aimed; whoever appears gets its whole reaction time, with none of an ambusher's head start; and one of a group holds while the rest look as before.
- **It says it has heard someone** (`voice.heard`, once for a group every so often), whether it then holds or goes to look: the tell that you've been heard. Scavs and PMCs both have the line.
- **A light player is heard only from close:** footstep range scales with load, so the hold mostly meets loaded or running players.
- The distances and times are `HOLD` in `packages/shared/src/sim/ai.ts`.

### Leaning and crouching

- **A peek leans out where a lean sees** *(the tester's point that enemies showed no body language; the user's go-ahead on the plan)*. From cover an enemy first tries leaning from where it stands, then from a step out, and only then steps into the open. Leaning shows its head and little else, so the player's head-only rule for a target over or round cover applies to it as it does to a player.
- **It sees, aims and fires from where the lean puts its eye,** the same eye a leaning player has. Sight, the aim's bearing and the blocked-shot check all use it, so an upright enemy is unchanged.
- **An angle can be held at a wall's corner** (PMCs, see Contact): leaning, with its middle behind the wall. The spot is a step wide, so it settles exactly onto it. Over low cover the angle is held standing, as before.
- **Holding a spot, it crouches while what it watches stays in sight from down there:** waiting for footsteps, and a PMC holding over a place it worked. It never crouches into losing its view.
- **No prone and no jumping** *(the plan's call: only if play shows a need)*.
- `LEAN` in `packages/shared/src/sim/ai.ts` switches it for a before-and-after.

### Doors

- **A PMC shuts the door of a place it works** *(the user's go-ahead on the plan: every enemy opened doors on its way and left them, so a door said nothing)*. Once the whole squad is inside, the one on watch shuts the door they came in by, from inside; a PMC alone shuts it before it searches. Only PMCs do it, and never a door a switch works.
- **A door it shut and finds open is a sign of someone:** heard opening close by, it's checked like footsteps; seen open at its next stop nearby, it counts with a body or a searched container (Working a place). A door its own squad opened again is no sign.
- **Any door found open says nothing,** only one the squad shut itself: scavs open doors all day, and a PMC can't know how a door started.
- **Expecting someone behind a closed door, a PMC opens it from beside the frame,** out of the line through the doorway, and looks in before it goes through. It expects someone while it hunts, searches or checks a noise, at a stop with signs of someone, and near where it's wary of. Calm, it opens a door from the middle on its way, as every other enemy does.
- **It goes for the side only where there's room to stand there;** in a corridor as wide as its door it opens it as before.
- The distances and times are `DOORS` in `packages/shared/src/sim/ai.ts`; shutting is `closeDoor` in `packages/shared/src/sim/doors.ts`.

### Shot at from nowhere

- **Hit or nearly hit by someone it can't see, an enemy gets off the line of the shot** *(the user's go-ahead on the plan: it used to turn and run at where the shot came from, across whatever open ground lay between)*. It goes to cover that hides it from that way and stays down a while before it looks out.
- **With no cover in reach it goes low where it stands,** and fights from down there once it sees who is shooting. There is no prone.
- **It has only a rough fix on the shooter:** where it thinks the shot came from is off by a share of the distance, so the first shot from range gives away a direction, not a position.
- **Squad mates nearby take cover with it,** and the squad looks for the shooter from there. Nobody walks into the open toward the shot.
- **A shooter in plain view up close is no surprise:** it turns and fights as in any contact.
- **Types with a response of their own keep it:** the ones that charge or enrage, the bold, the ambushers and the harmless are left out.
- The distances and times are `NOWHERE` in `packages/shared/src/sim/ai.ts`.

### Talk you can act on

- **A squad member tells its mates what is true of it now, so a listening player learns what the squad does next** *(the user's go-ahead on the plan: enemies only shouted on spotting someone and on throwing)*. The lines: an empty gun going back in, a mate killed, going after its target, breaking off or giving the fight up, and the target lost with nobody still on it.
- **A line is never said for effect:** each is raised from the decision or event itself, so hearing "reloading" means that gun is empty and "pushing" means someone is coming.
- **It's said to someone:** only with a living mate in earshot, so a lone enemy is silent. A squad says one thing at a time and doesn't repeat a line straight away.
- **Other enemies don't hear it,** and it takes no dice roll, so talk changes nothing a raid decides: it's for the player's ears only.
- **The voices are synthesized stand-ins** (content/sounds, a line told from another by its rhythm and pitch, with no words): whether a player can tell them apart is unproven, and real lines are an open question (roadmap). A type says only the lines its `voice` block names.
- The distances and times are `TALK` in `packages/shared/src/sim/ai.ts`.

### Scavs take from the dead

- **A calm scav goes through a body it can see nearby** *(the user's go-ahead on the plan: only PMCs searched bodies, and nobody took a gun)*, any body, once nobody near it is still alert or searching. It walks over, kneels for as long as a search takes, and takes a thing or two, the most valuable for their size.
- **It takes a gun worth more than its own,** leaving its own on the body: a long gun for its long gun (or with none), else a sidearm for its sidearm. A scav that picked up a long gun keeps its pistol as a sidearm (The other gun). What it took is on its body when it dies.
- **A body is gone through once by any scav** (`SimState.picked`), and each takes little, so bodies aren't stripped before a player gets there *(the same reason PMCs take only a few things)*. PMCs searching their own kills are apart from this.
- **Only a scav on its own business does it:** not a follower in a group, not a lookout, not while it's aware of anything.
- The distances and counts are `SCAVENGE` in `packages/shared/src/sim/ai.ts`; the skill is `scavenges`.

### The other gun

- **Close to its target with its long gun empty, an enemy draws its sidearm, not a fresh magazine** *(the user's go-ahead on the plan: enemies waited out the reload wherever they stood)*. It only does so with the target in sight and near, and not when the reload under way is nearly done.
- **The long gun comes back out once the target is out of sight for a moment, or gone, or the sidearm is empty,** and reloads then as any held gun does. The sidearm isn't reloaded in a fight (an empty one sends it back to the long gun), and it adds no spare rounds to the body's loot.
- **A sidearm is rolled by the loadout** (`sidearms`, with none as an option), beside a long gun only: a kit whose gun is itself a pistol gets none. The PMC styles carry one more often than not; scavs carry none. It drops with the body like the rest of the kit, so it's loot a kit's worth is judged with.
- **No melee charge** *(the plan's call: only if play asks for one)*.
- The distances and times are `OTHER_GUN` in `packages/shared/src/sim/ai.ts`.

### Lookouts

- **A lookout is a role that fights its own way, which is what lets it carry a long gun** *(the user's go-ahead on the plan: no enemy held a roof or a window; see PMC kits for the rule it lifts)*. `skill.lookout`, on the `scav-lookout` type: posted by an enemy spawn at its perch, it fights a target a long way off from where it stands with slow aimed shots.
- **A lookout in a squad has no post:** it follows its leader while calm and, in a fight, moves between `overwatch` spots near where it stands, not round a perch ([the Marshal's men](bosses/marshal.md)).
- **A long shot is never the first you know of it:** its first shot at a new target lands wide on purpose. That miss is the tell, in place of a glint.
- **It moves after a few shots,** to another of the map's `overwatch` spots (an `aiSpot` kind only lookouts use) near where it's posted, or ducks down for a while where there's none. Where a perch is worth holding is the map's call, so the grid marks none.
- **It never comes after you:** a target out of sight is watched for a while and then left, and noise turns its head without drawing it off its perch (give the type `anchored`). A target that gets close is fought as its type fights, so reaching a lookout is the answer to one.
- **Placing one is map work** (docs/map-work.md): a perch must be answerable (a way up, cover on the approach), by the PvP-first rule.
- The distances and times are `LOOKOUT` in `packages/shared/src/sim/ai.ts`.

### Bosses

- **Each boss with behavior of his own has his own doc** under [bosses/](bosses/): [the Captain](bosses/captain.md), [the Marshal's men](bosses/marshal.md).

### Bulletproof glass

- It sees and is seen through it like any glass, but holds its fire and walks round to a clear shot: rounds spent on a pane that never breaks look broken.

## Decisions

- **The nav grid and its coarse graph are baked at build time and shipped with the game** *(Claude's call, when the user left it to Claude)*: the columns, links, wading and the regions, which cost seconds on Port, are made by the build (`packages/client/nav-bake.mjs`) into a gzipped file per map, fetched while the map compiles. Only doors' and ladders' links and the components are built at load. A bigger download was traded for the load time. A bake carries a fingerprint of the collision world it was made for (`worldFingerprint` in `packages/shared/src/nav/bake.ts`); a bake that doesn't match, or none, means a live build, so a stale bake only costs time. Not committed: the build makes them from the code it ships with, and in dev the server bakes on request, again whenever the map, prefabs or shared code change. The editor always builds live.

- **Regions are the connected patches of fixed square tiles,** each floor separately, not rooms or doorways: simple and deterministic, works on any map without markup, and floors split themselves.
- **A bake stores nothing the world already says, and rounds nothing:** a node's height that is the terrain's under it is left out and read back from the terrain at load, and one that is a whole number of centimeters is stored as that. A baked grid is the live-built grid bit for bit, so a raid never depends on which it got. Heights were most of a bake's download on a map of open ground.
- **Shipped in the nav bake, built live only without one** (see the bake above); never part of content.
- **One detailed search along the whole corridor, not legs planned as the AI walks** *(user's call)*: `findPath` keeps its contract, so `ai.ts` didn't change.
- **The corridor is the route's own regions, with no ring round them:** a ring added work and found no shorter paths.
- **The detailed search is steered along the route** (to the next region's portal, then the route on) **and weighted slightly greedy in a corridor:** expansions stay close to the path's own length. The price is paths a few percent longer than the true shortest, which is accepted.
- **A long path's smoothing gallops** (skips doubling, then halving back) instead of trying one node further at a time; on long paths the old smoothing cost more than the search.

## Where it lives

- Code: `packages/shared/src/nav/regions.ts` (the graph and its route), `packages/shared/src/nav/path.ts` (`findPath`, the corridor search and smoothing), `packages/shared/src/nav/nav-grid.ts` (builds it, forwards door locks).
- Tests: `packages/shared/src/nav/regions.test.ts`; `packages/shared/src/sim/routes.test.ts` (routes and travel).
- Tools: `packages/client/src/raid-runner.measure.test.ts`, off by default (`RAID_RUN=1`): a peaceful bot loots its way round a map while the raid plays out headless, and it reports how busy that felt (first contact, contact episodes, the longest stretch without one, gunfire heard now and with the distant report, fights between AI and how long they last), patrol stops off the nav grid, how squad leaders on their routes split their time (running, standing, walking), and the sim's step time. `TRAVEL=off` runs it without the route travel, `COVER_TRY=0` without the grid's cover, and `PLACE=off` without the work at a stop, for a before and after. `VS_AI=0` runs the old aim between AI for a before and after. Use it before and after changing a map's enemies.
- Tools: `packages/client/src/raid-monitor.measure.test.ts`, off by default (`RAID_MONITOR=1`): plays whole raids headless and flags enemies acting oddly (stuck, falling, flapping between activities, never firing). Run it after any change to the AI or to paths; a flag is somewhere to look, not a failure. Its header lists the flags, how to trace one enemy, and how to try a changed `AI` number.
- Tools: `packages/client/src/path-bench.test.ts`, off by default. With `PATH_BENCH=1` it times random searches on Calder and runs headless peaceful raids there (search cost, ticks, fights, deaths, distance walked). `PATH_BENCH=off` runs the old search for a before and after on the same code.

## Open questions

- In headless raids on a map since removed, scavs died less often to PMCs after the coarse graph, and the boss was killed less often. The spread between raids is wide, so it may be chance. Checked: with the old search, PMC leaders walked into the boss's ground (`ROUTES.bossPathRadius`) early in a raid far more often than with the coarse graph, which keeps them round it, so fewer meet the boss. Too few raids with a boss to call it settled; the bench logs it as `bossGround`.
