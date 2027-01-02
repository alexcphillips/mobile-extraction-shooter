// Small places planned several to a sheet: the helpers their plans share. A plan furnishes its rooms with
// `placeKit`, downtown-plan.mjs takes each building's outline and ways in from `shellIn`, and `watchPlaces`
// prints who can watch what in each. Used by scripts/downtown-places-plan.mjs, downtown-streets-plan.mjs, downtown-farbank-plan.mjs and downtown-riverrooms-plan.mjs.
import { placer, space, walls } from '../calder-office-plan.mjs';
import { watcher } from './plan-watch.mjs';

/** `T` places a piece; `room` makes a room by its zone and key, furnished by `make` from its own rect. `sizes` are footprints at yaw 0, a third entry true for what blocks a standing eye. */
export function placeKit(sizes) {
  const T = placer(sizes);
  // a piece with its back to a room's wall (n, e, s, w), `at` along it
  const back = (side, [x0, z0, x1, z1], prefab, at, name = '') => {
    const d = sizes[prefab][1] / 2 + 0.14;
    return { n: () => T(prefab, at, z0 + d, 0, name), s: () => T(prefab, at, z1 - d, 180, name), w: () => T(prefab, x0 + d, at, 90, name), e: () => T(prefab, x1 - d, at, -90, name) }[side]();
  };
  const room = (zone, key, name, rect, why, loot, label, make) => ({ ...space(name, 'room', rect, { key, why, loot, label, things: make((side, prefab, at, note) => back(side, rect, prefab, at, note)) }), zone });
  return { T, room };
}

/** A building's shell: half a wall outside the plan, [x0, z0, x1, z1], and its ways in as [side, share along it]. */
export function shellIn(plan, id) {
  const f = plan.floors.find((q) => q.id === id), [x0, z0, x1, z1] = f.foot;
  const side = (d) => (d.axis === 'x' ? (d.z === z0 ? 'n' : 's') : d.x === x0 ? 'w' : 'e');
  return {
    r: [x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1],
    doors: f.doors.filter((d) => d.style === 'outside').map((d) => [side(d), d.axis === 'x' ? (d.x - x0 + 0.1) / (x1 - x0 + 0.2) : (d.z - z0 + 0.1) / (z1 - z0 + 0.2)]),
  };
}

/** Each place's straight-through ways, and each room's best watching spot. */
export function watchPlaces(plan) {
  for (const f of plan.floors) {
    const e = watcher([...walls(f, f.foot), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))]);
    const [a, b, c, d] = f.foot, cx = (v, lo, hi) => (Math.abs(v - lo) < 0.05 ? [lo - 0.8, lo + 0.8] : Math.abs(v - hi) < 0.05 ? [hi + 0.8, hi - 0.8] : null);
    // each way in from the street: a spot just outside it and one just inside
    const ways = f.doors.filter((q) => q.style === 'outside').map((q) => { const p = q.axis === 'x' ? cx(q.z, b, d).map((z) => [q.x, z]) : cx(q.x, a, c).map((x) => [x, q.z]); return { side: `${q.axis}${q.axis === 'x' ? q.z : q.x}`, at: `${q.x},${q.z}`, out: p[0], in: p[1] }; });
    console.log(f.name);
    ways.forEach((p, i) => ways.slice(i + 1).forEach((q) => q.side !== p.side && e.sees(p.out, q.out) && console.log(`  STRAIGHT THROUGH: from outside ${p.at} to outside ${q.at}`)));
    for (const r of f.rooms) {
      const [x0, z0, x1, z1] = r.rect, on = (q) => (q.axis === 'x' ? (Math.abs(q.z - z0) < 0.05 || Math.abs(q.z - z1) < 0.05) && q.x > x0 && q.x < x1 : (Math.abs(q.x - x0) < 0.05 || Math.abs(q.x - x1) < 0.05) && q.z > z0 && q.z < z1);
      const doors = f.doors.filter((q) => on(q) && q.style !== 'counter').map((q) => (q.axis === 'x' ? [q.x, q.z + (Math.abs(q.z - z0) < 0.05 ? 0.5 : -0.5)] : [q.x + (Math.abs(q.x - x0) < 0.05 ? 0.5 : -0.5), q.z]));
      const best = e.best(r, e.spots(r));
      console.log(`  ${r.name}: ${doors.length} doors, all watched at once from ${e.together(r, doors)}% of it; best spot sees ${best.share}%`);
    }
  }
}
