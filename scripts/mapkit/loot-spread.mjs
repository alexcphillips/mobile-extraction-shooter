// How a map's loot is spread, and the warnings on it, measured against Port, the quality bar.
// loot-heatmap.mjs draws it and prints the table; the map generators print the warnings after
// each build (generated.mjs). A report, not a gate.
//
// Warnings:
//   dead ground: the share of walkable ground far from any loot (loot-gaps.mjs: indoors
//     and outdoors) over DEAD_RATIO × the compared map's.
//   hot spots: the share of the map's value in its TOP_CELLS richest cells over
//     HOT_RATIO × the compared map's: a map whose worth sits in a few rooms.
//   a bare spawn: a player spawn whose nearest loot is over FIRST_LOOT m's walk (calder.md:
//     every spawn has something small to search on its way in).
//   unfair spawns: the value within reach of the poorest spawn under FAIR × the richest's
//     (maps are PvP-first: fair spawns). Reach is a walk of REACH × the map's diagonal, so
//     maps of different sizes compare.
import { lootGaps, walkFrom } from './loot-gaps.mjs';
import { cellOf, planOf } from './plan-map.mjs';

export const CELL = 10;
export const TOP_CELLS = 5;
const DEAD_RATIO = 1.5;
const HOT_RATIO = 1.5;
const FIRST_LOOT = 40;
const FAIR = 1 / 3;
/** The default reach from a spawn: this share of the map's diagonal. */
const REACH = 1 / 3;

/** The map a map is measured against: Port, the quality bar, unless it is Port. */
export const compareTo = (id) => (id === 'port' ? null : 'port');

/**
 * One map's loot, spread and spawns. `raw` is a map not yet written (a generator's), else
 * content/maps is read; `radius` fixes the reach in meters. Null for a map with no loot yet.
 */
export function measureSpread(ctx, id, { raw, radius: fixed } = {}) {
  const { lib, items, tables, kinds, blends, picks } = ctx;
  const value = (item) => {
    const i = items.get(item);
    return i?.value ?? i?.price ?? 0;
  };
  const map = raw ? ctx.compile(id, raw) : ctx.compile(id);
  const plan = planOf(map);
  const world = new lib.CollisionWorld(map.world);
  const nav = new lib.NavGrid(world);
  const radius =
    fixed || Math.round(REACH * Math.hypot(plan.maxX - plan.minX, plan.maxZ - plan.minZ));
  const main = nav.componentSizes.indexOf(Math.max(...nav.componentSizes));
  const walkable = nav.componentSizes[main] * nav.cellSize * nav.cellSize;

  // each container and spot: where it is and the value it rolls a raid
  const spots = [];
  for (const { marker: m, rolls } of lib.markerRolls(map, kinds, blends, tables)) {
    let v = 0;
    for (const [t, r] of rolls)
      for (const [item, p, n] of picks.get(t)) v += r * p * n * value(item);
    spots.push({ m, v, node: nav.nearest(m.x, m.y, m.z) });
  }
  const total = spots.reduce((s, x) => s + x.v, 0);
  if (!total) return null;
  const cells = new Map();
  for (const { m, v } of spots) {
    const k = cellOf(plan, CELL, m.x, m.z);
    cells.set(k, (cells.get(k) ?? 0) + v);
  }
  const top = [...cells.values()].sort((a, b) => b - a).slice(0, TOP_CELLS);
  const hot = top.reduce((s, v) => s + v, 0) / (total || 1);

  const gaps = lootGaps(map, lib, { world, nav, spots: true });
  const dead = { in: 0, out: 0 };
  for (const g of gaps) dead[g.kind] += g.area;

  const spawns = map.markers
    .filter((m) => m.type === 'playerSpawn')
    .map((m) => {
      const start = nav.nearest(m.x, m.y, m.z);
      const dist = start >= 0 ? walkFrom(nav, [start]) : null;
      let first = Infinity;
      let near = 0;
      for (const s of spots) {
        const d = dist && s.node >= 0 ? dist[s.node] : Infinity;
        if (s.v > 0) first = Math.min(first, d);
        if (d <= radius) near += s.v;
      }
      return { id: String(m.id).split('/').pop(), first, near };
    });
  return { id, plan, total, cells, hot, gaps, dead, walkable, spawns, radius };
}

export const kilo = (v) => `${Math.round(v / 1000)}k`;
export const pct = (v) => `${Math.round(v * 100)}%`;

/** The warnings on `here`, against `there` (a measured map, or null). */
export function spreadWarnings(here, there) {
  if (!there?.total) there = null;
  const warn = [];
  if (there) {
    for (const kind of ['in', 'out']) {
      const a = here.dead[kind] / here.walkable;
      const b = there.dead[kind] / there.walkable;
      if (a > DEAD_RATIO * b)
        warn.push(
          `dead ground ${kind === 'in' ? 'indoors' : 'outdoors'}: ${pct(a)} of walkable ground, against ${pct(b)} on ${there.id}`,
        );
    }
    if (here.hot > HOT_RATIO * there.hot)
      warn.push(
        `hot spots: the top ${TOP_CELLS} cells hold ${pct(here.hot)} of the value, against ${pct(there.hot)} on ${there.id}`,
      );
  }
  for (const s of here.spawns)
    if (s.first > FIRST_LOOT)
      warn.push(
        `bare spawn ${s.id}: nearest loot ${s.first === Infinity ? 'unreachable' : `${Math.round(s.first)} m`} away`,
      );
  const byNear = [...here.spawns].sort((a, b) => a.near - b.near);
  const [poor, rich] = [byNear[0], byNear[byNear.length - 1]];
  if (poor && rich && poor.near < FAIR * rich.near)
    warn.push(
      `unfair spawns: ${poor.id} has ${kilo(poor.near)} within ${here.radius} m, ${rich.id} ${kilo(rich.near)}`,
    );
  return warn;
}
