// Blackwater coast guard station's own pieces (HB-2, M1): what its plan (blackwater-coastguard-plan.mjs)
// needs that no other kit has. No loot in them.
//
//   node scripts/blackwater-coastguard-kit.mjs [--dry]
//
// - rescue-helicopter, rescue-helicopter-stripped: the station's helicopter on its wheels, 14 m long
//   along x, nose to +x, its cabin shut; the stripped one is in for repair, its rotor blades off and
//   its engine cover open. Origin the ground under its cabin.
// - fuel-truck: a jet fuel bowser, 7.4 m along x, cab at +x.
// - fire-tender: the pad's crash tender, 7.4 m along x, cab at +x, a foam gun on its roof.
// - radar-mast: the landmark, a lattice tower 24 m tall with a radar dish turning-head and a railed
//   deck on top. Its legs stop you; the bracing is drawn. No ladder: nobody goes up.
// - maintenance-stand: a wheeled work platform with steps, 3.4 m along x.
// - rotor-blade-rack: spare rotor blades on padded trestles, 8 m along x.
// - rescue-litters: basket litters stacked on a low trolley, 2 m along z.
// Writes through mapkit/prefab-writer.mjs.
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const cyl = (x, y, z, radius, height, color, extra = {}) => ({ type: 'cylinder', pos: [x, y, z], radius, height, color, sides: 12, ...extra });
/** A wheel, its axle along z. */
const wheel = (x, z, r, w) => cyl(x, r - w / 2, z, r, w, 'tire', { pitch: 90, sides: 14 });
const hull = (points, color) => ({ type: 'hull', pos: [0, 0, 0], points, color });
/** The eight corners of a block that changes size along x: at each end [x, y0, y1, half width]. */
const taper = (a, b, color) => hull([a, b].flatMap(([x, y0, y1, w]) => [[x, y0, -w], [x, y0, w], [x, y1, -w], [x, y1, w]]), color);

function helicopter(stripped) {
  const n = [
    // cabin, nose, the tail tapering off it
    box(-2.4, -1.15, 2.6, 1.15, 0.6, 2.6, 'white'), taper([2.6, 0.6, 2.6, 1.15], [4.1, 0.75, 1.75, 0.95], 'white'), taper([4.1, 0.75, 1.75, 0.95], [5.1, 0.95, 1.4, 0.5], 'white'),
    taper([-4, 1.5, 2.55, 0.5], [-2.4, 0.6, 2.6, 1.15], 'white'), taper([-8.4, 2, 2.4, 0.16], [-4, 1.5, 2.55, 0.5], 'white'),
    // what stops you and a shot along the nose and tail: a tapered hull is drawn only
    ...[[2.6, 4.1, 0.62, 2.1, 1.02], [4.1, 5.05, 0.8, 1.5, 0.65], [-3.2, -2.4, 0.9, 2.55, 0.85], [-4, -3.2, 1.35, 2.5, 0.58], [-5.8, -4, 1.62, 2.5, 0.42], [-8.4, -5.8, 1.85, 2.42, 0.26], [-9, -7.9, 2, 3.8, 0.1]].map(([a, b, y0, y1, w]) => box(a, -w, b, w, y0, y1, 'white', { invisible: true, stopsShots: true })),
    // fin and tail plane
    hull([[-8.9, 2, -0.08], [-8.9, 2, 0.08], [-7.7, 2, -0.08], [-7.7, 2, 0.08], [-9.2, 3.9, -0.06], [-9.2, 3.9, 0.06], [-8.5, 3.9, -0.06], [-8.5, 3.9, 0.06]], 'stripe'),
    box(-7.7, -1.3, -7, 1.3, 2.2, 2.28, 'white'),
    // the band round the cabin, and the glass
    ...[-1, 1].flatMap((s) => { const at = (a, b, y0, y1, c) => drawn(a, s < 0 ? -1.18 : 1.15, b, s < 0 ? -1.15 : 1.18, y0, y1, c); return [at(-2.4, -1.75, 0.6, 2.6, 'stripe'), at(-1.65, -1.45, 0.6, 2.6, 'trim'), at(-1.1, 0.7, 1.65, 2.35, 'glass'), at(1.3, 2.4, 1.6, 2.4, 'glass'), at(-1.2, -1.16, 0.7, 2.5, 'seam'), at(0.8, 0.84, 0.7, 2.5, 'seam')]; }),
    hull([[2.66, 2.5, -1], [2.66, 2.5, 1], [3.9, 1.82, -0.86], [3.9, 1.82, 0.86], [2.66, 2.58, -1], [2.66, 2.58, 1], [3.95, 1.87, -0.86], [3.95, 1.87, 0.86]], 'glass'),
    // wheels: a pair under the cabin on stub wings, one under the nose
    ...[-1, 1].flatMap((s) => [box(-1.1, s < 0 ? -1.5 : 1.15, -0.55, s < 0 ? -1.15 : 1.5, 0.55, 0.85, 'white'), wheel(-0.83, s * 1.35, 0.33, 0.22)]), wheel(3.2, 0, 0.26, 0.2), box(3.1, -0.05, 3.3, 0.05, 0.3, 0.8, 'dark'),
    // the winch over the starboard door
    box(-0.3, 1.18, 0.5, 1.45, 2.3, 2.6, 'dark'),
  ];
  if (stripped) n.push(box(-2.2, -0.75, 0.2, -0.68, 2.6, 3.3, 'trim', { collide: false }), box(-1.9, -0.45, -0.1, 0.45, 2.6, 3.05, 'dark'), cyl(-0.4, 3.05, 0, 0.16, 0.45, 'metal'));
  else {
    n.push(taper([-2.4, 2.6, 2.9, 0.5], [1.2, 2.6, 2.75, 0.7], 'white'), box(-1.8, -0.7, 0.4, 0.7, 2.6, 3.15, 'trim'), cyl(-0.5, 3.15, 0, 0.12, 0.45, 'metal'), cyl(-0.5, 3.55, 0, 0.32, 0.14, 'dark'));
    for (const a of [20, 110, 200, 290]) { const [u, v] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]; n.push(along([-0.5 + u * 0.3, 3.6, v * 0.3], [-0.5 + u * 5.6, 3.5, v * 5.6], 0.3, 0.05, 'dark', { collide: false })); }
    n.push(...[35, 125].map((a) => { const [u, v] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]; return along([-8.85 - u, 3.4 - v, 0.2], [-8.85 + u, 3.4 + v, 0.2], 0.12, 0.04, 'dark', { collide: false }); }));
  }
  return {
    formatVersion: 3, id: stripped ? 'rescue-helicopter-stripped' : 'rescue-helicopter', name: stripped ? 'Rescue helicopter, stripped' : 'Rescue helicopter', tags: ['military', 'vehicle', 'aircraft'],
    colors: { white: '#dcdedb', stripe: '#c4512f', trim: '#3f5a73', glass: '#2f3f48', seam: '#a9adab', dark: '#33373a', metal: '#8b9195', tire: '#27292b', letters: '#3f5a73' }, nodes: n,
  };
}

