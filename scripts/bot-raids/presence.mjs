// What a raid is like to be in, from bot raids' raw reports (run.mjs --raw): the share of the raid
// scavs and AI PMCs are at each place, how much of a place its scavs walk, and how long the quiet
// between gunfire lasts, on the whole map and as heard at each place.
//
//   node scripts/bot-raids/run.mjs --maps blackwater --raids 8 --players 0 --raw raw.json
//   node scripts/bot-raids/presence.mjs <raw.json> [<raw.json> ...] [--hear 150]
//
// A place is a patrol of the map's AI (`pt-<id>`) with the stops around it: someone is there within
// REACH m of a patrol stop or PMC stop on the same floor or the next. Ids that start with another's
// (customs, customs-upper) count as one place. --hear is how far off a shot counts as heard, m.
import { readFileSync } from 'node:fs';
import { loadLoot } from '../mapkit/loot-math.mjs';

const REACH = 12, FLOOR = 6;
const args = process.argv.slice(2), h = args.indexOf('--hear');
const HEAR = h >= 0 ? Number(args.splice(h, 2)[1]) : 150;
const { compile } = await loadLoot();
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pct = (v) => `${Math.round(100 * v)}%`.padStart(5);
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;

/** The places: { id, stops: every spot that counts as there, walk: the scavs' patrol stops }. */
function placesOf(map) {
  const found = new Map();
  const add = (id, p, walk) => { if (!found.has(id)) found.set(id, { id, stops: [], walk: [] }); found.get(id).stops.push(p); if (walk) found.get(id).walk.push(p); };
  // a roamer's line isn't a place: only the patrols that share a name with a PMC stop or a sector
  const sectors = new Set(map.markers.filter((m) => m.type === 'enemySpawn' && m.oneOf).map((m) => m.patrol));
  for (const m of map.patrols) if (sectors.has(m.id)) for (const p of m.points) add(m.id.split('/').pop().replace(/^pt-/, ''), p.pos ?? [p.x, p.y, p.z], true);
  for (const m of map.markers) {
    if (m.type === 'poi') add(m.id.replace(/^poi-/, '').replace(/-\d+$/, ''), [m.x, m.y, m.z], false);
  }
  for (const id of [...found.keys()].sort((a, b) => b.length - a.length)) {
    const parent = [...found.keys()].find((o) => o !== id && id.startsWith(`${o}-`));
    if (parent) { found.get(parent).stops.push(...found.get(id).stops); found.get(parent).walk.push(...found.get(id).walk); found.delete(id); }
  }
  return [...found.values()];
}
const at = (place, x, y, z) => place.stops.some((p) => Math.hypot(p[0] - x, p[2] - z) <= REACH && Math.abs(p[1] - y) <= FLOOR);
/** The quiet stretches (s) between seconds with gunfire, from the start to `end`. */
const gaps = (times, end) => { const t = [0, ...new Set(times)].sort((a, b) => a - b).concat(end); return t.slice(1).map((v, i) => v - t[i]); };

