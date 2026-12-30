# Character body

Our own body, skeleton and animations, drawn the same in the raid, the lobby and `/bodies`, except for the lobby's surface detail (below). What a body does must tell another player what that character is doing, as in Tarkov: a reload, a med, a check reads from across a room. Claude authors the body, poses and clips from scripts and numbers; the user reviews them in the viewers *(user's call)*. (Started: gun and med actions and the hold so far.)

## Rules

### Gun actions
- A reload, loading round by round and the magazine check each have a gun action per hold (`content/actions`), timed to that gun's own time for it: the action is keyed over its share of the time, so one action fits every gun.
- Only what another player sees gets an action: what `net/view.ts` sends. Searching and levers get none *(user's call)*.
- The right hand stays on the grip and the left goes to its places by IK, so neither drifts off the gun. Every action, on every gun it plays for, bare and in a rig, keeps both hands on their places and the magazine in the hand that holds it.
- The fitted magazine is drawn apart from the gun (its own bone in the body's mesh): out in the hand or stowed out of sight. It is the gun's own magazine or the part fitted over it, never an item ([reloading.md](reloading.md)).
- An action starts and ends on the hold (the left hand on the support point, the magazine in), so it blends in and out of the hold.
- The arms' hit zones follow the drawn arms through an action: the sim reads each gun's elbows and wrists from a table made from the drawn actions (`node scripts/anim-check.mjs --zones`), and a test holds them to the drawn arms at every look.
- During an action the elbows follow each place's own direction rather than being pushed out of the torso and gear, which flips the elbow from frame to frame.

### Med actions
- A med and a repair kit each play a med action while used (`content/med-actions`), one per kind of use, keyed over its share of the use's own time; an item can name its own action rather than its kind's.
- The right hand holds the gun low at the side, muzzle down, the same for every gun, so the arms are the same whatever's held; the left hand goes from place to place on the body by IK with the item's own model in it.
- An action starts and ends with the left hand at the side and nothing in it. Only on the way into a pouch or onto the armor's front does the arm meet the gear; everywhere else it stays out of the torso and every layer.
- The arms' hit zones follow the med action as they follow a gun action, whatever the character holds.

### Hold
- The gun hold is code (sights at the eye, butt in the shoulder, hands on the gun by IK) shaped by hold keys per hold, rifle and pistol (`content/holds`), keyed by the look's pitch for the low ready and the aim, blended by aim: the gun's move and turn off the code hold, in the gun's own frame (a move along the bore keeps the sights on the eye line), each elbow's direction and how far the upper body bends over the gun.
- The neck turns back as far as the body bends, so the eyes stay on the look.
- Every gun, at every look, aim and torso layer, keeps both arms within a few centimeters of the torso and gear, closer within the everyday looks, and the gun ahead of the grip out of the torso (`hold-check.test.ts`).
- The sim's head follows the drawn head: a table of where each hold carries the head at each look and aim (`HEAD_LOOK`, from `node scripts/anim-check.mjs --zones`), held to it by a test. A knife, empty hands, a med, a sprint or a draw leave the head where it stands, as the drawn body does.
- A knife is held in a closed fist, drawn in place of the body's open right hand, and the same fist is drawn in first person (`packages/client/src/render/knife-hold.ts`). The handle lies slantwise across the palm, so the point goes forward with the wrist nearly straight; a slash leads with the edge. In first person the knife is keyed by the arm (wrist, elbow, the hand's roll and bend), and the knife follows from the fist, so a wrist can't be keyed broken; a test holds the hand in line with its forearm held, through a swing and at a run (`run-pose.test.ts`).
- After any change to the hold keys: regenerate the zones, then re-measure shots to kill.

### Carried gear
- What a character carries and isn't holding is drawn on the body, so another player can see it *(user's call)*: a primary slung across the back, muzzle up over the left shoulder (a second one crossed over it), the sidearm in a drop-leg holster on the right thigh, the knife in a sheath on the left hip.
- A back gun lies just off whatever is worn on the back (the pack, armor or rig, measured from their drawn models), never floating off it or into it (`carried-gear.test.ts`).
- Every body in a raid carries them, so each is drawn from its largest shapes up to a triangle cap (`CARRIED_TRIANGLES`): the silhouette, not the small parts. The body stays one draw.
- Hit zones don't grow for carried gear: a shot through a slung gun or a holster counts as the zone behind it, or a miss.