function fuelTruck() {
  return {
    formatVersion: 3, id: 'fuel-truck', name: 'Fuel truck', tags: ['vehicle', 'industrial'],
    colors: { cab: '#c7a53a', tank: '#c9cdca', dark: '#33373a', glass: '#2f3f48', tire: '#27292b', metal: '#8b9195', warn: '#b23a2c' },
    nodes: [
      box(-3.7, -0.9, 3.7, 0.9, 0.55, 0.85, 'dark'),
      box(1.7, -1.15, 3.7, 1.15, 0.85, 2.5, 'cab'), drawn(3.7, -1, 3.73, 1, 1.6, 2.3, 'glass'), ...[-1, 1].map((s) => drawn(2.3, s < 0 ? -1.18 : 1.15, 3.4, s < 0 ? -1.15 : 1.18, 1.6, 2.3, 'glass')), drawn(3.7, -0.9, 3.74, 0.9, 0.9, 1.3, 'dark'),
      { type: 'cylinder', pos: [-1.05, -0.55, 0], radius: 1.1, height: 5, color: 'tank', sides: 12, roll: 90 },
      ...[-3.3, -1.05, 1.2].map((x) => drawn(x - 0.06, -1.13, x + 0.06, 1.13, 0.85, 0.95, 'metal')),
      box(-2.6, -0.3, 0.5, 0.3, 2.98, 3.1, 'metal'), // the walkway along the top
      ...[-1, 1].map((s) => box(-1.6, s < 0 ? -1.15 : 0.85, -0.1, s < 0 ? -0.85 : 1.15, 0.6, 1.2, 'metal')), // hose lockers
      ...[-2.8, -1.9, 2.7].flatMap((x) => [-1, 1].map((s) => wheel(x, s * 0.95, 0.46, 0.3))),
      drawn(-3.74, -0.9, -3.7, 0.9, 0.6, 0.8, 'warn'),
    ],
  };
}

