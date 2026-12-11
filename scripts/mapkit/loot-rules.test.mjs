// The user's loot rules (2026-11-17): mythic ("red") valuables are loose loot only, never
// in a container or on a body. So no table a container kind, a placed container, a prefab's
// container or an enemy's loot rolls may hold one. Legendary and mythic paintings are loose
// only too; epic and lower may roll in containers (the user's call). The paintings are
// listed by hand, since two are modeled without a canvas; their rarity decides the rest.
// Gear (ammo, armor) isn't a valuable: the military table's top rounds are the user's call.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { importTs, readContent } from './import-ts.mjs';

const CONTENT = resolve(import.meta.dirname, '../../content');
/** Every JSON file in a content folder. */
const json = (dir) =>
  readdirSync(resolve(CONTENT, dir))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(resolve(CONTENT, dir, f), 'utf8')));

/** Every painting; a new one goes here. */
const PAINTINGS = new Set([
  'lighthouse-painting',
  'waterfall-painting',
  'golden-harvest',
  'autumn-overlook',
  'lavender-fields',
  'the-tempest',
  'portrait-of-the-regent',
  'the-unfinished-masterpiece',
  'a-world-beyond',
  'the-eternal-city',
]);

/** The tables a loot field rolls: its one table, its mix's, a container kind's. */
const tablesOf = (l) => [
  ...(l.lootTable ? [l.lootTable] : []),
  ...Object.keys(l.mix?.tables ?? {}),
  ...Object.keys(l.tables ?? {}),
];