### Look
- The look target is `docs/reference/character-target.png`, built for what reads at 15 m on a phone: the outline, light against dark and big gear shapes, not fine painted detail. Shade changes are value only, never a patchwork of hues, and no textures.
- Characters are lit harder than the world (lighting.md, `CHARACTER_LIGHT`), and each look's vertex colors carry baked shading (`render/body-shade.ts`, once per look): darker toward the feet, and darker where another surface stands close in front (under a rig's edge, between pouches). It's worked out in the rest pose, so it costs nothing per frame; what's held isn't shaded this way, being in the gun's own frame.
- Each flat face steps a little lighter or darker by its plane (`facetPiece`), so both triangles of a quad match and the low poly reads as cut planes. Hard gear (helmets, visors, headsets, what's held) is lighter on faces turned up, as worn edges. Value only, every channel alike.
- **Bulk goes where the hit zones have room** (CS-3): thighs, calves, knee pads and boots are drawn out toward their leg zones' radius, never past it, so a heavier outline never shows a hit that misses. The arms and the torso are already at their zones (and every armor is fitted to the torso), so they stay as they are *(user's call)*: the chunky look comes from gear, which can't show a hit that misses.
- A character is no darker overall than the world's light would draw it: the character light's contrast is spread round a pivot, set so a body sheet's figures keep their brightness (customization.md: no look darker than the darkest default).

### The lobby
- The lobby has its own light (a warm key from high on the camera's front left, a cool fill) and a pool of light on your plinth. Only your figure turns, and its light turns with it, as a photo studio's does *(user's call)*, so its front is never put in shade: it has a light of its own (`characterMaterial(own)`). Party figures can't be turned and keep the lobby's light, fixed; a press nearer one of them than yours turns nothing. It never changes the shading of the shared character material, which the raid uses.
- **The lobby draws the body's surface detail; raids never do** *(user's call, CS-7)*. Seams, snaps, buckles, eyelets and folds sit in the body's `detail` list, written by `gen-body.mjs` beside `model`; `bodyGeometry` adds them only when asked (`OwnBody`'s `detail`, the body sheet's `--detail`). Detail never changes the outline: each piece sits on a measured surface, a few millimeters proud at most, inside the jacket's room that worn gear keeps clear, so gear still covers it and the fit check, hit zones and raid, which read `model` alone, stay true.
- **The character light lights, it never blacks out:** a figure turned with its front away from the sun and the camera's key (dragging the lobby's, or a raider with the sun behind) still reads its planes in shade. The key takes only a little from faces turned away from it (`keyFloor`), and the contrast curve stays gentle enough that shade keeps about half the lit value. Check it turned (`body-sheet.mjs --light lobby --turn 60`), not only from the sheet's front-left. Keep every `pow` base in the shader above zero (`material.test.ts`): `pow(0, y)` is undefined in GLSL.
- The lobby shows you holding a gun whenever you carry one (the one in hand, else the first of primary 1, primary 2 and the sidearm), so a hand left on the knife after a raid doesn't hide a gun just equipped (`lobby-look.test.ts`).

## Decisions

