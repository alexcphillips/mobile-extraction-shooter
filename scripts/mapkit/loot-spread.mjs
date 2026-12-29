// How a map's loot is spread, and the warnings on it, measured against Calder, the quality bar.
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
//   a head start: a spawn that walks to a major place (MAJOR of the map's value) over LEAD m
//     sooner than the next spawn, so one party has it to itself before anyone can contest it.
//   no place of its own: a spawn that is first (by over TIE m) to none of the map's places
//     (CLAIM of its value, its loot within COMPACT m: a street's cars aren't a place), so
//     every party starts with somewhere it reaches before the others (calder.md: each south
//     corner has a place of its own).
// Every value leaves out what's behind a keyed door (the user's call), which is `locked`.
// A place is a loot marker's first id word (hotel-…); its walk is to its nearest loot.
import { lootGaps, walkFrom } from './loot-gaps.mjs';
import { lockedMarkers } from './loot-math.mjs';
import { cellOf, planOf } from './plan-map.mjs';

export const CELL = 10;
export const TOP_CELLS = 5;
const DEAD_RATIO = 1.5;
const HOT_RATIO = 1.5;
const FIRST_LOOT = 40;
const FAIR = 1 / 3;
/** The default reach from a spawn: this share of the map's diagonal. */
const REACH = 1 / 3;
/** A major place holds this share of the map's value. */
export const MAJOR = 0.1;
/** A spawn reaching a major place this many meters before the next is a head start. */
export const LEAD = 50;
/** A place a spawn can call its own holds this share of the map's value. */
export const CLAIM = 0.03;
/** A place's loot all lies within this many meters across, or it's spread out, not a place. */
const COMPACT = 120;
/** Two spawns within this many meters of a place both reach it first. */
export const TIE = 5;

/** The map a map is measured against: Calder, the quality bar, unless it is Calder. */
export const compareTo = (id) => (id === 'calder' ? null : 'calder');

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
  const shut = lockedMarkers(ctx, map, { world, nav });
  let locked = 0;
  for (const { marker: m, rolls } of lib.markerRolls(map, kinds, blends, tables)) {
    let v = 0;
    for (const [t, r] of rolls)
      for (const [item, p, n] of picks.get(t)) v += r * p * n * value(item);
    if (shut.has(m.id)) {
      locked += v;
      continue;
    }
    spots.push({ m, v, node: nav.nearest(m.x, m.y, m.z) });
  }
  // the places a spawn can call its own: compact, and worth CLAIM of the map
  const byPlace = new Map();
  for (const sp of spots) {
    const id = String(sp.m.id).split('/')[0].split('-')[0];
    if (id.startsWith('#') || !(sp.v > 0)) continue;
    if (!byPlace.has(id)) byPlace.set(id, []);
    byPlace.get(id).push(sp);
  }
  const total = spots.reduce((s, x) => s + x.v, 0);
  if (!total) return null;
  const places = [];
  for (const [pid, list] of byPlace) {
    const value = list.reduce((a, x) => a + x.v, 0);
    const xs = list.map((x) => x.m.x);
    const zs = list.map((x) => x.m.z);
    const across = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    if (value >= CLAIM * total && across <= COMPACT)
      places.push({ id: pid, share: value / total, nodes: list.map((x) => x.node) });
  }
  places.sort((a, b) => b.share - a.share);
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
      /** place -> the walk to its nearest loot */
      const to = {};
      for (const p of places)
        to[p.id] = Math.min(...p.nodes.map((n) => (dist && n >= 0 ? dist[n] : Infinity)));
      return { id: String(m.id).split('/').pop(), first, near, to };
    });
  places.forEach((p) => delete p.nodes);
  return { id, plan, total, locked, cells, hot, gaps, dead, walkable, spawns, radius, places };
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
  warn.push(...claimWarnings(here.spawns, here.places ?? []));
  const byNear = [...here.spawns].sort((a, b) => a.near - b.near);
  const [poor, rich] = [byNear[0], byNear[byNear.length - 1]];
  if (poor && rich && poor.near < FAIR * rich.near)
    warn.push(
      `unfair spawns: ${poor.id} has ${kilo(poor.near)} within ${here.radius} m, ${rich.id} ${kilo(rich.near)}`,
    );
  return warn;
}

/**
 * Who reaches each place first: per place, the spawns by walk, nearest first, and the spawns
 * within TIE m of the nearest (they share it). `spawns` as measureSpread's ({ id, to }).
 */
export function placeClaims(spawns, places) {
  return places.map((p) => {
    const order = [...spawns]
      .filter((s) => Number.isFinite(s.to[p.id]))
      .sort((a, b) => a.to[p.id] - b.to[p.id]);
    const best = order[0]?.to[p.id] ?? Infinity;
    return { ...p, order, first: order.filter((s) => s.to[p.id] - best <= TIE) };
  });
}

/** The head start and no-place-of-its-own warnings (see the top of this file). */
export function claimWarnings(spawns, places) {
  const warn = [];
  const claims = placeClaims(spawns, places);
  for (const c of claims) {
    const [a, b] = c.order;
    if (c.share >= MAJOR && a && b && b.to[c.id] - a.to[c.id] > LEAD)
      warn.push(
        `head start: ${a.id} reaches ${c.id} ${Math.round(b.to[c.id] - a.to[c.id])} m before the next spawn (${a.id} ${Math.round(a.to[c.id])} m, ${b.id} ${Math.round(b.to[c.id])} m)`,
      );
  }
  for (const s of spawns) {
    if (claims.some((c) => c.first.includes(s))) continue;
    const near = claims
      .map((c) => ({ c, behind: s.to[c.id] - c.order[0].to[c.id] }))
      .filter((x) => Number.isFinite(x.behind))
      .sort((x, y) => x.behind - y.behind)[0];
    warn.push(
      `no place of its own: ${s.id} reaches no place first${near ? `; closest call ${near.c.id}, ${Math.round(near.behind)} m behind ${near.c.order[0].id}` : ''}`,
    );
  }
  return warn;
}
