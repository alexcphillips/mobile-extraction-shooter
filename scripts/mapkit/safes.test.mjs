// The user's rule on safes (docs/features/looting/safes-and-records.md → Safes): a safe stands
// on a map only with the user's yes, listed by its id in safes-approved.json; at most one in a
// room; and in a room that doesn't lock only where the yes says so (`unlocked: true`).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scanRooms } from '../map-rooms.mjs';
import { loadLib, loadMaps, loadPrefabs } from './catalog.mjs';
import { box, group } from './nodes.mjs';
import { roomWalls } from './rooms.mjs';
import { build } from './sim.mjs';

const APPROVED = JSON.parse(readFileSync(resolve(import.meta.dirname, 'safes-approved.json'), 'utf8'));
const SAFES = new Set(['office-safe', 'desk-safe']);
const safesIn = (out) => out.markers.filter((m) => m.type === 'lootContainer' && SAFES.has(m.container));

/** What breaks the rule: `safes` ({ id, x, y, z }) against the map's `rooms` and its `approved` list. */
export function safeFaults(safes, rooms, approved = {}) {
  const bad = [];
  const first = new Map();
  for (const s of safes) {
    const room = rooms
      .filter((r) => s.y > r.floor - 0.5 && s.y < r.floor + 2.4 && Math.abs(r.at[0] - s.x) <= r.size[0] / 2 + 0.2 && Math.abs(r.at[1] - s.z) <= r.size[1] / 2 + 0.2)
      .sort((a, b) => a.area - b.area)[0];
    if (!approved[s.id]) bad.push(`${s.id}: not approved by the user`);
    const locked = room?.ways.length > 0 && room.ways.every((w) => w.key);
    if (approved[s.id] && !locked && !approved[s.id].unlocked) bad.push(`${s.id}: in a room that doesn't lock`);
    if (room && first.has(room)) bad.push(`${s.id}: a second safe in the room of ${first.get(room)}`);
    else if (room) first.set(room, s.id);
  }
  for (const id of Object.keys(approved)) if (!safes.some((s) => s.id === id)) bad.push(`${id}: approved but not on the map`);
  return bad;
}

describe('safes', () => {
  it('finds one nobody approved, one in an open room and two in one room', () => {
    // a locked 6 × 6 store and an open 6 × 6 office off one hall
    const rooms = [
      { r: [0, 0, 6, 6], yb: 0, yt: 3 },
      { r: [6, 0, 12, 6], yb: 0, yt: 3 },
      { r: [0, 6, 12, 8], yb: 0, yt: 3 },
    ];
    const way = (at, door) => ({ axis: 'x', c: 6, at, w: 1, y: 0, h: 2.1, door });
    const openings = [way(3, { key: 'a-key' }), way(9, {}), { axis: 'z', c: 0, at: 7, w: 1, y: 0, h: 2.1 }];
    const nodes = [group('shop', [...roomWalls({ rooms, openings, inside: '#555555', outside: '#333333' }), box(0, 0, 12, 8, -0.2, 0, '#777777')])];
    const found = scanRooms({ nodes }, build(nodes).world).rooms;
    const safe = (id, x) => ({ id, x, y: 0.4, z: 1 });
    const yes = { why: 'a test' };
    expect(safeFaults([safe('a', 2)], found, { a: yes })).toEqual([]);
    expect(safeFaults([safe('a', 2)], found)).toEqual(['a: not approved by the user']);
    expect(safeFaults([safe('a', 2), safe('b', 4)], found, { a: yes, b: yes })).toEqual(['b: a second safe in the room of a']);
    expect(safeFaults([safe('c', 9)], found, { c: yes })).toEqual(["c: in a room that doesn't lock"]);
    expect(safeFaults([safe('c', 9)], found, { c: { ...yes, unlocked: true } })).toEqual([]);
  });

  for (const [id, map] of loadMaps())
    it(`${id}: every safe approved, one to a room`, async () => {
      const lib = await loadLib();
      const safes = safesIn(lib.compileNodes(map.nodes, await loadPrefabs(), map.colors));
      if (!safes.length && !APPROVED[id]) return; // no safes: no need to measure its rooms
      const world = new lib.CollisionWorld(lib.compileMap(map, await loadPrefabs()).world);
      expect(safeFaults(safes, scanRooms(map, world).rooms, APPROVED[id])).toEqual([]);
    }, 60000);
});
