// The user's loot rules (2026-11-17): mythic ("red") valuables are loose loot only, never
// in a container or on a body, but for safes. So no table a container kind, a placed container, a prefab's
// container or an enemy's loot rolls may hold one. Legendary and mythic paintings are loose
// only too; epic and lower may roll in containers (the user's call). The paintings are
// listed by hand, since two are modeled without a canvas; their rarity decides the rest.
// Gear (ammo, armor) isn't a valuable: the military table's top rounds are the user's call.
// A table marked `looseOnly` (the mythic tables, 2026-12-18) may sit in any blend: a
// container leaves it out, so only a loose spot rolls it.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { keysTable } from '../keys-table.mjs';
import { readContent } from './import-ts.mjs';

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

/** The tables a mix or a blend ref (content/loot-blends, LB-4) rolls. */
const mixTables = (m) => {
  if (!m) return [];
  if (m.blend) {
    const b = json('loot-blends').find((x) => x.id === m.blend);
    if (!b) throw new Error(`no loot blend "${m.blend}"`);
    return Object.keys(b.mix.tables);
  }
  return Object.keys(m.tables ?? {});
};

/** The tables a loot field rolls: its one table, its mix's, a container kind's. */
const tablesOf = (l) => [
  ...(l.lootTable ? [l.lootTable] : []),
  ...mixTables(l.mix),
  ...mixTables(l),
];

/** Prefabs some of whose copies are made containers and some not. */
function mixedLootable(maps, prefabList) {
  const prefabs = new Map(prefabList.map((p) => [p.id, p]));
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
  for (const m of maps) walk(m.id, m.nodes);
  for (const p of prefabs.values()) walk(`prefab ${p.id}`, p.nodes);
  return [...copies]
    .filter(([, { yes, no }]) => yes.length && no.length)
    .map(
      ([id, { yes, no }]) =>
        `${id}: ${yes.length} lootable (${yes[0]}), ${no.length} not (${no[0]})`,
    );
}

