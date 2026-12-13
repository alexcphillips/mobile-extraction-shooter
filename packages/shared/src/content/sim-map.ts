import { compileMap, type CompiledMap, type PrefabLookup } from './compile';
import type { MapFile } from './schema';
import { CollisionWorld } from '../world/collision-world';
import { NavGrid } from '../nav/nav-grid';
import { bakeNav, worldFingerprint } from '../nav/bake';

// What the raid server loads of a map (docs/coop.md C14), made ahead of time where content
// is built: only the parts the sim reads, and its nav bake, so the server only parses.

/** The map keys the sim reads: what the raid server will load, without shapes or looks. */
export const SIM_KEYS = [
  'id',
  'world',
  'markers',
  'zones',
  'movers',
  'doors',
  'glass',
  'patrols',
  'pmcs',
  'rotatingExtractions',
  'scavStartShare',
  'scavPerSlot',
  'lootGroups',
  'hearingScale',
  'enemyClearance',
  // The fog: how far anyone sees, for what each player is sent (net/view.ts).
  'environment',
];

/** A compiled map cut down to its sim parts, and its nav bake. */
export function prepMap(
  map: MapFile,
  prefabs: PrefabLookup,
): { sim: Partial<CompiledMap>; nav: Uint8Array } {
  const compiled = compileMap(map, prefabs);
  const sim = Object.fromEntries(
    SIM_KEYS.filter((k) => k in compiled).map((k) => [k, compiled[k as keyof CompiledMap]]),
  ) as Partial<CompiledMap>;
  const nav = new NavGrid(new CollisionWorld(compiled.world));
  return { sim, nav: bakeNav(nav, worldFingerprint(compiled.world)) };
}
