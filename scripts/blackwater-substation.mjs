// Blackwater's substation (HB-2, M2), used by gen-blackwater.mjs: the user's Port build
// (blackwater-substation-build.json) stood where the approved plan (blackwater-substation-plan.mjs) puts it. The
// control house comes whole, inside and out; the compound's pieces come from the build too, each
// moved from its place there to its place on the plan. What's new is what the trim needs: the wall
// and fence runs on their panels' 3 m, the ground, the pylon and its wires.
//
// - Left out: loot and quest markers (set for the whole map: blackwater-loot.mjs), the trapdoor with its
//   ladder and rail, the tunnel, the dig, the roller gate and its switch.
// - substation(): everything in the build's own frame, turned half round by the group it goes in
//   (FRAME). substationLine(): the pylon and wires, in map coordinates. y 0 is the ground.
import { readFileSync } from 'node:fs';
import { BUNDS, HUB_GAP, PLANT, PLATFORM, PYLON } from './blackwater-substation-plan.mjs';
import { PYLON_TIPS, STEPS } from './blackwater-substation-kit.mjs';
import { along, box, drawn, group, prefab, r2 } from './mapkit/nodes.mjs';
import { lib, loadPrefabs } from './mapkit/sim.mjs';
import { withHouseOutside } from './blackwater-substation-exterior.mjs';

/** The build's frame on the map: x is FRAME.x less its x, z is FRAME.z less its z. */
export const FRAME = { x: 345, z: 58, yaw: 180 };
const PREFABS = loadPrefabs();
const GROUND = 0.05;
const C = { asphalt: '#4a4b4d', concrete: '#8c877c', post: '#9d998f', wall: '#b3ada2', cap: '#9a958b', steel: '#6a6e72', wire: '#2f3336' };

const doc = JSON.parse(readFileSync(new URL('./blackwater-substation-build.json', import.meta.url)));
/** A piece as Blackwater takes it: no loot, key or switch on it, no quest markers. */
function bare(n) {
  if (n.type === 'questMarker' || n.type === 'lootSpawn' || n.prefab === 'elevator-power-switch') return [];
  const { loot, lootTable, key, switch: _, ...rest } = n;
  if (n.name === 'Store door') Object.assign(rest, { name: 'Parts shed', yaw: 90 }); // storage, never a shop (the user's call); the build's stood across its opening
  if (n.name === 'Substation key room') rest.key = 'blackwater-substation-key';
  return [{ ...rest, ...(n.nodes && { nodes: n.nodes.flatMap(bare) }) }];
}
const BUILD = (doc.nodes ?? doc).flatMap(bare);
const raw = (doc.nodes ?? doc);
const part = (name) => BUILD.find((g) => g.name === name);
const bounds = (nodes, tall = 0.4) => {
  const r = [1e9, 1e9, -1e9, -1e9];
  for (const b of lib.compileNodes(nodes, PREFABS).boxes) {
    if (b.y + b.hy < tall) continue;
    const c = Math.abs(Math.cos(b.yaw)), s = Math.abs(Math.sin(b.yaw)), w = b.hx * c + b.hz * s, d = b.hx * s + b.hz * c;
    r[0] = Math.min(r[0], b.x - w); r[1] = Math.min(r[1], b.z - d); r[2] = Math.max(r[2], b.x + w); r[3] = Math.max(r[3], b.z + d);
  }
  return r;
};
const r3 = (n) => Math.round(n * 1000) / 1000;
const shift = (n, [dx, dz]) => ({ ...n, pos: [r3(n.pos[0] + dx), n.pos[1], r3(n.pos[2] + dz)] });
/** How far a piece moves in the build's frame, for its middle to stand at the plan rect's. */
const move = (nodes, [x0, z0, x1, z1]) => { const b = bounds(nodes); return [FRAME.x - (x0 + x1) / 2 - (b[0] + b[2]) / 2, FRAME.z - (z0 + z1) / 2 - (b[1] + b[3]) / 2]; };