describe('loot rules', () => {
  it('no container or body rolls a mythic valuable, a legendary or mythic painting or the shuttle robot', () => {
    const items = new Map(json('items').map((i) => [i.id, i]));
    for (const id of PAINTINGS) expect(items.has(id), `painting ${id}`).toBe(true);
    const looseOnly = (id) => {
      const i = items.get(id);
      if (!i || i.type !== 'loot') return false;
      // the shuttle robot lies loose in warehouse and cargo places only (looting.md)
      if (id === 'storage-shuttle-robot') return true;
      return i.rarity === 'mythic' || (PAINTINGS.has(id) && i.rarity === 'legendary');
    };
    const tables = new Map(json('loot-tables').map((t) => [t.id, t]));
    const rolled = new Set();
    // a container leaves a loose-only table (a mythic table) out of its blend; a body doesn't
    const contAdd = (t) => !tables.get(t)?.looseOnly && rolled.add(t);
    for (const c of json('loot-containers')) tablesOf(c.loot ?? {}).forEach(contAdd);
    for (const e of json('enemies')) tablesOf(e.loot ?? {}).forEach((t) => rolled.add(t));
    const walk = (n) => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (!n || typeof n !== 'object') return;
      const loot = n.loot;
      if (loot?.container) tablesOf(loot).forEach(contAdd);
      Object.values(n).forEach((v) => typeof v === 'object' && walk(v));
    };
    [...json('maps'), ...json('prefabs')].forEach(walk);
    const bad = [];
    for (const id of rolled) {
      // a safe may hold a red (the user's calls): now and then a small one in any safe
      // (`red-valuables`), and mythic intel in a strongroom's (`strongroom-files`)
      if (id === 'red-valuables' || id === 'strongroom-files') continue;
      const t = tables.get(id);
      for (const i of t?.items ?? []) if (looseOnly(i.item)) bad.push(`${id}: ${i.item}`);
    }
    expect(bad).toEqual([]);
  });

  // A locked door's key can be found: a table rolled on its map holds it, or something
  // outside maps gives it (a boss's loadout, a vendor, a quest, a kit).
  // No container is often empty, an empty one never feels good (the user's call): every
  // kind caps the empty share a place or blend can give it.
  // The user's call (2026-12-18): a mythic rolls from its category's blends, never from a
  // spot of its own. Port is frozen and keeps its old spots until it's deleted.
  it('every mythic table is loose-only, and no live map has a spot that rolls only mythics', () => {
    const tables = new Map(json('loot-tables').map((t) => [t.id, t]));
    const notLoose = [...tables.values()]
      .filter((t) => t.id.startsWith('mythic-') && !t.looseOnly)
      .map((t) => t.id);
    expect(notLoose).toEqual([]);
    const bad = [];
    const walk = (n, map) => {
      if (Array.isArray(n)) return n.forEach((x) => walk(x, map));
      if (!n || typeof n !== 'object') return;
      for (const loot of [n.type === 'lootSpawn' ? n : null, n.spotLoot]) {
        if (!loot) continue;
        const ts = loot.lootTable ? [loot.lootTable] : mixTables(loot.mix ?? loot);
        if (ts.length && ts.every((t) => tables.get(t)?.looseOnly))
          bad.push(`${map}: ${n.id} rolls only ${ts.join(', ')}`);
      }
      Object.values(n).forEach((v) => typeof v === 'object' && walk(v, map));
    };
    for (const m of json('maps')) walk(m, m.id);
    for (const p of json('prefabs')) walk(p, `prefab ${p.id}`);
    expect(bad).toEqual([]);
  });

  it('every container kind is rarely empty', () => {
    const loose = json('loot-containers')
      .filter((k) => !(k.maxEmpty !== undefined && k.maxEmpty <= 0.1))
      .map((k) => `${k.id}: maxEmpty ${k.maxEmpty ?? 'unset'}`);
    expect(loose).toEqual([]);
  });

  it("every locked door's key can be found", () => {
    const tables = new Map(json('loot-tables').map((t) => [t.id, t]));
    const prefabs = new Map(json('prefabs').map((p) => [p.id, p]));
    // what a placed prefab's own spots roll: a kept spot always, the rest unless re-themed
    const ownSpots = (copy, seen = new Set()) => {
      const p = prefabs.get(copy.prefab);
      if (!p || seen.has(p.id)) return [];
      seen.add(p.id);
      return (p.nodes ?? []).flatMap((n) =>
        n.type === 'prefab'
          ? ownSpots(n, seen)
          : n.type === 'lootSpawn' && (n.keep || copy.spotLoot === undefined)
            ? tablesOf(n)
            : [],
      );
    };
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
        if (n.type === 'prefab') {
          ownSpots(n).forEach((t) => rolled.add(t));
          if (typeof n.spotLoot === 'string') rolled.add(n.spotLoot);
          else if (n.spotLoot) mixTables(n.spotLoot).forEach((t) => rolled.add(t));
        }
        Object.values(n).forEach((v) => typeof v === 'object' && walk(v));
      };
      walk(map.nodes);
      const onMap = (k) => [...rolled].some((t) => tables.get(t)?.items.some((i) => i.item === k));
      for (const k of keys)
        if (!onMap(k) && !elsewhere.includes(`"${k}"`)) bad.push(`${map.id}: ${k}`);
    }
    expect(bad).toEqual([]);
  });

  // `keys` holds every key but the tutorial's, weighted by rarity and value (the user's call):
  // scripts/keys-table.mjs writes it from the key items, so a new or repriced key needs a re-run.
  it('the keys table is as keys-table.mjs writes it', () => {
    const table = json('loot-tables').find((t) => t.id === 'keys');
    expect(table).toEqual(keysTable(json('items')));
  });

  // A prefab can be searched everywhere or nowhere (the user's rule): either it holds its own
  // container, or every copy placed on every map is made one, or none is.
  it('a prefab is lootable everywhere or nowhere', () => {
    const freezer = { id: 'freezer', nodes: [{ type: 'box' }] };
    const copy = (loot) => ({ type: 'prefab', prefab: 'freezer', ...(loot ? { loot } : {}) });
    const broken = [{ id: 'm', nodes: [copy({ container: 'fridge' }), copy()] }];
    expect(mixedLootable(broken, [freezer])).toHaveLength(1);
    expect(mixedLootable(json('maps'), json('prefabs'))).toEqual([]);
  });

  // A safe is always a loot container (the user's rule): no safe placed as a prop. There is
  // one big safe, `office-safe`, and a small one for a desk, `desk-safe` (the user's calls): no
  // second look for a richer one. Neither holds a container itself, so their searched look can swap in, so each
  // placement must make it one. It has no loot of its own either (the user's call): every
  // safe names the table or blend its room calls for.
  it('every safe is a loot container that names its own loot', () => {
    const SAFES = new Set(['office-safe', 'desk-safe']);
    const bad = [];
    const walk = (where, nodes) => {
      for (const n of nodes ?? []) {
        if (n.type === 'prefab' && SAFES.has(n.prefab) && !n.loot?.mix)
          bad.push(`${where}: ${n.id ?? n.prefab}`);
        if (n.nodes) walk(where, n.nodes);
      }
    };
    for (const m of json('maps')) walk(m.id, m.nodes);
    for (const p of json('prefabs')) walk(`prefab ${p.id}`, p.nodes);
    expect(bad).toEqual([]);
    // and a safe never opens empty (the user's call): no place may give it an empty share
    for (const k of json('loot-containers'))
      if (SAFES.has(k.id)) expect([k.loot, k.maxEmpty]).toEqual([undefined, 0]);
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
