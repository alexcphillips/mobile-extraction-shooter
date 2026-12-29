// How hard the quests climb (docs/reference/quest-plan.md): the raids each takes, worked out
// from the live maps' loot and what real raids get done, against the band its PMC level sets;
// the keys a quest makes you find; each vendor's strands and spare quest; and a player's way
// through all of it. The rules are in mapkit/quest-climb.mjs.
//
//   node scripts/quest-climb.mjs [--file <drafts.json>] [--strict]
//   node scripts/quest-climb.mjs --measure
//
// --file: quests to judge in place of content/quests, an array in the same format (a marker or
// zone not on the map yet is taken as open ground). --strict exits 1 on a quest over its
// band, a set out of shape, or a locked room's spot that can be used from outside it. --measure prints what real raids on the live map get done, to
// hold RAID's measured values to (totals only, read-only; needs this machine's wrangler
// sign-in). A key to find and a wait for a PMC level are shown, never failed.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { contentDir, loadLoot } from './mapkit/loot-math.mjs';
import {
  BANDS,
  bandFit,
  bandOf,
  climb,
  huntFinds,
  LEVELS_OPEN,
  LONG_ON_PURPOSE,
  questRaids,
  RAID,
  shapeProblems,
} from './mapkit/quest-climb.mjs';

const LIVE = ['calder', 'blackwater'];
const root = resolve(import.meta.dirname, '..');
const { values: flags } = parseArgs({
  options: {
    file: { type: 'string' },
    strict: { type: 'boolean', default: false },
    measure: { type: 'boolean', default: false },
  },
});

if (flags.measure) {
  measure();
  process.exit(0);
}

const ctx = await loadLoot();
const { lib, items, enemies } = ctx;
const vendors = contentDir('vendors');
const raw = flags.file ? JSON.parse(readFileSync(flags.file, 'utf8')) : contentDir('quests');
const quests = raw.map((q) => lib.questSchema.parse({ formatVersion: 1, description: '-', ...q }));
const maps = LIVE.map((id) => ({ id, map: ctx.compile(id) }));

/** Each live map's places, as huntFinds takes them, for one item. */
const rolls = maps.map(({ map }) => {
  const places = new Map();
  for (const m of lib.markerRolls(map, ctx.kinds, ctx.blends, ctx.tables)) {
    const place = m.marker.id.split('-')[0];
    if (!places.has(place)) places.set(place, { containers: 0, spots: 0, items: new Map() });
    const p = places.get(place);
    p[m.where === 'cont' ? 'containers' : 'spots'] += m.present;
    for (const [t, r] of m.rolls)
      for (const [item, chance, count] of ctx.picks.get(t))
        p.items.set(item, (p.items.get(item) ?? 0) + r * chance * count);
  }
  return [...places.values()];
});
const finds = (item) =>
  Math.max(
    ...rolls.map((ps) => huntFinds(ps.map((p) => ({ ...p, items: p.items.get(item) ?? 0 })))),
  );

/** Vendors' cash prices for what they sell from the start, and for anything at all. */
const cash = new Map();
for (const v of vendors)
  for (const o of v.sells)
    if (!o.barter && (o.level ?? 1) === 1)
      cash.set(o.item, Math.min(cash.get(o.item) ?? Infinity, lib.buyPrice(items, o, v)));

/** Locked-room spots a player can use from outside, through the door or a wall. */
const through = [];
const keyOf = lockedMarkers();
const byId = new Map(quests.map((q) => [q.id, q]));
const world = {
  finds,
  sold: (item) => cash.get(item),
  price: (item) => cash.get(item) ?? (items.get(item)?.value ?? 0) * 1.6,
  keyFor: (marker) => keyOf.get(marker),
  faction: (t) => enemies.get(t)?.faction,
  given: (q, keys = new Set(), seen = new Set()) => {
    for (const r of q.requires) {
      if (seen.has(r) || !byId.has(r)) continue;
      seen.add(r);
      for (const i of byId.get(r).rewards.items)
        if (items.get(i.item)?.type === 'key') keys.add(i.item);
      world.given(byId.get(r), keys, seen);
    }
    return keys;
  },
};

const effort = new Map();
let bad = 0;
const f1 = (n) => (n >= 1000 ? '1000+' : n.toFixed(1));
console.log('quest                 level  raids  key    ');
for (const v of vendors) {
  const mine = quests.filter((q) => q.vendor === v.id);
  if (mine.length) console.log(`${v.id}`);
  for (const q of mine.sort((a, b) => (a.minLevel ?? 1) - (b.minLevel ?? 1))) {
    const e = questRaids(q, world);
    effort.set(q.id, e.raids + e.keyRaids);
    const fit = bandFit(q, e);
    const why = fit === 'over' && LONG_ON_PURPOSE[q.id];
    if (fit === 'over' && !why) bad++;
    const band = BANDS[bandOf(q.minLevel ?? 1)].raids.join('–');
    const say = [
      ...(why ? [`long on purpose: ${why}`] : []),
      ...(fit === 'over' && !why ? [`TOO LONG for its levels (${band})`] : []),
      ...(fit === 'under' ? [`light for its levels (${band})`] : []),
      ...e.keys.map((k) => `find ${k}`),
      ...e.notes,
    ];
    console.log(
      `  ${q.id.padEnd(20)}${String(q.minLevel ?? 1).padStart(4)}${f1(e.raids).padStart(8)}${(e.keyRaids ? f1(e.keyRaids) : '').padStart(7)}  ${say.join('; ')}`,
    );
  }
}

