// A planned shop's closed-off floor is solid on the built map (scripts/calder-shop-plans.mjs,
// built by scripts/calder-shops.mjs). The builder once made only the floor outside the rooms'
// outline solid, so a closed-off corner inside it stood open to the street under the roof,
// and no overlap, void or leak check saw it.
import { describe, expect, it } from 'vitest';
import { BANK } from '../calder-bank-plan.mjs';
import { HOTEL } from '../calder-hotel-plan.mjs';
import { HUNTING } from '../calder-hunting-plan.mjs';
import { SHOPS } from '../calder-shop-plans.mjs';
import { loadLib, loadMaps, loadPrefabs } from './catalog.mjs';

/** The floor heights the shop builder uses: the street floor, and a flat's. */
const FLOOR = [0.15, 3.75];

/** Spots in a plan's closed-off rooms, a meter in from their edges, that no solid fills. */
export function openSealed(out, plan) {
  const inside = (b, x, y, z) => {
    if (Math.abs(y - b.y) > b.hy) return false;
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    return Math.abs((x - b.x) * c - (z - b.z) * s) <= b.hx && Math.abs((x - b.x) * s + (z - b.z) * c) <= b.hz;
  };
  const open = [];
  (plan.floors ?? [plan]).forEach((floor, level) => {
    for (const r of floor.rooms.filter((q) => q.kind === 'sealed')) {
      const [x0, z0, x1, z1] = r.rect;
      for (let x = x0 + 1; x <= x1 - 1; x += 1)
        for (let z = z0 + 1; z <= z1 - 1; z += 1)
          if (!out.boxes.some((b) => inside(b, x, FLOOR[level] + 1, z))) open.push([x, z, level]);
    }
  });
  return open;
}

describe('shop plans', () => {
  const plan = { rooms: [{ kind: 'sealed', rect: [0, 0, 4, 4] }] };
  const fill = { type: 'box', pos: [2, 0, 2], size: [4, 3, 4], color: '#808080' };

  it('finds a closed-off room left open, and none in a solid one', async () => {
    const lib = await loadLib();
    const prefabs = await loadPrefabs();
    expect(openSealed(lib.compileNodes([], prefabs), plan).length).toBe(9);
    expect(openSealed(lib.compileNodes([fill], prefabs), plan)).toEqual([]);
  });

  const calder = [...loadMaps()].find(([id]) => id === 'calder')?.[1];
  // a draft is a sheet still with the user: the map isn't built from it yet
  for (const [id, shop] of Object.entries(SHOPS).filter(([, q]) => !q.draft))
    it(`Calder's ${id}: what its plan closes off is solid`, async () => {
      const lib = await loadLib();
      const prefabs = await loadPrefabs();
      expect(openSealed(lib.compileNodes(calder.nodes, prefabs, calder.colors), shop)).toEqual([]);
    });

  it("Calder's hotel: what its plan closes off on the ground is solid", async () => {
    const lib = await loadLib();
    const prefabs = await loadPrefabs();
    const ground = { rooms: HOTEL.floors[0].rooms.filter((r) => r.name) };
    expect(openSealed(lib.compileNodes(calder.nodes, prefabs, calder.colors), ground)).toEqual([]);
  });

  // the hunting store's upstairs stands higher than a shop flat's, inside the same solids
  it("Calder's hunting store: what its plan closes off on either floor is solid", async () => {
    const lib = await loadLib();
    const prefabs = await loadPrefabs();
    const named = { floors: HUNTING.floors.map((f) => ({ rooms: f.rooms.filter((r) => r.name) })) };
    expect(openSealed(lib.compileNodes(calder.nodes, prefabs, calder.colors), named)).toEqual([]);
  });

  // the bank's plan is in the shops' shape; below the street its closed-off floor is never dug
  it("Calder's bank: what its plan closes off on the street floor is solid", async () => {
    const lib = await loadLib();
    const prefabs = await loadPrefabs();
    const street = { rooms: BANK.floors[0].rooms.filter((r) => r.name) };
    expect(openSealed(lib.compileNodes(calder.nodes, prefabs, calder.colors), street)).toEqual([]);
  });
});
