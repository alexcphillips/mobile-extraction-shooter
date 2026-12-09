import {
  NavGrid,
  readNavBake,
  worldFingerprint,
  type CollisionWorld,
  type NavBake,
  type WorldDef,
} from '@mes/shared';

/**
 * A map's nav bake (PT-17), fetched while the rest of the raid loads: the build makes
 * `nav/<map>.bin` (gzipped) for every map, and in dev the server bakes one on request
 * (nav-bake.mjs). Null when there's none or it can't be read; the grid is then built live.
 */
export function fetchNavBake(mapId: string): Promise<NavBake | null> {
  return (async () => {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}nav/${encodeURIComponent(mapId)}.bin`);
      if (!res.ok || !res.body) return null;
      const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
      const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      return readNavBake(bytes);
    } catch {
      return null;
    }
  })();
}

/**
 * The nav grid for this world: from the bake if it was made for this very world (its
 * fingerprint matches), else built live, as an edited map in dev is.
 */
export function navFromBake(
  world: CollisionWorld,
  def: WorldDef,
  bake: NavBake | null,
): { nav: NavGrid; baked: boolean } {
  const fits = !!bake && bake.fingerprint === worldFingerprint(def);
  if (bake && !fits) console.info('nav bake is out of date for this map: building it live');
  return { nav: new NavGrid(world, fits ? bake : null), baked: fits };
}
