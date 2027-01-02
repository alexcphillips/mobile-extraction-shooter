// Builds a small place from its plan (scripts/mapkit/places.mjs): one open ground floor, solid above its
// ceiling, with its walls, linings, floors, lamps, fittings and furniture. The facade's trims, upstairs and
// roof are the map generator's, which gets the openings from `facesOf`. Used by scripts/downtown-places.mjs
// downtown-streets.mjs, downtown-farbank.mjs and downtown-riverrooms.mjs. Map meters.
import { STREET } from '../downtown-river-plan.mjs';
import { linings } from './linings.mjs';
import { box, drawn, group, prefab } from './nodes.mjs';
import { roomWalls, union } from './rooms.mjs';
import { wallTrims } from './trims.mjs';

/** How high a small place's ceiling is over its floor. */
export const PLACE_CEILING = 3.6;
const C = { ceiling: '#c9c6bd', steel: '#6a7177', iron: '#2f3438', glass: '#a8c8d8', lamp: '#f3ecd6', hazard: '#c9a53a' };

const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const height = (d) => (d.w > 2.9 ? 2.9 : 2.5);
/** A shopfront's glass comes down to a low wall; any other window starts at the chest. */
const pane = (front) => (front ? [0.55, 3] : [1.1, 3]);

/** Each building's openings by side, for the facade's trims. */
const faceOf = (f, front) => (side) => {
  const [x0, z0, x1, z1] = f.foot, [axis, c] = { n: ['x', z0], s: ['x', z1], w: ['z', x0], e: ['z', x1] }[side];
  const on = (d) => d.axis === axis && line(d)[0] === c;
  const [bottom, top] = pane(front.includes(side));
  return [...f.doors.filter((d) => d.style === 'outside' && on(d)).map((d) => ({ at: line(d)[1], width: d.w, bottom: 0, top: height(d) })), ...f.windows.filter(on).map((w) => ({ at: line(w)[1], width: w.w, bottom, top, glass: C.glass }))];
};
/** Every building's openings by side, for the facade's trims; `front` its shopfront sides by building. */
export const facesOf = (plan, front) => Object.fromEntries(plan.floors.map((f) => [f.id, { 0: faceOf(f, front[f.id]) }]));

/**
 * One building: walls, floors, the mass over them, fittings and furniture. `b` is its entry in the map's
 * building list. `kit` is what its set shares: `prefix` of the ids, `looks` [walls, low band, floor, second
 * floor color] by room key, `pendant` rooms lit by hanging lamps, `leaves` door colors by building, `front`
 * shopfront sides, `mounted` pieces hung from their own back, `shift` how far others stand off their middle,
 * `y` the floor if it isn't the street's, `slab` true where nothing else carries it, `holds` a piece's loot, `spots` what its loose spots give, `locks` a building's lock { name, key, color }, `ceilings` and `shades` colors by room, `unlit` spots without a lamp, `fit` what is fixed in a room.
 */