/** The control house, its trapdoor's hole closed over: the floor's own two layers, across it. */
function house() {
  const h = structuredClone(part('control house')), shell = h.nodes.find((g) => g.name === 'house shell');
  const over = (n) => n.type === 'box' && n.pos[2] === 7.6 && n.pos[0] < -24;
  const layers = shell.nodes.filter(over).map((n) => ({ ...n, pos: [-23.5, n.pos[1], 7.6], size: [1.2, n.size[1], 1.2] }));
  const rail = (n) => n.type === 'box' && n.size[1] === 1.1 && n.pos[2] === 6.88;
  if (layers.length !== 2 || shell.nodes.filter(rail).length !== 1) throw new Error('blackwater-substation: the trapdoor in blackwater-substation-build.json has changed');
  shell.nodes = [...shell.nodes.filter((n) => !rail(n)), ...layers];
  // two of its pieces a few centimeters into another: a coat over the lockers, a plant in the wall
  const nudge = (g, name, from, to) => { const n = h.nodes.find((q) => q.name === g).nodes.find((q) => q.prefab === name && Math.abs(q.pos[0] - from[0]) < 0.02 && Math.abs(q.pos[2] - from[1]) < 0.02); if (!n) throw new Error(`blackwater-substation: no ${name} there now`); n.pos = [to[0], n.pos[1], to[1]]; };
  nudge('desks room', 'lab-coat', [-44.04, -7.4], [-44.04, -8.17]); nudge('desks room', 'wall-hook', [-44.05, -7.8], [-44.05, -8.17]);
  nudge('desk floor', 'potted-plant', [-43.6, -3.4], [-43.5, -3.4]);
  return withHouseOutside([h]);
}

/** The compound's pieces: whole groups, one piece of a group, or a prefab the build hasn't got; a transformer brings its bund. */
function plant() {
  return [...PLANT, { name: 'platform', rect: PLATFORM, from: ['yard platform'] }].map(({ name, rect, from }, k) => {
    const lie = (n) => { const r = bounds([n]), long = r[2] - r[0] > r[3] - r[1]; return long === rect[2] - rect[0] > rect[3] - rect[1] ? n : { ...n, yaw: ((n.yaw ?? 0) + 90) % 360 }; };
    if (typeof from === 'string') { const n = lie(prefab(from, 0, 0, {}, GROUND)); return group(`substation ${name} ${k + 1}`, [shift(n, move([n], rect))]); }
    const [g, i] = from;
    const whole = part(g);
    if (i === undefined) return { ...shift(whole, move([whole], rect)), name: `substation ${name}` };
    const src = raw.find((q) => q.name === g).nodes[i], n = lie(bare(src)[0]), by = move([n], rect);
    const bund = name === 'transformer' ? raw.find((q) => q.name === g).nodes.slice(i + 1, i + 5) : [];
    // the box truck is being unloaded: loading steps at its open end, up to its floor (TRUCK_FLOOR above
    // its origin, its doors TRUCK_REAR behind it), since nothing climbs that high and the AI's nav grid less
    const steps = n.prefab === 'openable-truck' ? [truckSteps(n)] : [];
    return group(`substation ${name} ${k + 1}`, [n, ...bund, ...steps].map((q) => shift(q, by)));
  });
}

const [TRUCK_FLOOR, TRUCK_REAR] = [0.7, 6.36];
function truckSteps(truck) {
  const a = ((truck.yaw ?? 0) * Math.PI) / 180, [x, y, z] = truck.pos;
  return { type: 'prefab', prefab: 'truck-steps', pos: [r2(x + TRUCK_REAR * Math.sin(a)), r2(y + TRUCK_FLOOR - STEPS.rise), r2(z + TRUCK_REAR * Math.cos(a))], yaw: ((truck.yaw ?? 0) + 180) % 360 };
}

