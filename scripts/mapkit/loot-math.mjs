// The average loot a map rolls in one raid (LB-1), worked out exactly from the compiled map
// rather than by rolling: each spot's chance and one-of group, each container's mix, its
// tables' rolls and weights. Shared by loot-report.mjs and loot-check.mjs so the two never
// disagree. Bodies are a separate, rougher estimate (bodyLoot): how many of each enemy a
// raid holds depends on waves and fights, so it counts every scav slot filled to its cap.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { importTs, SHARED, readContent } from './import-ts.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

/** Every JSON file in a content folder. */
export const contentDir = (d) =>
  readdirSync(resolve(ROOT, 'content', d))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(resolve(ROOT, 'content', d, f), 'utf8')));

/** The middle of a range; a lone number (`[n]`) is itself. */
const mean = (r) => (r[0] + (r[1] ?? r[0])) / 2;

/** The game's code and the loot content, and a compiler for maps. */
export async function loadLoot() {
  const lib = await importTs([SHARED]);
  const files = {};
  for (const f of readdirSync(resolve(ROOT, 'content/prefabs')))
    if (f.endsWith('.json')) files[`content/prefabs/${f}`] = readContent(`prefabs/${f}`);
  const prefabs = lib.loadById(lib.PREFAB_FORMAT, files);
  const items = new Map(contentDir('items').map((i) => [i.id, i]));
  const tables = new Map(contentDir('loot-tables').map((t) => [t.id, t]));
  const kinds = new Map(contentDir('loot-containers').map((c) => [c.id, c]));
  const blends = new Map(contentDir('loot-blends').map((b) => [b.id, b]));
  const enemies = new Map(contentDir('enemies').map((e) => [e.id, e]));
  /** Each table's items as [item, chance of a pick, mean count] (shared/loot-rates.ts). */
  const picks = new Map([...tables].map(([id, t]) => [id, lib.tablePicks(t, items)]));
  /** A map compiled from content/maps, or from `raw` (a generator's map before it's written). */
  const compile = (mapId, raw = readContent(`maps/${mapId}.json`)) => {
    if (!raw) throw new Error(`no map content/maps/${mapId}.json`);
    return lib.compileMap(
      lib.loadById(lib.MAP_FORMAT, { [`content/maps/${mapId}.json`]: raw }).get(mapId),
      prefabs,
    );
  };
  return { lib, items, tables, kinds, blends, enemies, picks, compile };
}

/**
 * The containers and loose spots behind a keyed door: ground the spawns can walk to only with
 * the key. The value numbers leave them out (the user's call: most raids nobody has the key).
 * @returns {Set<string>} marker ids. `nav` is left as it was found.
 */
export function lockedMarkers(ctx, map, { world, nav } = {}) {
  const { lib } = ctx;
  const out = new Set();
  const doors = (map.world.doors ?? []).flatMap((d, i) => (d.key ? [i] : []));
  if (!doors.length) return out;
  world ??= new lib.CollisionWorld(map.world);
  nav ??= new lib.NavGrid(world);
  const mainOf = () => nav.componentSizes.indexOf(Math.max(...nav.componentSizes));
  const loot = map.markers
    .filter((m) => m.type === 'lootContainer' || m.type === 'lootSpawn')
    .map((m) => ({ id: m.id, node: nav.nearest(m.x, m.y, m.z) }))
    .filter((m) => m.node >= 0 && nav.component[m.node] === mainOf());
  for (const i of doors) nav.setDoorLocked(i, true);
  nav.updateComponents();
  const main = mainOf();
  for (const m of loot) if (nav.component[m.node] !== main) out.add(m.id);
  for (const i of doors) nav.setDoorLocked(i, false);
  nav.updateComponents();
  return out;
}

/**
 * What a compiled map's containers and loose spots roll per raid, on average.
 * byItem / byTable: id -> { cont, loose } (items picked, rolls made);
 * byPlace's value leaves out what's behind a keyed door, which is its `locked` (lockedMarkers;
 * pass it as `locked`, or everything counts as open); byMarker's value is the marker's either way.
 * byKind: container kind -> Map(item -> items picked); byMarker: [id, place, items, leg+myth,
 * value, chance it's there, chance it opens empty (containers only)]. containers, spots and
 * byPlace's containers / spots are counted by the chance each is there (a `oneOf` car's copies
 * add up to one car), byPlace's empty by the containers there that open empty.
 * markersOf: item -> how many containers and spots can roll it.
 * bySource: what a place rolls (`blend x`, a `kind x` with a mix of its own, a `table x` named
 * alone, a written-out `mix a+b`) -> { tables, rolls }: the tables it draws on and its picks.
 */