export function buildPlace(f, { wall: outside, parts: [{ h: top }] }, kit) {
  const F = kit.y ?? STREET, CEIL = F + PLACE_CEILING;
  const { prefix, looks: LOOK, pendant: PENDANT, leaves: DOORS, front: FRONT, mounted: MOUNTED, shift = {}, holds: HOLDS = () => null, spots: SPOTS = () => null, ceilings = {}, shades = {}, locks = {}, unlit = () => false, fit: FIT } = kit;
  const id = (s) => `${prefix}-${f.id}-${s}`;
  const ids = (name, list) => list.map((n, k) => ({ id: id(`${name}-${k + 1}`), ...n }));
  const op = (d, y, h, extra = {}) => ({ axis: d.axis, c: line(d)[0], at: line(d)[1], w: d.w, y, h, ...extra });
  const rooms = f.rooms.map((r) => ({ r: r.rect, yb: F, yt: CEIL, key: r.key }));
  const front = (w) => { const [c] = line(w); return FRONT[f.id].includes(w.axis === 'x' ? (c === f.foot[1] ? 'n' : 's') : c === f.foot[0] ? 'w' : 'e'); };
  const walls = ids('wall', roomWalls({
    rooms,
    openings: [
      ...f.doors.map((d) => {
        if (d.style === 'outside') return op(d, F, d.h ?? height(d));
        if (d.sill) return op(d, F + d.sill, 1.15);
        if (d.style === 'counter') return op(d, F, 2.8);
        if (d.style === 'door') return op(d, F, 2.2, { door: { color: DOORS[f.id] } });
        if (d.style === 'locked') return op(d, F, 2.2, { door: locks[f.id] });
        return op(d, F, d.w > 2.5 ? 2.8 : 2.4);
      }),
      ...f.windows.map((w) => { const [lo, hi] = w.y ?? pane(front(w)); return op(w, F + lo, hi - lo, w.y ? {} : { glass: C.glass }); }),
    ],
    inside: DOORS[f.id], outside, // what the linings leave bare: the doorways' reveals, as dark frames
  }));
  const skins = ids('lining', linings({ walls, rooms, paint: (r) => LOOK[r.key][0] }));
  const bands = rooms.flatMap((r) => wallTrims({ walls, spaces: [r], ground: -99, id: id(`band-${r.key}`), dado: LOOK[r.key][1], trim: 'none' }).filter((n) => n.color === LOOK[r.key][1]));

  // `minus` is cut from a room's floor and ceiling, `wells` (stairs going down) from its floor alone
  const deco = [], shell = [], less = (r) => f.rooms.find((q) => q.key === r.key).minus ?? [], wells = (r) => f.rooms.find((q) => q.key === r.key).wells ?? [];
  const put = (...list) => list.forEach((n) => deco.push({ id: id(`fit-${deco.length + 1}`), ...n }));
  for (const r of rooms) {
    const [, , floor, second] = LOOK[r.key], [x0, z0, x1, z1] = r.r;
    shell.push(...ids(`floor-${r.key}`, union([r.r], [...less(r), ...wells(r)], F, F + 0.03, floor, { collide: false })), ...ids(`ceiling-${r.key}`, union([out(r.r, -0.1)], less(r).map((q) => out(q, 0.1)), CEIL - 0.03, CEIL, ceilings[r.key] ?? C.ceiling, { collide: false })));
    if (second) for (let x = x0 + 0.1, i = 0; x < x1 - 0.3; x += 1.1, i++) for (let z = z0 + 0.1, j = 0; z < z1 - 0.3; z += 1.1, j++) if ((i + j) % 2) put(drawn(x, z, Math.min(x + 1.1, x1 - 0.1), Math.min(z + 1.1, z1 - 0.1), F + 0.03, F + 0.04, second));
    const hang = (piece, side, at, y = 0, colors) => {
      const d = 0.12, [x, z, yaw] = { n: [at, z0 + d, 0], s: [at, z1 - d, 180], w: [x0 + d, at, 90], e: [x1 - d, at, -90] }[side];
      put(prefab(piece, x, z, { ...(yaw ? { yaw } : {}), ...(colors ? { colors } : {}) }, F + y));
    };
    const rug = (color, d) => put(drawn(...out(r.r, -d), F + 0.03, F + 0.045, color));
    FIT[r.key]?.({ r: r.r, put, hang, rug });
    // lamps, drawn: the light is the map's lighting pass
    const [nx, nz] = [Math.max(1, Math.round((x1 - x0) / 4.6)), Math.max(1, Math.round((z1 - z0) / 4.6))], [a, b] = x1 - x0 >= z1 - z0 ? [0.8, 0.13] : [0.13, 0.8];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [x, z] = [x0 + ((x1 - x0) * (i + 0.5)) / nx, z0 + ((z1 - z0) * (j + 0.5)) / nz];
      if (less(r).some(([p, q, u, v]) => x > p - 0.9 && x < u + 0.9 && z > q - 0.9 && z < v + 0.9) || unlit(r.key, x, z)) continue;
      if (PENDANT.has(r.key)) put(drawn(x - 0.015, z - 0.015, x + 0.015, z + 0.015, F + 2.75, CEIL - 0.03, C.iron), drawn(x - 0.16, z - 0.16, x + 0.16, z + 0.16, F + 2.62, F + 2.75, shades[r.key] ?? C.iron), drawn(x - 0.11, z - 0.11, x + 0.11, z + 0.11, F + 2.59, F + 2.62, C.lamp));
      else put(drawn(x - a, z - b, x + a, z + b, CEIL - 0.1, CEIL - 0.03, C.steel), drawn(x - a + 0.03, z - b + 0.03, x + a - 0.03, z + b - 0.03, CEIL - 0.12, CEIL - 0.1, C.lamp));
    }
  }
  shell.push(box(...out(f.foot, 0.1), CEIL, top, outside, { id: id('over') }));
  if (kit.slab) shell.push(box(...out(f.foot, 0.1), F - 0.3, F, outside, { id: id('slab') }));
  // goods doors wide enough for a truck: the shutter's drum inside, its rails, rolled up
  for (const d of f.doors.filter((q) => q.style === 'outside' && q.w > 2.9)) {
    const [c, m] = line(d), s = c === (d.axis === 'x' ? f.foot[1] : f.foot[0]) ? 1 : -1, span = (p, q) => [Math.min(c + s * p, c + s * q), Math.max(c + s * p, c + s * q)], [n0, n1] = span(0.12, 0.45), [r0, r1] = span(0.12, 0.2);
    const at = (a, b, lo, hi, y0, y1, color) => put(d.axis === 'x' ? drawn(a, lo, b, hi, y0, y1, color) : drawn(lo, a, hi, b, y0, y1, color));
    at(m - d.w / 2 - 0.1, m + d.w / 2 + 0.1, n0, n1, F + 2.95, F + 3.4, C.steel);
    for (const e of [m - d.w / 2 - 0.1, m + d.w / 2]) at(e, e + 0.1, r0, r1, F + 0.03, F + 2.95, C.steel);
  }

  // a grille pushed back to one side of its gap, on a track over it
  for (const d of f.doors.filter((q) => q.style === 'gate')) {
    const [c, m] = line(d), a = m - d.w / 2, at = (p, q, y0, y1, n, make = drawn) => put(d.axis === 'x' ? make(p, c - n, q, c + n, y0, y1, C.iron) : make(c - n, p, c + n, q, y0, y1, C.iron));
    for (let i = 0; i < 4; i++) at(a + 0.02 + i * 0.08, a + 0.05 + i * 0.08, F + 0.03, F + 2.34, 0.06, box);
    for (const y of [0.5, 1.15, 1.8]) at(a + 0.02, a + 0.29, F + y, F + y + 0.04, 0.07);
    at(a + 0.01, a + d.w - 0.01, F + 2.34, F + 2.39, 0.05);
  }

  const count = new Map();
  const furniture = f.rooms.flatMap((r) => r.things.filter((t) => t.prefab).map((t) => {
    const k = `${r.key}-${t.prefab}`;
    count.set(k, (count.get(k) ?? 0) + 1);
    const a = (t.yaw * Math.PI) / 180, back = MOUNTED.has(t.prefab) ? Math.min(t.rect[2] - t.rect[0], t.rect[3] - t.rect[1]) / 2 + 0.02 : shift[t.prefab] ?? 0;
    const loot = HOLDS(t.prefab, r.key), spotLoot = SPOTS(t.prefab, r.key);
    return prefab(t.prefab, t.at[0] - Math.sin(a) * back, t.at[1] - Math.cos(a) * back, { id: id(`${k}-${count.get(k)}`), ...(t.yaw ? { yaw: t.yaw } : {}), ...(t.colors ? { colors: t.colors } : {}), ...(loot ? { loot } : {}), ...(spotLoot ? { spotLoot } : {}) }, F);
  }));
  return group(f.name, [group(`${f.name} walls`, [...walls, ...skins, ...bands]), group(`${f.name} shell`, shell), group(`${f.name} fittings`, deco), group(`${f.name} furniture`, furniture)]);
}