const run = (from, count) => Array.from({ length: count }, (_, k) => from + 1.5 + 3 * k);
/** The outer wall on its 3 m panels, in the build's frame, with a corner post where it runs half a meter over. */
function wall() {
  const panel = (x, z, yaw, name = 'concrete-wall-panel') => prefab(name, x, z, yaw ? { yaw } : {});
  const [w, e, s, n] = [-48.5, 15, -30, 27];
  const breach = part('compound wall').nodes.filter((q) => ['car', 'concrete-bag'].includes(q.prefab) || (q.type === 'box' && q.pos[0] > 46)).map((q) => shift(q, [-30, 0]));
  const sign = (x, z, yaw) => prefab('high-voltage-sign', x, z, { yaw }, 1.9);
  return [
    ...run(-48, 21).filter((x) => x < -27 || x > -12).map((x) => panel(x, s, 180)),
    ...run(-48, 21).map((x) => panel(x, n, 0, x === -10.5 ? 'concrete-wall-panel-holed' : undefined)),
    ...run(s, 19).filter((z) => z !== 19.5).map((z) => panel(w, z, -90)),
    ...run(s, 19).filter((z) => Math.abs(z) > 3).map((z) => panel(e, z, 90)),
    ...[s, n].flatMap((z) => [box(-48.35, z - 0.09, -48.15, z + 0.09, 0.1, 2.4, C.wall), drawn(-48.35, z - 0.12, -48.15, z + 0.12, 2.4, 2.46, C.cap)]),
    ...breach,
    ...[-34.5, -7.5, 7.5].map((x) => sign(x, -30.1, 180)), ...[-13.5, 7.5].map((z) => sign(-48.6, z, -90)), ...[-19.5, 10.5, 22.5].map((z) => sign(15.1, z, 90)),
    // the way in on foot: two posts, the leaf standing open against the wall outside
    ...[17.92, 21.08].map((z) => box(w - 0.08, z - 0.08, w + 0.08, z + 0.08, 0, 2.6, C.steel)),
    prefab('palisade-fence', w - 0.35, 23, { yaw: 90 }),
    ...[[2.6, 25.4, 45], [-46.9, 25.4, -45], [-46.9, -28.4, -135]].map(([x, z, yaw]) => prefab('flood-light', x, z, { yaw }, GROUND)),
  ];
}

/** The concrete fence between the parts, in the build's frame, a post at each free end. */
function fence() {
  const panel = (x, z, yaw) => prefab('concrete-panel-fence', x, z, yaw ? { yaw } : {});
  const post = (x, z) => box(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 2.6, C.post);
  const sign = (x, z, yaw) => prefab('high-voltage-sign', x, z, { yaw }, 1.6);
  return [
    ...run(-7.5, 8).flatMap((z) => [...(z === FRAME.z - HUB_GAP ? [] : [panel(-20, z, 90)]), panel(-2, z, 90)]), ...run(-20, 4).map((x) => panel(x, -7.5)), ...run(-2, 3).map((x) => panel(x, -7.5)),
    post(-8, -7.5), post(7, -7.5), post(-2, 16.5), ...[-1.5, 1.5].map((o) => post(-20, FRAME.z - HUB_GAP + o)), // and either side of the way from the hub to the house
    sign(-20.17, -2, -90), sign(-10, -7.67, 180), sign(-1.83, 7.5, 90), sign(4, -7.67, 180),
    prefab('cctv-column', -19.4, 15.6, { yaw: -135 }, GROUND), prefab('cctv-column', -2.6, -6.9, { yaw: 45 }, GROUND),
  ];
}

