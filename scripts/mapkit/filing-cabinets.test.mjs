// The user's rule: no more than two filing cabinets in a room. Rooms aren't stored in a map,
// so cabinets share a room when they stand on one floor and nothing solid (a wall, a closed
// door) crosses the line between them at 2.3 m up, above furniture and below ceilings.
import { describe, expect, it } from 'vitest';
import { loadLib, loadMaps, loadPrefabs } from './catalog.mjs';

const MAX = 2;

/** Each filing cabinet, by the drawers it holds: its id and where it stands. */
function cabinets(out) {
  const byId = new Map();
  for (const m of out.markers) {
    if (m.type !== 'lootContainer' || m.container !== 'filing-drawer') continue;
    const id = m.id.split('/#')[0];
    const c = byId.get(id) ?? { id, x: 0, y: Infinity, z: 0, n: 0 };
    c.x += m.x;
    c.z += m.z;
    c.y = Math.min(c.y, m.y);
    c.n++;
    byId.set(id, c);
  }
  return [...byId.values()].map((c) => ({ id: c.id, x: c.x / c.n, y: c.y, z: c.z / c.n }));
}

/** Rooms holding more than MAX cabinets, as lists of cabinet ids. */
export function crowdedRooms(out) {
  const cs = cabinets(out);
  const solids = [
    ...out.boxes,
    ...out.doors.map((d) => ({
      x: d.x,
      y: d.y + d.height / 2,
      z: d.z,
      hx: d.width / 2,
      hy: d.height / 2,
      hz: 0.1,
      yaw: d.yaw,
    })),
  ];
  const inside = (b, x, y, z) => {
    if (Math.abs(y - b.y) > b.hy) return false;
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    return (
      Math.abs((x - b.x) * c - (z - b.z) * s) <= b.hx &&
      Math.abs((x - b.x) * s + (z - b.z) * c) <= b.hz
    );
  };
  const together = (a, b) => {
    if (Math.abs(a.y - b.y) > 1.5) return false;
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d > 16) return false;
    // the drawer markers sit a little over the floor; 2.3 m over the lower cabinet's floor
    const h = Math.min(a.y, b.y) - 0.39 + 2.3;
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    const near = solids.filter(
      (w) =>
        Math.abs(w.y - h) <= w.hy &&
        Math.hypot(w.x - mx, w.z - mz) < d / 2 + Math.max(w.hx, w.hz) + 0.5,
    );
    for (let t = 0.05; t < 0.95; t += 0.1 / Math.max(d, 0.1)) {
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (near.some((w) => inside(w, x, h, z))) return false;
    }
    return true;
  };
  const up = cs.map((_, i) => i);
  const root = (i) => (up[i] === i ? i : (up[i] = root(up[i])));
  for (let i = 0; i < cs.length; i++)
    for (let j = i + 1; j < cs.length; j++) if (together(cs[i], cs[j])) up[root(i)] = root(j);
  const rooms = new Map();
  cs.forEach((c, i) => rooms.set(root(i), [...(rooms.get(root(i)) ?? []), c.id]));
  return [...rooms.values()].filter((r) => r.length > MAX);
}

describe('filing cabinets', () => {
  const cabinet = (x) => ({ type: 'prefab', prefab: 'filing-cabinet', pos: [x, 0, 0] });
  const wall = { type: 'box', pos: [1.2, 0, 0], size: [0.1, 3, 6], color: '#808080' };

  it('finds three in one room, and none across a wall', async () => {
    const lib = await loadLib();
    const prefabs = await loadPrefabs();
    const three = [cabinet(0), cabinet(0.6), cabinet(2.4)];
    expect(crowdedRooms(lib.compileNodes(three, prefabs)).map((r) => r.length)).toEqual([3]);
    expect(crowdedRooms(lib.compileNodes([...three, wall], prefabs))).toEqual([]);
  });

  for (const [id, map] of loadMaps())
    it(`${id} has no more than ${MAX} in a room`, async () => {
      const lib = await loadLib();
      const prefabs = await loadPrefabs();
      expect(crowdedRooms(lib.compileNodes(map.nodes, prefabs, map.colors))).toEqual([]);
    });
});