- **Actions key places, not bones** *(user's call)*: the gun's move off its hold, the left hand's place (support, magazine well, magazine, pouch, chest) and where the magazine is. Hands kept on the gun by code can't slide off it when a gun is longer or held further out, which bone keys would.
- **Forearm zones are slim** *(user's call)*: a forearm across the chest shields less of it. Not much slimmer than drawn, so a shot that visibly hits an arm hits it.
- **Arm zones follow the drawn arms** *(user's call)*: a shot lands where the arm is seen, so the zones move with an action rather than staying on the hold.
- **The arm table samples the look, not adds it** *(user's call)*: adding the hold's own change with the look sends a bullpup's left hand the wrong way, since its magazine rises as the handguard drops. It samples a few look angles and blends between them, which keeps nearly all of an action close; a fast hand move between two samples may stray further, the price of a table small enough for the phone and the raid server.
- **The gun stays in the right hand during a med, held low** *(user's call)*: no sling or holster to build and fit to every gun and rig, and the right arm is the same for every gun, so the med arm table needs no row per gun.
- **One med action per kind of use, not per wound** *(user's call)*: the body doesn't tell an enemy which limb is hurt, and the sim needn't choose the limb when the use starts.
- **Items lie in the hand by their size**: item models stand any way up, so the hand takes each by its thinnest side against the palm and its longest along the fingers, rather than every model carrying a grip.
- **Hold keys over the look, not clips over time** *(user's call)*: the hold's faults (arms in the gear, the gun in the plates) change with the look, so the fixes are keyed by it; time clips over the code hold couldn't follow them.
- **Bend over the gun to look steeply down** *(user's call)*: with the butt in the shoulder, the grip ends up against the chest; leaning further over, as someone looking down over a ledge does, clears it. The head moves with it, so the sim reads the head from a table of the drawn head, not a straight-line rule.
- **The low ready turns the muzzle across the body**, so the stock clears the front plates rather than the gun being held further out, which pushed the arms into the torso.
- **The low ready leaves the chest more open up close** *(user's call)*: with the right arm out to the side, more close shots reach the chest, so a rifle at the low ready dies in fewer shots; damage and armor aren't changed to make up for it.
- **The pistol aimed up keeps a few centimeters of arm in the gear**: clearing it took a forward bend that looks wrong.
- **Gun-action arms sample the look as finely as the hold keys** *(user's call)*: the keys bend between coarser samples, and a reload's arms strayed from the drawn ones; the bigger table is the price.
- **The body is detailed as a soldier, within a raised budget** *(user's call)*: worn as gear is, it's what every body in a raid draws, so detail goes where it reads at a fight's range (collar, pads, straps, bloused pants, face) and nothing changes the joints, the hit zones or the layer rooms.
- **Split by what tells most** *(user's call)*: reloads and the check first, then meds, then aim and low ready, then the knife and throw (roadmap CH-6a to CH-6d).

## Where it lives

- Code: `packages/client/src/render/hold-keys.ts` (reading and blending the hold keys), `packages/client/src/render/hold-check.ts` (arms and gun against the torso and gear, every gun, look and aim), `packages/client/src/render/gun-actions.ts` (places, sampling), `packages/client/src/render/med-actions.ts` (med places, the low carry, sampling, which item plays which), `packages/client/src/render/action-content.ts`, `packages/client/src/render/skeleton-pose.ts` (`holdGun` with an action, the magazine), `packages/client/src/render/own-body.ts` (which action plays and how far through), `packages/client/src/render/body-model.ts` (the magazine bone), `packages/shared/src/content/skeleton.ts` (`actionSchema`)
- Content: `content/holds/`, `content/actions/`, `content/med-actions/`, `content/animations/`, `content/characters/`
- Code (sim): `packages/shared/src/sim/head-offset.ts` (the head, with the hold's look), `packages/shared/src/sim/hit-zones.ts` (`gunAction`, `actionArms`, `medArms`), `packages/shared/src/sim/zone-table.ts` (generated), `packages/client/src/render/zone-table.ts` (its generator)
- Code (carried gear and lobby): `packages/client/src/render/carried-gear.ts`, `packages/client/src/render/lobby-character.ts`, `packages/client/src/ui/lobby-look.ts`; the body itself from `scripts/gen-body.mjs`
- Tests: `packages/client/src/render/carried-gear.test.ts`, `packages/client/src/ui/lobby-look.test.ts`, `packages/client/src/render/hold-check.test.ts`, `packages/client/src/render/gun-actions.test.ts`, `packages/client/src/render/med-actions.test.ts`, `packages/client/src/render/clip-check.test.ts`
- Tools: `node scripts/anim-check.mjs --actions [--each]` (hands and magazine, in numbers), `node scripts/anim-shot.mjs <action> --upper [--gun <id>] [--item <id>]` (the filmstrip; a med action takes the item in hand), `node scripts/anim-shot.mjs hold --gun <id> [--aim 0|1]` (the hold through the looks), `node scripts/anim-check.mjs --fit` (gear against the gun and arms)
