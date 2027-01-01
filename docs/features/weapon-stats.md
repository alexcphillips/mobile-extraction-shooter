# Weapon stats

What a gun is like to fight with, and how attachments change it. Players compare guns and parts on a phone screen, so a few stats stand for everything, each one readable as a bar. Every gun should feel different, and every part should be a trade-off you can read before you fit it.

## The stats

Shown on every gun and part, in this order:

| Stat | What it drives |
|---|---|
| Vertical recoil | How hard each shot kicks up |
| Horizontal recoil | How hard each shot kicks sideways |
| Stability | How much the view and gun jump per shot, on both axes |
| Handling | ADS speed, draw time, aimed sway, sprint-to-fire, ADS move speed and reload speed |
| Hip-fire | How little the gun wanders when not aimed |
| Accuracy | The gun's own precision: how far a shot can land from where the gun points, mostly a trait of the gun and its barrel |
| Range | How far its round keeps its damage, and where shots stop |
| Loudness | How far its shots are heard (AI hearing) |

## Rules

- **A bullet goes where the barrel points, aimed or from the hip** *(user's call)*. What misses is what a player can see and steady: recoil, sway, the lag of a turn, moving, a gun wandering at the hip, hurt arms. Never a hidden roll. What's left of spread is a real gun's precision, a few centimeters at the ranges raids are fought at, so accuracy points tell only on long shots. There's no crosshair: from the hip the drawn gun and its laser show where shots go.

- **Every shown stat is points on 0–100** *(user's call)*. A gun's are its `stats`; attachments add or subtract points, they don't multiply, and the total is clamped to 0–100. The sim turns points into values through a curve per stat, so the curve and not the content decides what a point is worth.
- **Recoil, hip-fire, accuracy, range and loudness curves change by the same share per point** *(user's call)*, and every curve covers the same spread of values. A part's points then do the same to a light gun as a heavy one, and a point is worth the same on every one of these bars.
- **Bars read as named** *(user's call)*: more vertical recoil, horizontal recoil or loudness means more kick or noise. Hip-fire, accuracy, range, stability and handling read higher-is-better. The UI colors a part's +/- by whether it helps.
- **A part's change is shown on the gun it would go on.** In a gun's part picker, each choice (and taking the part off) lists what it does to that gun as it is: the change in points after the clamp, against the part it replaces. A part's own details show its points as they are.
- **Range points move where shots stop and stretch the round's falloff by the same share.** A gun's `barrelRange` (its own barrel against the round's reference) stays hidden; a fitted barrel's range points move it from there, so a barrel's points are relative to the gun's own barrel.
- **The gun's hidden traits stay per gun** and aren't shown: recoil recovery, kick angle and snap, stable-after round, fire rate. Points scale the kick; nothing changes these *(user's call: attachments don't touch recovery)*.
- **Handling is one number that drives all of its parts together** through fixed curves. A part that's "handier" makes ADS, draw, sway, sprint-to-fire, ADS move speed and reloads all better.
- **Draw time and aimed sway are Handling's** *(user's call)*. Sway moves where shots land, and Stability never does.
- **Reload time is the gun's own at its own handling.** Only handling points from attachments move it, so a gun's content reload time is what it reloads in bare.
- **Exceptions to Handling are named on the part** and shown as their own line in its details: a magnified optic's slower ADS (`aimTime`), a large magazine's slower reload. A heavy part that's otherwise ordinary (a foregrip, a drum's weight, a suppressor's front weight) costs handling points instead. Use one only when the part really is special in one way. If most parts start needing exceptions, revisit the aggregate.
- **Movement speed isn't Handling's job, except aimed.** Walking and sprint speed come from weight and gear burden, so a heavy gun isn't penalized twice; Handling only sets how much aiming slows you.
- **ADS move speed has a floor** *(user's call)* (`HANDLING.minAimMove`), so the heaviest builds can still strafe.
- **After a sprint the gun must come up before it fires.** A held trigger fires the moment it's up, and the view model shows it in the running carry until then (movement-and-controls.md).
- **A gun's own points and recovery are set for it as it comes**, with its factory parts. A part's points are relative to the factory part it replaces, so a part with no points is as good as the factory one.
- **A gun comes with its own magazine and nothing else** *(user's call)*. The magazine is a factory part too (`model.magazine`), part of the gun and never an item: its weight and value are the gun's, the magazine slot stays empty, and an extended or drum magazine is a part that replaces it. Every other slot starts empty, and the gun's model draws its factory parts (stock, barrel, grip) until a part fills the slot. Factory parts aren't items: they have no points, are never found or sold, and can't come off. This keeps the inventory free of factory parts when a new gun is built out. Compact stocks are separate parts that trade control for handling.
- **A factory stock is in the gun's size and value.** A fitted stock's cells take the place of the factory stock's, and taking a fitted stock off puts the factory one back.
- **Stocks tame recoil with recoil and stability points.** A light stock trades some of that for handling.
- **A barrel's job is range against handling, as in Tarkov** *(user's call)*. A long one keeps a round's damage further and costs handling; a short one handles better, loses damage sooner and is a little louder; a heavy or precision one adds accuracy and costs the most handling. A barrel takes off only a little recoil, for its weight: taming recoil is the muzzle's and the stock's job. Rifle rounds start to fall off inside mid-range fights, so a barrel's range is worth having there. Barrels don't move hip-fire. Grips, stocks and foregrips don't touch accuracy; a few muzzles (chokes, a precision compensator) add a little.
- **A barrel's accuracy goes by its length** *(user's call)*: one longer than the gun's own (it costs handling) adds accuracy; a shorter one (it adds handling) takes accuracy off, and range by the same points. The list's accuracy marks give how much, never which way. A barrel that only tames recoil and adds range, at its gun's length, leaves accuracy alone.
- **A barrel can add rounds** (a shotgun's, with a longer tube under it): the same `magazine` mod as a tube extension, and taking it off hands back what no longer fits.
- **Stability is one stat for both axes** *(user's call)*. It moves the view and the gun, not where the shot goes.
- **A folded stock and a laser switched off count as not fitted**: none of their points apply.
- **Any folded stock applies the fold change** *(user's call)* (`FOLDED_STOCK`): some extra mobility and a shorter gun, at a significant cost in recoil and stability that hurts mid-range fights. It's the same on every gun, factory stock or fitted. Compact stocks are a real alternative: more mobile than folding without its full loss of control. A stock going on or off unfolds the gun.
- **Folding is an SMG's identity** *(user's call)*: only a few factory stocks fold (the `mp7`'s and `uzi`'s, and the `aks-74u`'s as the one rifle), each on its own fold (`model.factoryFold`). No lmg, sniper, shotgun, pistol or `ar15` gun folds, no gun has a folding stock mount, and no fitted stock folds yet; the content test holds this.
- **A stock that rides a buffer tube doesn't fold** *(user's call)*: neither the tube nor a stock on it turns, so an `ar15` gun has no fold, factory stock or fitted.
- **The buffer tube belongs to the stock** *(user's call)*: an `ar15` gun's tube is part of its factory stock, and every AR stock brings its own, so a stock is drawn whole on any gun that takes it. A bare tube is a stock of its own, made per gun, not per platform (`m416-buffer-tube`).
- **A stock kit is a stock with its own foregrip** (`model.foregrip`, drawn on the gun's foregrip mount so it sits under any gun's handguard). It fits only a gun with a foregrip slot, and while it's on that slot can't be used (`blockedBy`): its points stand for both parts. Putting one on takes a fitted foregrip off into what you carry; a foregrip doesn't go on over one.
- **The end pad is close to no stock** *(user's call)*: `reinforced-end-pad` fits every SMG without a buffer tube, adds no length, and is more mobile than a folded stock with nearly its loss of control. End pads and plates don't go on a tube gun *(user's call)*: they'd sit partway along the tube; its compact stocks are its light option, and on the `m416` its bare tube is lighter still.
- **What a part fits** (`fitsIn`): the gun has a slot of its kind, and the gun is on the part's lists: a gun named in `weapons`, a gun whose `platform` is in `platforms`, or a gun whose `class` is in `classes`. With no list the part is universal. A magazine fits only a magazine-fed gun of its caliber, so one magazine can name a platform that mixes calibers.
- **A platform is a family whose parts swap** (`ar15`, `ak`), named on the gun. Parts for a family list the platform, so a new gun on it takes them all. Parts sorted by role, like optics kept off bolt-action rifles, list their guns, since a platform doesn't say what a gun is for. A gun doesn't need a platform.
- **A part never lists a gun its platforms or classes already cover**, and every platform it names must bring it at least one gun (`checkItems`). A class may bring none yet, and a listed gun may not have the slot yet (a magazine's must), so parts can come before their guns get the slot in their rebuild.
- **Muzzles fit by class** *(user's call)*: rifle muzzles fit every long gun but shotguns, shotgun muzzles fit only shotguns, and pistols take only the suppressors meant for them.
- **A suppressor is a full cut in loudness, the same on every can** *(user's call)*: its other stats set it apart. A cut a few points deep wouldn't change what the AI hears. The shot sounds suppressed by that cut alone, whatever the part.
- **Parts shape a gun; they don't cure it** *(user's call)*: every slot given over to control takes off a little over half the kick, and a gun full of basic parts far less. One part takes off only a few recoil points, so a heavy-kicking gun still kicks with everything on it.
- **Control costs handling, and handling costs control** *(user's call)*: the parts that tame recoil most are the slowest to aim with, and the parts that aim fastest kick more. Only a stock kit, which fills two slots, does some of both. Stability alone never pays for recoil (it moves only the view).
- **A part's price follows its strength** *(user's call)*: its points weighed into one number, with the best on one stat worth more than their share, less part of what they cost (`scripts/mapkit/part-values.mjs`). Optics and magazines are priced by hand, since zoom and rounds aren't points; a suppressor and a flashlight get a flat strength for what they do. Its vendor level follows the price (vendors-and-quests.md). `node scripts/part-values.mjs` lists them; a test holds both.
- **Muzzle brakes are louder** *(user's call)*: a brake gets one more step of control than a compensator or flash hider like it, paid for in loudness, so brakes are the most control and the loudest.
- **Accuracy points tighten a shotgun's pellets** *(user's call)*: a pellet round's spread scales by the same share as aimed spread, from `PELLET_SPREAD_AT`, so a choke's accuracy works on the pellets, which are far wider than any gun's aimed spread.
- **AI shoots under the same stats** as players, with its own recoil control on top (`sim/ai.ts`).
- **Every stat is editable in the item editor**, in the same session that adds it.

## Decisions

- **No suppression effects** *(user's call)*: near misses don't blur or muffle the view or sound.
- **Points over multipliers**: a percentage per part can't be compared at a glance or added up on a phone card. Points add up, so the bar shows the gun as built, and the clamp keeps stacking in bounds. On a same-share curve, points stack exactly as multipliers did; the gain is readability, not less compounding.
- **Same share per point over linear curves**: guns' values are many times apart, so a fixed amount per point would barely touch a heavy gun and swamp a light one.
- **Handling is kept rather than split into its parts** *(user's call)*: one setting to tune instead of four per part across every attachment, and one bar on the card. Item details list what it works out to (seconds, %).
- **Parts meant for ADS speed or ADS move speed get handling points** *(user's call)*, not an exception of their own.
- **Recovery isn't shown or moddable** *(user's call)*: it's part of a gun's character. Parts meant to tame recoil over a burst use stability points instead.
- **Accuracy stays a stat, but a fine one** *(user's call, replacing a coarse one)*: a spread wide enough to notice at mid-range was a dice roll on a well-aimed shot. A DMR's edge is its damage, range and optics, and accuracy past that.
- **No bullet travel or drop** *(Claude's call)*: at these ranges a round arrives in a few hundredths of a second, so it would cost the server work nobody would notice. Damage falloff stands in for muzzle velocity.
- **The AR-15 platform is wide** *(user's call)*: every gun that takes an AR stock, not only true AR-15s. Its stocks fit all of them; barrels that don't fit every one list their guns. The `m250` is the exception *(user's call)*: it takes AR stocks and grips by name, off the platform.
- **A gun that takes AR grips but not AR stocks is listed on the grips by name** *(user's call)*, not put on the platform, which would bring it the stocks too (the `g3`).
- **ADS move speed and sprint-to-fire are mechanics, not only numbers**: they change how fights feel on a thumbstick, so they're tuned in play with the AI, not in content alone.

## Where it lives

- Code: `packages/shared/src/sim/weapons.ts` (`weaponStats`: a gun's stats with its parts), `packages/shared/src/content/items.ts` (schemas, `GUN_STATS`, `STAT_CURVES`, `HANDLING` and `STABILITY` curves, `statAt`, `pointsOf`), `packages/shared/src/sim/recoil.ts`, `packages/shared/src/sim/movement.ts`
- Content: `content/items/` (weapon and attachment items); `scripts/stocks.mjs` writes the stocks and stock kits (run with `--dry` first: an edited file is the source after that); `scripts/part-values.mjs` prices parts by strength
- UI: `packages/client/src/ui/stat-bars.tsx` (the bars and +/-, shared), `packages/client/src/ui/item-details/`, the part picker in `packages/client/src/ui/raid-screen.tsx` (`PartChanges`), `packages/client/src/item-editor/panel.tsx`
- Review: `node scripts/weapon-stats.mjs [gun ...] [--against <dir|git-ref>]` prints every gun with its default parts, or what changed against other content
- Tests: `packages/shared/src/sim/points.test.ts` (curves, stacking), `packages/shared/src/sim/stock-kits.test.ts`, `packages/shared/src/sim/handling.test.ts`, `packages/shared/src/sim/weapons.test.ts`, `packages/shared/src/sim/recoil.test.ts`

## Open questions

- Perfect accuracy isn't reachable: 100 points is the curve's tightest, not zero. Fine for real guns; the admin spawner guns get a sliver of spread.
