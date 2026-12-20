# Environment: woods, ground and rocks

The natural ground between places: woods, undergrowth, rocks, the ground's own colors and the clutter on it. It's where moving between places becomes part of the game (stalking, ambushes, risky crossings), and it should feel cared for: a wood you learn by its landmarks, not a field of identical trees. It supports a map's places; it doesn't replace them (a port map has wooded hills, it isn't a forest map).

## Rules

- **Woods are authored, never generated** *(the user's call)*. Each stand is drawn on the map's plan with a job (screen a spawn, cover a route, break a long view) and a density (dense, medium, sparse). Every tree, bush that hides you, rock and log is placed on purpose, singly or as a designed clump.
- **Ground clutter is the one thing filled by rule** *(the user's call)*: grass tufts, ferns, twigs, needles and the like, generated inside patches drawn by hand. It never gives cover, never collides and has no effect on play, and its fill comes out the same on every build (its own seed, so it never reshuffles the rest of the map).
- **Each wood mixes its density.** Dense stands, sparse ones, irregular clearings and gradual edges into open ground, so each crossing has a covered way and an exposed one. No stretch is uniform, and no wood is so dense that you can't tell an enemy from a bush.
- **Foliage hides; trunks, rocks and logs are cover.** Leaves and bushes are foliage (the AI can't see through them; sound and blasts pass), and what looks solid collides (no fake cover).
- **Woods have landmarks you can name**: places a player learns and calls out (a birch grove, a split rock, a fallen tree across a gully, a burned stand, a lone dead tree on a ridge, old field walls). A landmark is a feature of the ground, not a building: a small structure in the woods counts as a minor place and follows the rules for places.
- **No repeated look.** Enough kinds of tree, clump and rock, turned and mixed with single trees and undergrowth, that no two stretches read alike.
- **The house style, with care**: chunky faceted shapes, angular foliage, muted natural colors, nothing photographic and nothing cartoon-bright. The new kit replaces the old tree, bush and rock prefabs; it's reviewed by the user like any new prop.

## Decisions

- **New kinds of tree, each with a job in play**: pine (thin crown up high, easy to see past), spruce (dense, blocks sight), birch (pale and recognizable), oak (wide and round), dead snags and saplings; undergrowth (juniper, ferns, a bramble thicket that stops sight, low shrubs); boulders and outcrop pieces that fit together, scree; fallen trunks, upturned root plates, stumps.
- **A faceted shape for prefabs** (`hull`: a solid from a handful of points, flat-shaded) so rocks, canopies and bushes can look the part. It's drawn only; what must stop you or a shot is a plain shape inside it, so the sim's collision is unchanged.
- **Designed clumps** (`clump-*`, written by `scripts/env-kit.mjs`) are small set groups of the kit's pieces, each with a job in play (blocks sight, a rock to hold, a grove you name, a wood's edge). A wood is built from clumps plus single pieces between them, every copy turned and sized where it stands, so no stretch repeats. A clump is **not instanced itself**: its pieces join their own instanced meshes, so many clumps still cost one draw per kind of piece. It fits in about 6 m round its origin and stands at its origin's ground height, its pieces sunk a little; on rolling ground the generator warns when a piece stands more than 0.4 m off the ground under it, and the clump moves.
- **Placed copies can be scaled** (`scale` on a prefab placement) so a few authored pieces read as many: a wood mixes sizes and turns of the same tree rather than needing a model per size.
- **The ground under a wood is painted, and blends** (`terrain.ground.blend`): forest ground types (needles, leaf litter, moss, forest earth, trail, scree) fade into meadow and grass without stepped edges. Where a type goes follows the ground: scree at the foot of rock faces, moss along a gully's floor, trail along footpaths the plan draws (worn earth, no road built). Under the woods it's painted by hand, as irregular patches in the plan (`groundPatches`), never boxes; the generator rejects a patch naming a paint it doesn't have.
- **Foliage moves a little in the wind**, on the graphics card, never per-frame work on the CPU.
- **Cliffs and banks get rock faces** from the faceted pieces, in place of the terrain grid's stepped rock.

## Where it lives

- Tools: `scripts/env-kit.mjs` writes the kit's prefabs.
- Docs: [maps/harbor.md](maps/harbor.md) (where the next port map's woods go), [props.md](../props.md) (prefab style), [lighting.md](lighting.md) (ground paint and relief), the roadmap's environment sessions.
- Code: the hull node in `packages/shared/src/content/schema.ts` and `compile.ts` (drawn by `packages/client/src/render/geometry.ts`); ground paint in the terrain build (`packages/shared/src/content/compile.ts`, `packages/client/src/render/geometry.ts`); foliage sight in `packages/shared/src/sim/ai.ts`; instanced props in `packages/client/src/render/prop-cull.ts`.
