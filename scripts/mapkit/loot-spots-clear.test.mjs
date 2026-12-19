// No item a loose spot set against a piece can roll lies half inside it (the user's note on
// Calder's hunting store: a stock rolled against the hardware shelf lay on the floor halfway
// into it). The loot pass's `lean` puts its spot a hair off a piece's face, which suits a
// painting standing on its edge, but an item that lies flat is centered on the spot, so its
// own footprint (the game's, shared/sim/ground.ts) has to clear every solid there.
import { describe, expect, it } from 'vitest';
import { loadLoot } from './loot-math.mjs';

const ctx = await loadLoot();
const { lib, items, kinds, blends, tables, picks } = ctx;

/** Whether (x, y, z) is inside a box (BoxDef: center, half-extents, yaw), by more than m. */
const inside = (b, x, y, z, m) => {
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  const dx = x - b.x;
  const dz = z - b.z;
  return (
    Math.abs(dx * c - dz * s) < b.hx - m &&
    Math.abs(dx * s + dz * c) < b.hz - m &&
    Math.abs(y - b.y) < b.hy - m
  );
};

/** The spots set against a piece whose flat-lying items poke into a solid: "spot: item". */
export function buriedFlatItems(map) {
  const solids = map.world.boxes.filter((b) => !b.slope);
  const out = [];
  for (const { marker: m, where, rolls } of lib.markerRolls(map, kinds, blends, tables)) {
    if (where !== 'loose' || !m.placed) continue;
    const seen = new Set();
    for (const [t, r] of rolls) {
      if (r <= 0) continue;
      for (const [id, p] of picks.get(t)) {
        if (p <= 0 || seen.has(id)) continue;
        seen.add(id);
        const def = items.get(id);
        // a painting stands on its edge against the piece: what lean is for
        if (def.type === 'loot' && def.lean !== undefined) continue;
        const f = lib.footprintOf(items, id);
        const c = Math.cos(m.yaw ?? 0);
        const s = Math.sin(m.yaw ?? 0);
        const y = m.y + Math.min(f.height / 2, 0.05);
        let hit = false;
        for (const u of [-1, -0.5, 0, 0.5, 1])
          for (const v of [-1, -0.5, 0, 0.5, 1]) {
            const lx = u * f.hx;
            const lz = v * f.hz;
            const x = m.x + lx * c + lz * s;
            const z = m.z - lx * s + lz * c;
            if (solids.some((b) => inside(b, x, y, z, 0.03))) hit = true;
          }
        if (hit) out.push(`${m.id}: ${id}`);
      }
    }
  }
  return out;
}

describe('loose spots set against a piece', () => {
  for (const mapId of ['tutorial', 'calder'])
    it(`on ${mapId} roll only items that clear it`, () => {
      expect(buriedFlatItems(ctx.compile(mapId))).toEqual([]);
    }, 30_000);
});