export function mapLoot(ctx, map, { locked = new Set() } = {}) {
  const { lib, items, tables, kinds, blends, picks } = ctx;
  const value = (i) => i.value ?? i.price ?? 0;
  const byItem = new Map();
  const byTable = new Map();
  const byPlace = new Map();
  const byKind = new Map();
  const byMarker = [];
  const bySource = new Map();
  /** The blend, kind, lone table or written-out mix a container or spot rolls from. */
  const sourceOf = (m, kind) => {
    const ref = m.mix ?? (m.lootTable === undefined ? kinds.get(kind)?.loot : undefined);
    if (m.lootTable !== undefined && !m.mix) return `table ${m.lootTable}`;
    if (!ref) return undefined;
    if ('blend' in ref) return `blend ${ref.blend}`;
    const ids = Object.keys(ref.tables);
    if (!m.mix) return `kind ${kind}`;
    return ids.length === 1 ? `table ${ids[0]}` : `mix ${ids.sort().join('+')}`;
  };
  /** item -> how many containers and spots can roll it */
  const markersOf = new Map();
  let containers = 0;
  let spots = 0;
  const add = (to, k, where, v) => {
    if (!to.has(k)) to.set(k, { cont: 0, loose: 0 });
    to.get(k)[where] += v;
  };
  const placeOf = (id) => (id.startsWith('#') ? '(unnamed)' : id.split('-')[0]);
  // what each container and spot rolls: the game's own math (shared/loot-rates.ts)
  // counted by the chance each is in the raid, so a car's `oneOf` copies count as one car
  for (const { marker: m, where, rolls, present, empty } of lib.markerRolls(
    map,
    kinds,
    blends,
    tables,
  )) {
    if (where === 'cont') containers += present;
    else spots += present;
    const place = placeOf(m.id);
    if (!byPlace.has(place))
      byPlace.set(place, { containers: 0, spots: 0, empty: 0, n: 0, value: 0, locked: 0, top: 0 });
    const P = byPlace.get(place);
    P[where === 'cont' ? 'containers' : 'spots'] += present;
    if (where === 'cont') P.empty += present * empty;
    const kind = where === 'cont' ? m.container : null;
    if (kind && !byKind.has(kind)) byKind.set(kind, new Map());
    // [id, place, items, legendary+mythic, value, chance it's there, chance it opens empty]
    const M = [m.id, place, 0, 0, 0, present, empty];
    const seen = new Set();
    const source = sourceOf(m, m.container);
    if (source && !bySource.has(source)) bySource.set(source, { tables: new Set(), rolls: 0 });
    for (const [t, r] of rolls) {
      add(byTable, t, where, r);
      if (source && r > 0) {
        bySource.get(source).tables.add(t);
        bySource.get(source).rolls += r;
      }
      for (const [item, p, count] of picks.get(t)) {
        const i = items.get(item);
        if (r > 0 && p > 0 && !seen.has(item)) {
          seen.add(item);
          markersOf.set(item, (markersOf.get(item) ?? 0) + 1);
        }
        add(byItem, item, where, r * p);
        if (kind) byKind.get(kind).set(item, (byKind.get(kind).get(item) ?? 0) + r * p);
        M[2] += r * p;
        M[4] += r * p * count * value(i);
        if (i.type === 'loot' && (i.rarity === 'legendary' || i.rarity === 'mythic')) M[3] += r * p;
      }
    }
    P.n += M[2];
    P.top += M[3];
    P[locked.has(m.id) ? 'locked' : 'value'] += M[4];
    byMarker.push(M);
  }
  return { containers, spots, byItem, byTable, byPlace, byKind, byMarker, markersOf, bySource };
}

/**
 * The bodies a raid on this map can hold and what their loot rolls, roughly: every scav
 * slot (a `oneOf` sector or a lone spawn) filled up to its cap (`scavPerSlot`) with its
 * group, the PMCs' average count, and each other spawn's enemy with its guards.
 * Returns { enemies: Map(enemy -> bodies per raid), byTable: Map(table -> rolls per raid),
 * bySource: Map(`body <enemy>` -> { tables, rolls }), as mapLoot's }.
 */
export function bodyLoot(ctx, map) {
  const { enemies: defs, lib } = ctx;
  const out = new Map();
  const put = (e, n) => out.set(e, (out.get(e) ?? 0) + n);
  const slots = new Map();
  for (const m of map.markers) {
    if (m.type !== 'enemySpawn') continue;
    if (m.enemy === 'scav') {
      const key = m.oneOf ?? m.id;
      slots.set(key, Math.max(slots.get(key) ?? 0, mean([m.group ?? 1].flat())));
    } else {
      const p = m.chance ?? 1;
      put(m.enemy, p);
      for (const g of [defs.get(m.enemy)?.guards ?? []].flat()) put(g.enemy, p * mean(g.count));
    }
  }
  const perSlot = map.scavPerSlot ?? lib.SCAV_WAVES?.perSlot ?? 2;
  for (const size of slots.values()) put('scav', size * perSlot);
  if (map.pmcs) put('pmc', mean(map.pmcs.count));
  const byTable = new Map();
  const bySource = new Map();
  for (const [e, n] of out) {
    const loot = defs.get(e)?.loot;
    if (!loot) continue;
    const sum = Object.values(loot.tables).reduce((s, w) => s + w, 0);
    const S = { tables: new Set(), rolls: 0 };
    bySource.set(`body ${e}`, S);
    for (const [t, w] of Object.entries(loot.tables))
      if (w > 0) {
        const r = (n * mean(loot.rolls) * w) / sum;
        byTable.set(t, (byTable.get(t) ?? 0) + r);
        S.tables.add(t);
        S.rolls += r;
      }
  }
  return { enemies: out, byTable, bySource };
}