for (const file of args) {
  const raids = JSON.parse(readFileSync(file)).filter((r) => r.side !== 'HEAD');
  const map = compile(raids[0].map), places = placesOf(map);
  const ends = raids.map((r) => Math.max(...r.aiTrack.map((a) => a[0])));
  console.log(`\n${raids[0].map}: ${raids.length} raids, ${Math.round(mean(ends))} s each on average (${file.split('/').pop()})`);
  const alive = (type) => mean(raids.map((r, k) => r.aiTrack.filter((a) => a[1] === type).length / (ends[k] / 5 + 1)));
  console.log(`alive at once: ${alive('scav').toFixed(1)} scavs, ${alive('pmc').toFixed(1)} AI PMCs`);
  // by fifths of the raid, how many are alive
  for (const type of ['scav', 'pmc']) console.log(`  ${type} by fifths of the raid:`, [0, 1, 2, 3, 4].map((f) => mean(raids.map((r, k) => { const a = (ends[k] * f) / 5, b = (ends[k] * (f + 1)) / 5; return r.aiTrack.filter((q) => q[1] === type && q[0] >= a && q[0] < b).length / ((b - a) / 5); })).toFixed(1)).join('  '));
  console.log('place               scav there  avg scavs  stops walked   PMC there   anyone  raids with a PMC  quiet: median longest');
  const rows = places.map((pl) => {
    const per = raids.map((r, k) => {
      const ticks = Math.round(ends[k] / 5) + 1, s = new Map(), pm = new Map(), stops = new Set();
      for (const [t, type, , x, y, z] of r.aiTrack) {
        if (type !== 'scav' && type !== 'pmc') continue;
        if (!at(pl, x, y, z)) continue;
        const m = type === 'scav' ? s : pm; m.set(t, (m.get(t) ?? 0) + 1);
        if (type === 'scav') pl.walk.forEach((p, i) => { if (Math.hypot(p[0] - x, p[2] - z) <= 3.5 && Math.abs(p[1] - y) <= 1.5) stops.add(i); });
      }
      const c = [0, 1, 2].map((i) => mean(pl.stops.map((p) => p[i])));
      const heard = gaps(r.shotTrack.filter((q) => Math.hypot(q[1] - c[0], q[2] - c[2]) <= HEAR).map((q) => q[0]), ends[k]);
      return { scav: s.size / ticks, n: mean([...s.values()]), pmc: pm.size / ticks, any: new Set([...s.keys(), ...pm.keys()]).size / ticks, walked: pl.walk.length ? stops.size / pl.walk.length : null, came: pm.size > 0, longest: Math.max(...heard) };
    });
    return { id: pl.id, walk: pl.walk.length, scav: mean(per.map((p) => p.scav)), n: mean(per.filter((p) => p.scav).map((p) => p.n)), pmc: mean(per.map((p) => p.pmc)), any: mean(per.map((p) => p.any)), walked: mean(per.filter((p) => p.scav).map((p) => p.walked ?? 0)), came: per.filter((p) => p.came).length, longest: med(per.map((p) => p.longest)), worst: Math.max(...per.map((p) => p.longest)) };
  });
  for (const r of rows.sort((a, b) => b.any - a.any)) console.log(r.id.padEnd(20), r.walk ? pct(r.scav) : '    -', '     ', r.walk ? r.n.toFixed(1) : '  -', '      ', r.walk ? pct(r.walked) : '    -', '       ', pct(r.pmc), '   ', pct(r.any), '     ', `${r.came}/${raids.length}`.padEnd(8), '      ', `${Math.round(r.longest)} s`.padStart(6), `${Math.round(r.worst)} s`.padStart(7));
  const all = raids.map((r, k) => gaps(r.shotTrack.map((q) => q[0]), ends[k]));
  console.log(`gunfire anywhere: ${mean(raids.map((r) => new Set(r.shotTrack.map((q) => q[0])).size)).toFixed(0)} s of it a raid; quiet stretches over 60 s: ${mean(all.map((g) => g.filter((v) => v > 60).length)).toFixed(1)}, over 120 s: ${mean(all.map((g) => g.filter((v) => v > 120).length)).toFixed(1)}; longest, median ${Math.round(med(all.map((g) => Math.max(...g))))} s, worst ${Math.max(...all.map((g) => Math.max(...g)))} s`);
  // fights: gunfire with no 20 s break
  const fights = raids.map((r, k) => gaps(r.shotTrack.map((q) => q[0]), ends[k]).slice(1).filter((v) => v > 20).length);
  console.log(`separate fights a raid: ${mean(fights).toFixed(1)}; share of the raid's thirds with a shot in every 2 minutes: ${[0, 1, 2].map((f) => pct(mean(raids.map((r, k) => { const a = (ends[k] * f) / 3, b = (ends[k] * (f + 1)) / 3; let n = 0, hit = 0; for (let t = a; t < b; t += 120) { n++; if (r.shotTrack.some((q) => q[0] >= t && q[0] < Math.min(b, t + 120))) hit++; } return hit / n; })))).join(' ')}`);
}