function radarMast() {
  const H = 21, half = (y) => 2.1 - (1.2 * y) / H, corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const at = (k, y) => [corner[k % 4][0] * half(y), y, corner[k % 4][1] * half(y)], levels = [0.3, 4.4, 8.5, 12.6, 16.8, H];
  const n = [];
  for (let k = 0; k < 4; k++) {
    const [x, , z] = at(k, 0);
    n.push(box(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0, 0.3, 'foot'), along(at(k, 0.3), at(k, H), 0.22, 0.22, 'steel'));
    for (let i = 1; i < levels.length; i++) n.push(along(at(k, levels[i]), at(k + 1, levels[i]), 0.1, 0.1, 'steel', { collide: false }), along(at(k + (i % 2), levels[i - 1]), at(k + 1 - (i % 2), levels[i]), 0.08, 0.08, 'brace', { collide: false }));
  }
  n.push(box(-1.7, -1.7, 1.7, 1.7, H, H + 0.15, 'dark'), ...[[-1.7, -1.7, 1.7, -1.64], [-1.7, 1.64, 1.7, 1.7], [-1.7, -1.64, -1.64, 1.64], [1.64, -1.64, 1.7, 1.64]].map((r) => drawn(...r, H + 1, H + 1.08, 'steel')), ...corner.map(([x, z]) => drawn(x * 1.67 - 0.03, z * 1.67 - 0.03, x * 1.67 + 0.03, z * 1.67 + 0.03, H + 0.15, H + 1, 'steel')));
  // the turning head and its long curved reflector, and a dish lower down to the radio room
  n.push(cyl(0, H + 0.15, 0, 0.4, 1.5, 'dark'), box(-0.5, -0.4, 0.5, 0.4, H + 1.65, H + 2, 'dark'));
  for (const [x0, x1, z] of [[-3, -1.8, 0.55], [-1.8, -0.6, 0.25], [-0.6, 0.6, 0.12], [0.6, 1.8, 0.25], [1.8, 3, 0.55]]) n.push(drawn(x0, z - 0.16, x1, z + 0.16, H + 2, H + 3.3, 'dish'));
  n.push(cyl(0, 13.2, 1.5, 0.7, 0.3, 'dish', { pitch: 90, collide: false }), cyl(1.2, H + 0.15, -1.2, 0.03, 3, 'steel', { sides: 4, collide: false }), cyl(-1.2, H + 0.15, -1.2, 0.1, 0.3, 'light', { sides: 8, collide: false }));
  return { formatVersion: 3, id: 'radar-mast', name: 'Radar mast', tags: ['military', 'landmark'], colors: { steel: '#c9cdca', brace: '#b9bdba', foot: '#a8a49b', dark: '#4a5056', dish: '#dcdedb', light: '#c23a2a' }, nodes: n };
}