/** `r` less `c`: up to four rects. */
const less = ([x0, z0, x1, z1], [a, b, c, d]) => {
  if (a >= x1 || c <= x0 || b >= z1 || d <= z0) return [[x0, z0, x1, z1]];
  const [m0, m1] = [Math.max(z0, b), Math.min(z1, d)];
  return [[x0, z0, x1, b], [x0, d, x1, z1], [x0, m0, a, m1], [c, m0, x1, m1]].filter(([p, q, r, s]) => r - p > 0.01 && s - q > 0.01);
};
/** Where the main gate's apron meets the road, at its east side and its west (this file's z runs north). */
const APRON_END = [-37.6, -42.8];
/** The ground: asphalt where trucks go, concrete elsewhere, cut round every floor that lies on it. */
function ground(floors) {
  const slab = (r, color) => floors.reduce((left, c) => left.flatMap((q) => less(q, c)), [r]).map((q) => box(...q, 0, GROUND, color));
  const [w, e, s, n] = [-48.35, 14.85, -29.85, 26.85];
  return [
    ...slab([w, s, e, -7.5], C.asphalt), ...slab([9, -7.5, e, n], C.asphalt), ...slab([w, -7.5, 9, n], C.concrete),
    // the apron, from under the booms right up to the road: the road runs aslant there, so its end does too
    box(-27, APRON_END[0], -12, s, 0, GROUND, C.asphalt),
    { type: 'hull', pos: [-19.5, 0, APRON_END[0]], points: [[-7.5, 0], [7.5, 0], [7.5, APRON_END[1] - APRON_END[0]]].flatMap(([x, z]) => [[x, 0, r3(z)], [x, GROUND, r3(z)]]), color: C.asphalt },
  ];
}
/** Every floor lying on the ground, from the pieces themselves. */
function floorsOf(nodes) {
  return lib.compileNodes(nodes, PREFABS).boxes.filter((b) => b.collide !== false && b.y - b.hy < 0.04 && b.y - b.hy > -0.1 && b.hx > 0.55 && b.hz > 0.55 && b.y + b.hy < 1.3 && b.y + b.hy > 0.07).map((b) => {
    const turned = Math.abs(Math.sin(b.yaw)) > 0.5, [w, d] = turned ? [b.hz, b.hx] : [b.hx, b.hz];
    return [b.x - w, b.z - d, b.x + w, b.z + d].map(r3);
  });
}

export function substation() {
  const built = [...house(), ...plant()];
  const gates = part('gates');
  return [...built, { ...gates, name: 'substation gate' }, group('substation wall', wall()), group('substation fence', fence()), group('substation ground', ground(floorsOf(built)))];
}

/** The pylon, the gantry, and the wires: in from over the woods, across the road, down to each transformer. */
export function substationLine() {
  const YAW = 45, a = (YAW * Math.PI) / 180, [px, pz] = PYLON, GX = 335.25, BEAM = 7.2;
  const tips = PYLON_TIPS.map(([x, y]) => [px + x * Math.cos(a), y, pz - x * Math.sin(a)]);
  const wire = (p, q, sag) => { const m = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t]; return [0, 1, 2, 3].map((k) => along(m(k / 4), m((k + 1) / 4), 0.05, 0.05, C.wire, { collide: false })); };
  const ends = BUNDS.flatMap(([, z0, , z1]) => [-1.4, 0, 1.4].map((o) => (z0 + z1) / 2 + o));
  // a tip to each phase, north to north, so no two cross
  const order = [...tips].sort((p, q) => p[2] - q[2]);
  return [
    prefab('transmission-pylon', px, pz, { yaw: YAW }), prefab('substation-gantry', GX, 53.9, { yaw: 90 }, GROUND),
    group('substation wires', order.flatMap((t, k) => [...wire(t, [GX, BEAM, ends[k]], 0.9), ...wire([t[0], t[1], t[2]], [t[0], t[1] + 6, -70], 2), along([GX, BEAM, ends[k]], [342, 3, ends[k]], 0.04, 0.04, C.wire, { collide: false })])),
  ];
}
/** The floors' outlines on the map, for whatever keeps off buildings. */
export const SUB_RECT = [329.8, 30.8, 394, 88.2];