describe('loot rules', () => {
  it('no container or body rolls a mythic valuable or a legendary or mythic painting', () => {
    const items = new Map(json('items').map((i) => [i.id, i]));
    for (const id of PAINTINGS) expect(items.has(id), `painting ${id}`).toBe(true);
    const looseOnly = (id) => {
      const i = items.get(id);
      if (!i || i.type !== 'loot') return false;
      return i.rarity === 'mythic' || (PAINTINGS.has(id) && i.rarity === 'legendary');
    };
    const rolled = new Set();
    for (const c of json('loot-containers')) tablesOf(c.loot ?? {}).forEach((t) => rolled.add(t));
    for (const e of json('enemies')) tablesOf(e.loot ?? {}).forEach((t) => rolled.add(t));
    const walk = (n) => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (!n || typeof n !== 'object') return;
      const loot = n.loot;
      if (loot?.container) tablesOf(loot).forEach((t) => rolled.add(t));
      Object.values(n).forEach((v) => typeof v === 'object' && walk(v));
    };
    [...json('maps'), ...json('prefabs')].forEach(walk);
    const tables = new Map(json('loot-tables').map((t) => [t.id, t]));
    const bad = [];
    for (const id of rolled) {
      const t = tables.get(id);
      for (const i of t?.items ?? []) if (looseOnly(i.item)) bad.push(`${id}: ${i.item}`);
    }
    expect(bad).toEqual([]);
  });

  // A locked door's key can be found: a table rolled on its map holds it, or something
  // outside maps gives it (a boss's loadout, a vendor, a quest, a kit).
  it("every locked door's key can be found", () => {
    const tables = new Map(json('loot-tables').map((t) => [t.id, t]));
    const elsewhere = ['loadouts', 'enemies', 'vendors', 'quests', 'starting-kits', 'tutorials']
      .map((d) => JSON.stringify(json(d)))
      .join('\n');
    const bad = [];
    for (const map of json('maps')) {
      const keys = new Set();
      const rolled = new Set();
      const walk = (n) => {
        if (Array.isArray(n)) return n.forEach(walk);
        if (!n || typeof n !== 'object') return;
        if (n.type === 'door' && typeof n.key === 'string') keys.add(n.key);
        if (typeof n.door?.key === 'string') keys.add(n.door.key);
        if (n.type === 'lootSpawn' || n.loot?.container)
          tablesOf(n.loot ?? n).forEach((t) => rolled.add(t));
        Object.values(n).forEach((v) => typeof v === 'object' && walk(v));
      };
      walk(map.nodes);
      const onMap = (k) => [...rolled].some((t) => tables.get(t)?.items.some((i) => i.item === k));
      for (const k of keys)
        if (!onMap(k) && !elsewhere.includes(`"${k}"`)) bad.push(`${map.id}: ${k}`);
    }
    expect(bad).toEqual([]);
  });

  // No more than 2 filing cabinets in a room (the user's call). Maps don't record rooms, so
  // cabinets share one if they're on one level, within 25 m and in sight of each other at
  // 1.6 m up (the compiled map's walls and doors, closed): a chain of those is one room.
  it('no more than 2 filing cabinets in a room', { timeout: 120_000 }, async () => {
    const lib = await importTs();
    const files = {};
    for (const f of readdirSync(resolve(CONTENT, 'prefabs')))
      if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
    const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
    const bad = [];
    for (const raw of json('maps')) {
      const file = `content/maps/${raw.id}.json`;
      const map = lib.compileMap(
        lib.loadById(lib.MAP_FORMAT, { [file]: raw }).get(raw.id),
        prefabs,
      );
      const world = new lib.CollisionWorld(map.world);
      // a cabinet is its drawers' copy: the drawer's path less its last part
      const byCopy = new Map();
      for (const m of map.markers) {
        if (m.type !== 'lootContainer' || !/^filing-(drawer|cabinet)$/.test(m.container)) continue;
        const id =
          m.container === 'filing-drawer' ? String(m.id).split('/').slice(0, -1).join('/') : m.id;
        const c = byCopy.get(id) ?? byCopy.set(id, { id, x: m.x, y: m.y, z: m.z }).get(id);
        c.y = Math.min(c.y, m.y);
      }
      const cabs = [...byCopy.values()];
      const root = cabs.map((_, i) => i);
      const find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
      for (let i = 0; i < cabs.length; i++)
        for (let j = i + 1; j < cabs.length; j++) {
          const [a, b] = [cabs[i], cabs[j]];
          const d = Math.hypot(b.x - a.x, b.z - a.z);
          if (Math.abs(a.y - b.y) > 1.5 || d > 25) continue;
          const t =
            d < 0.01
              ? 0
              : world.raycast(a.x, a.y + 1.6, a.z, (b.x - a.x) / d, 0, (b.z - a.z) / d, d);
          if (d < 0.01 || t >= d - 0.4) root[find(i)] = find(j);
        }
      const rooms = new Map();
      cabs.forEach((c, i) => rooms.set(find(i), [...(rooms.get(find(i)) ?? []), c.id]));
      for (const ids of rooms.values())
        if (ids.length > 2) bad.push(`${raw.id}: ${ids.join(', ')}`);
    }
    expect(bad).toEqual([]);
  });
  // A prefab can be searched everywhere or nowhere (the user's rule): either it holds its own
  // container, or every copy placed on every map is made one, or none is.
  it('a prefab is lootable everywhere or nowhere', () => {
    const prefabs = new Map(json('prefabs').map((p) => [p.id, p]));
    const holds = (nodes) =>
      (nodes ?? []).some(
        (n) =>
          n.loot?.container ||
          holds(n.nodes) ||
          (n.type === 'prefab' && holds(prefabs.get(n.prefab)?.nodes)),
      );
    const copies = new Map();
    const walk = (where, nodes) => {
      for (const n of nodes ?? []) {
        if (n.type === 'prefab' && !n.oneOf && !holds(prefabs.get(n.prefab)?.nodes)) {
          const c = copies.get(n.prefab) ?? copies.set(n.prefab, { yes: [], no: [] }).get(n.prefab);
          c[n.loot?.container ? 'yes' : 'no'].push(`${where}: ${n.id ?? n.pos}`);
        }
        if (n.nodes) walk(where, n.nodes);
      }
    };
    for (const m of json('maps')) walk(m.id, m.nodes);
    for (const p of prefabs.values()) walk(`prefab ${p.id}`, p.nodes);
    const bad = [...copies]
      .filter(([, { yes, no }]) => yes.length && no.length)
      .map(
        ([id, { yes, no }]) =>
          `${id}: ${yes.length} lootable (${yes[0]}), ${no.length} not (${no[0]})`,
      );
    expect(bad).toEqual([]);
  });

  // A safe is always a loot container (the user's rule): no safe placed as a prop. The safe
  // prefabs hold no container themselves, so their searched look can swap in, so each
  // placement must make it one.
  it('every safe is a loot container', () => {
    const SAFES = new Set(['office-safe', 'vault-safe']);
    const bad = [];
    const walk = (where, nodes) => {
      for (const n of nodes ?? []) {
        if (n.type === 'prefab' && SAFES.has(n.prefab) && !n.loot)
          bad.push(`${where}: ${n.id ?? n.prefab}`);
        if (n.nodes) walk(where, n.nodes);
      }
    };
    for (const m of json('maps')) walk(m.id, m.nodes);
    for (const p of json('prefabs')) walk(`prefab ${p.id}`, p.nodes);
    expect(bad).toEqual([]);
  });

  // "Prefabs shouldn't cover their spawns" (the user, 2026-12-10). Port has older ones.
  it("no loose spot on Calder is inside a shelf's goods or anything else drawn", () => {
    const prefabs = new Map(json('prefabs').map((p) => [p.id, p]));
    const turned = ([x, y, z], deg) => {
      const a = (deg * Math.PI) / 180;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      return [x * c + z * s, y, z * c - x * s];
    };
    const spots = [];
    const shapes = [];
    const walk = (list, at, yaw, where) => {
      for (const n of list) {
        // a tilted shape isn't followed
        if (n.invisible || n.pitch || n.roll) continue;
        const p = turned(n.pos ?? [0, 0, 0], yaw).map((v, k) => v + at[k]);
        const y = yaw + (n.yaw ?? 0);
        const id = n.id ?? where;
        if (n.nodes) walk(n.nodes, p, y, id);
        else if (n.type === 'prefab' && !n.oneOf)
          walk(prefabs.get(n.prefab).nodes, p, y, n.id ?? n.prefab);
        else if (n.type === 'lootSpawn') spots.push({ p, id: `${where} ${n.id ?? ''}` });
        else if (n.type === 'box') shapes.push({ p, y, size: n.size, id });
        else if (n.type === 'cylinder')
          shapes.push({ p, y, size: [n.radius * 1.6, n.height, n.radius * 1.6], id });
      }
    };
    walk(readContent('maps/calder.json').nodes, [0, 0, 0], 0, 'map');
    const covered = spots
      .filter(({ p }) =>
        shapes.some((b) => {
          if (b.p[1] >= p[1] + 0.12 || b.p[1] + b.size[1] <= p[1] + 0.03) return false;
          const [x, , z] = turned([p[0] - b.p[0], 0, p[2] - b.p[2]], -b.y);
          return Math.abs(x) < b.size[0] / 2 + 0.06 && Math.abs(z) < b.size[2] / 2 + 0.06;
        }),
      )
      .map((s) => `${s.id} at ${s.p.map((v) => v.toFixed(1))}`);
    expect(spots.length).toBeGreaterThan(100);
    expect(covered).toEqual([]);
  });
});