const stand = {
  formatVersion: 3, id: 'maintenance-stand', name: 'Maintenance stand', tags: ['industrial', 'workshop'], colors: { deck: '#6a7074', frame: '#c7a53a', tire: '#27292b' },
  nodes: [
    box(-1.7, -0.4, 0.7, 0.4, 0.95, 1.05, 'deck'), ...[-1.65, 0.6].flatMap((x) => [-0.36, 0.3].map((z) => box(x, z, x + 0.06, z + 0.06, 0.12, 0.95, 'frame'))),
    box(0.7, -0.4, 1.03, 0.4, 0, 0.72, 'frame'), box(1.03, -0.4, 1.36, 0.4, 0, 0.48, 'frame'), box(1.36, -0.4, 1.7, 0.4, 0, 0.24, 'frame'),
    ...[-1.62, 0.63].flatMap((x) => [-0.33, 0.33].map((z) => cyl(x, 0, z, 0.08, 0.12, 'tire', { sides: 8 }))),
    ...[-1.66, -0.5, 0.64].map((x) => drawn(x, -0.4, x + 0.05, -0.35, 1.05, 2, 'frame')), drawn(-1.66, -0.4, 0.69, -0.35, 1.95, 2.02, 'frame'), drawn(-1.66, -0.4, 0.69, -0.35, 1.5, 1.55, 'frame'),
  ],
};
const blades = {
  formatVersion: 3, id: 'rotor-blade-rack', name: 'Rotor blade rack', tags: ['industrial', 'workshop'], colors: { blade: '#3a3f43', tip: '#c7a53a', frame: '#6a7074', pad: '#8a4a3a' },
  nodes: [
    ...[-2.8, 0, 2.8].flatMap((x) => [box(x - 0.06, -0.35, x + 0.06, 0.35, 0, 0.62, 'frame'), box(x - 0.1, -0.35, x + 0.1, 0.35, 0.62, 0.7, 'pad')]),
    ...[-0.17, 0.17].flatMap((z, k) => [box(-3.9 + k * 0.1, z - 0.14, 3.6 + k * 0.1, z + 0.14, 0.7, 0.78, 'blade'), box(3.6 + k * 0.1, z - 0.14, 3.9 + k * 0.1, z + 0.14, 0.7, 0.78, 'tip')]),
  ],
};
const litters = {
  formatVersion: 3, id: 'rescue-litters', name: 'Rescue litters', tags: ['medical', 'industrial'], colors: { tray: '#c4512f', pad: '#3f5a73', frame: '#6a7074', tire: '#27292b' },
  nodes: [
    box(-0.35, -0.95, 0.35, 0.95, 0.16, 0.24, 'frame'), ...[-0.28, 0.28].flatMap((x) => [-0.8, 0.8].map((z) => cyl(x, 0, z, 0.07, 0.16, 'tire', { sides: 8 }))),
    // three, nested: each a shell with raised sides and ends, the top one with its pad and straps showing
    ...[0.24, 0.44, 0.64].flatMap((y) => [box(-0.3, -0.98, 0.3, 0.98, y, y + 0.08, 'tray'), ...[-1, 1].flatMap((s) => [box(s < 0 ? -0.34 : 0.3, -1, s < 0 ? -0.3 : 0.34, 1, y + 0.02, y + 0.18, 'tray'), box(-0.3, s < 0 ? -1.02 : 0.98, 0.3, s < 0 ? -0.98 : 1.02, y + 0.02, y + 0.18, 'tray')])]),
    box(-0.26, -0.9, 0.26, 0.9, 0.72, 0.77, 'pad'), ...[-0.5, 0.1, 0.6].map((z) => drawn(-0.26, z - 0.03, 0.26, z + 0.03, 0.77, 0.785, 'frame')),
  ],
};
const fireTender = {
  formatVersion: 3, id: 'fire-tender', name: 'Fire tender', tags: ['vehicle', 'military'],
  colors: { body: '#a8382c', band: '#dcdedb', dark: '#33373a', glass: '#2f3f48', tire: '#27292b', metal: '#8b9195', shutter: '#b4b8b8', lamp: '#3c6fa0' },
  nodes: [
    box(-3.7, -0.95, 3.6, 0.95, 0.5, 0.85, 'dark'), box(1.7, -1.2, 3.7, 1.2, 0.85, 2.6, 'body'), box(-3.7, -1.2, 1.5, 1.2, 0.85, 2.75, 'body'), box(1.5, -1.05, 1.7, 1.05, 0.85, 2.4, 'dark'),
    // the cab's glass and bumper, its blue lamps
    drawn(3.7, -1.05, 3.73, 1.05, 1.65, 2.4, 'glass'), box(3.7, -1.15, 3.86, 1.15, 0.5, 0.82, 'metal'), drawn(2.4, -0.9, 2.7, 0.9, 2.6, 2.74, 'lamp'),
    // each side: the door's glass, the band, the pump and hose bays behind their shutters
    ...[-1, 1].flatMap((s) => { const at = (a, b, y0, y1, p, c) => drawn(a, s < 0 ? -1.2 - p : 1.2, b, s < 0 ? -1.2 : 1.2 + p, y0, y1, c); return [at(2.2, 3.4, 1.65, 2.35, 0.03, 'glass'), at(1.7, 3.7, 1.1, 1.35, 0.02, 'band'), at(-3.7, 1.5, 0.95, 1.15, 0.02, 'band'), ...[-3.5, -1.85, -0.2].map((x) => at(x, x + 1.5, 1.3, 2.45, 0.03, 'shutter'))]; }),
    // on the roof: the foam gun on its turret, and a ladder
    cyl(0.7, 2.75, 0, 0.32, 0.2, 'dark'), box(0.45, -0.1, 1.75, 0.1, 2.95, 3.13, 'metal'), ...[-0.95, -0.55].map((z) => drawn(-3.5, z - 0.04, -0.2, z + 0.04, 2.75, 2.87, 'metal')), ...[-3.2, -2.4, -1.6, -0.8].map((x) => drawn(x, -0.91, x + 0.06, -0.59, 2.77, 2.83, 'metal')),
    ...[-2.4, 2.65].flatMap((x) => [-1, 1].map((s) => wheel(x, s * 1.02, 0.52, 0.34))),
  ],
};
await writePrefabs([fireTender, litters, helicopter(false), helicopter(true), fuelTruck(), radarMast(), stand, blades], { by: 'scripts/blackwater-coastguard-kit.mjs', dryRun: process.argv.includes('--dry') });