const shape = shapeProblems(quests, vendors, flags.file ? 4 : LEVELS_OPEN);
console.log(shape.length ? `\nshape:\n${shape.map((s) => `  ${s}`).join('\n')}` : '\nshape: fine');

if (through.length) console.log(`\nused from outside their locked room: ${through.join(', ')}`);

const way = climb(quests, effort, { levelOf: lib.levelOf });
console.log(
  `\na player's way: ${way.done.size} of ${quests.length} quests in ${way.raids} raids, to PMC level ${way.level}` +
    (way.stuck.length ? `; still open: ${way.stuck.join(', ')}` : ''),
);
for (const s of way.quiet)
  if (s.to > s.from)
    console.log(
      `  nothing open for ${s.to - s.from + 1} raids at level ${s.level}, from raid ${s.from}`,
    );
if (flags.strict && (bad || shape.length || through.length)) process.exit(1);

/** Each quest marker behind a locked door -> the key that opens the way to it. */
function lockedMarkers() {
  const out = new Map();
  for (const { map } of maps) {
    const wanted = new Set(
      quests.flatMap((q) => q.objectives.flatMap((o) => [o.marker, ...(o.spots ?? [])])),
    );
    const markers = map.markers.filter((m) => m.type === 'questMarker' && wanted.has(m.id));
    if (!markers.length) continue;
    const collision = new lib.CollisionWorld(map.world);
    const nav = new lib.NavGrid(collision);
    const spawn = map.markers.find((m) => m.type === 'playerSpawn');
    const node = (m) => nav.nearest(m.x, m.y, m.z);
    const doors = new Map();
    collision.doors.forEach((d, i) => {
      if (d.key === undefined) return;
      if (!doors.has(d.key)) doors.set(d.key, []);
      doors.get(d.key).push(i);
      nav.setDoorLocked(i, true);
    });
    nav.updateComponents();
    const cut = (m) => nav.component[node(m)] !== nav.component[node(spawn)];
    const shut = markers.filter(cut);
    const held = new Set(
      quests.flatMap((q) => q.objectives.filter((o) => o.type === 'use').map((o) => o.marker)),
    );
    const reachOf = (id) => lib.RAID[held.has(id) ? 'useSpotReach' : 'investigateReach'];
    // A spot is used by distance alone, so a locked one must be out of reach from outside.
    const home = nav.component[node(spawn)];
    for (const m of shut)
      for (let n = 0; n < nav.nodeCount; n++) {
        if (nav.component[n] !== home || Math.abs(nav.nodeY(n) - m.y) > lib.RAID.extractHeight)
          continue;
        if (Math.hypot(nav.nodeX(n) - m.x, nav.nodeZ(n) - m.z) > reachOf(m.id) + 0.25)
          continue;
        through.push(m.id);
        break;
      }
    for (const [key, list] of shut.length ? doors : []) {
      for (const i of list) nav.setDoorLocked(i, false);
      nav.updateComponents();
      for (const m of shut) if (!cut(m)) out.set(m.id, key);
      for (const i of list) nav.setDoorLocked(i, true);
    }
  }
  return out;
}

/** Prints what raids of four minutes or more on the live maps got done, as RAID names it. */
function measure() {
  const sql = `SELECT outcome, gained, json_extract(result,'$.seconds') secs,
    json_extract(result,'$.searched') searched, json_extract(result,'$.killed') killed,
    json_extract(result,'$.players') players, json_extract(result,'$.record.kills') kills
    FROM raids WHERE raid IN (${LIVE.map((m) => `'${m}'`).join(',')})
    AND outcome IN ('extracted','killed','mia') ORDER BY started_at DESC LIMIT 1000`;
  const out = execFileSync(
    join(root, 'node_modules/.bin/wrangler'),
    ['d1', 'execute', 'mes', '--remote', '--json', '--command', sql],
    { cwd: join(root, 'packages/server'), maxBuffer: 1e8, timeout: 60_000, encoding: 'utf8' },
  );
  const all = JSON.parse(out)[0].results;
  const rows = all.filter((r) => r.secs >= 240);
  const list = (s) => (s ? JSON.parse(s) : []);
  const avg = (f) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
  const kills = rows.flatMap((r) => list(r.kills));
  const share = (f) => (kills.length ? kills.filter(f).length / kills.length : 0);
  const of = (r, t) => list(r.killed).filter((k) => k.enemy === t).length;
  // Older raids didn't record what they gained.
  const known = rows.filter((r) => r.gained !== null);
  const income =
    known.reduce((s, r) => s + (r.outcome === 'extracted' ? r.gained : 0), 0) / known.length;
  const p = (name, n, now) =>
    console.log(`  ${name.padEnd(12)}${String(n).padStart(9)}   RAID has ${now}`);
  console.log(`${rows.length} raids of four minutes or more, of ${all.length} in all:`);
  p('survive', avg((r) => +(r.outcome === 'extracted')).toFixed(2), RAID.survive);
  p('searched', avg((r) => r.searched ?? 0).toFixed(1), RAID.searched);
  p('scav kills', avg((r) => of(r, 'scav')).toFixed(2), RAID.kills.scav);
  p('pmc kills', avg((r) => of(r, 'pmc') + (r.players ?? 0)).toFixed(2), RAID.kills.pmc);
  p('headshots', share((k) => k.hit === 'head').toFixed(2), RAID.headshots);
  p('income', Math.round(income), RAID.income);
  console.log(
    `  kills past 30 m ${(100 * share((k) => k.distance >= 30)).toFixed(0)}%, past 60 m ${(100 * share((k) => k.distance >= 60)).toFixed(0)}% (of ${kills.length})`,
  );
}
