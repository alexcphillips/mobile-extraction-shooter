// Calder's laundromat (CA-9), built for scripts/gen-calder.mjs from the plan the user approved
// (scripts/calder-laundromat-plan.mjs): a coin laundry the army turned into the evacuation's
// decontamination point. Evacuees came in off the street to the intake desk, undressed in the
// strip room, walked the shower line and came out on the clean side; what they carried was
// bagged and tagged in the belongings hall behind. Its loot is that: their jackets, their
// tagged bags in two canvas bays, the better bags in a locked plywood booth, and a locked
// quarantine booth with a long-shot roll; the crew's post up front; a small sampling room
// with no medical loot (the user's call). Three ways in: the street front, the back yard and
// a side door from the crew post into the passage by the grocery. Two loops through it, so the
// resident scav never patrols into a dead end. The street floor of a tall building; the rest
// of it is a sealed mass (calder-blocks). No loot here (scripts/calder-loot.mjs). Map meters.
import { DECON_KEY } from './calder-loot.mjs';
import { tower } from './calder-blocks.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const C = {
  wall: '#86a0b0',
  trim: '#4a6070',
  inside: '#d9dedf',
  floor: '#b4bcc0', // the laundry's tiles
  wet: '#8f989c', // the decon side's sealed concrete
  sign: '#f0ece0',
  glass: '#c2cdc8',
  army: '#565f48',
  stencil: '#2f3a2a',
  plywood: '#b8975e',
  'plywood-dark': '#8f7346',
  hazard: '#d8b92c',
  black: '#26282a',
  ceiling: '#d5d2c8',
};

export const FOOT = [130, 34, 148, 66];
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const CEILING = 3.8;
const ROOF = 0.35;

/** The rooms, from the plan. */
export const R = {
  hall: [130, 52, 141, 66],
  crew: [141, 52, 148, 66],
  strip: [130, 44, 137, 52],
  showers: [130, 34, 137, 44],
  clean: [137, 34, 148, 38],
  belongings: [137, 38, 148, 46],
  sampling: [137, 46, 143, 52],
  utility: [143, 46, 148, 52],
};
/** The plywood booths in the belongings hall: C (the better bags) and D (quarantine), both locked. */
export const BOOTH_C = [140.6, 43, 143.4, 46];
export const BOOTH_D = [145.2, 42.4, 148, 46];

/** `p`: its place in scripts/calder-plan.mjs; `street`: the block slab's top. */
export function laundromat(p, street) {
  const F = street;
  const CEIL = F + CEILING;
  const id = (s) => `laundromat-${s}`;
  const op = (axis, c, at, w, y = F, h = 2.4, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const door = (axis, c, at, w = 1.2, extra = {}) =>
    op(axis, c, at, w, F, 2.2, { door: { color: C.trim, ...extra } });
  const win = (axis, c, at, w, y = F + 1.05, h = 1.7) => op(axis, c, at, w, y, h, { glass: C.glass });

  // ------------------------------------------------------------ walls
  const spaces = Object.values(R).map((r) => ({ r, yb: F, yt: CEIL }));
  const walls = roomWalls({
    rooms: spaces,
    openings: [
      // ways in: the street front, the back yard, the crew post's side door
      op('x', 66, 136, 2.4, F, 2.6),
      door('z', 148, 60, 1.4),
      door('x', 34, 144, 1.6),
      // the shop front's glass, either side of the door, and the crew post's street window
      win('x', 66, 132.4, 2.6, F + 0.6, 2.1),
      win('x', 66, 139.2, 2, F + 0.6, 2.1),
      win('x', 66, 144.6, 2.4),
      // high frosted lights on the shower line and the clean side, out of reach
      win('x', 34, 132.5, 1.6, F + 2.2, 0.6),
      win('x', 34, 140.5, 1.6, F + 2.2, 0.6),
      // inside: the intake hall to the crew post, the strip room and sampling
      op('z', 141, 58, 1.6),
      op('x', 52, 133.5, 1.6),
      door('x', 52, 140, 1.2),
      // the strip room into the shower line, off the hall door's line
      op('x', 44, 135.6, 1.4),
      // the shower line out to the clean side
      op('z', 137, 35.5, 1.4),
      // the clean side into the belongings hall, its line stopped by quarantine
      op('x', 38, 146.6, 1.4),
      // the belongings hall to sampling and to the utility room
      door('x', 46, 138.4, 1.2),
      door('x', 46, 144.3, 1.2),
      // the utility room to the crew post, off the utility door's line
      door('x', 52, 145.8, 1.2),
    ],
    inside: C.inside,
    outside: C.wall,
  }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  // the booths: plywood to the ceiling, their own two sides (the hall's walls are the rest)
  const booth = (r, name, opening, keep) =>
    roomWalls({
      rooms: [{ r, yb: F, yt: CEIL }],
      openings: [opening],
      inside: C.plywood,
      outside: C.plywood,
    })
      .filter(keep)
      .map((n, k) => ({ id: id(`${name}-${k + 1}`), ...n }));
  const near = (a, b) => Math.abs(a - b) < 0.01;
  const booths = [
    ...booth(
      BOOTH_C,
      'booth-c',
      door('x', 43, 142, 1, { color: C['plywood-dark'], name: 'Booth C', key: DECON_KEY }),
      (n) => near(n.pos[2], 43) || near(n.pos[0], 140.6) || near(n.pos[0], 143.4),
    ),
    ...booth(
      BOOTH_D,
      'booth-d',
      door('z', 145.2, 44.2, 1, { color: C['plywood-dark'], name: 'Quarantine', key: DECON_KEY }),
      (n) => near(n.pos[2], 42.4) || near(n.pos[0], 145.2),
    ),
  ];
  const trims = wallTrims({ walls, spaces, ground: F, id: id('trim'), trim: C.trim });

  // ------------------------------------------------------------ floors, ceiling, roof
  const decon = [R.strip, R.showers, R.clean, R.belongings, R.sampling, R.utility];
  const floors = [
    drawn(...out(R.hall, -0.1), F, F + 0.04, C.floor, { id: id('floor-hall') }),
    drawn(...out(R.crew, -0.1), F, F + 0.04, C.floor, { id: id('floor-crew') }),
    ...union(decon.map((r) => out(r, -0.1)), [], F, F + 0.04, C.wet, { collide: false }).map(
      (n, k) => ({ id: id(`floor-${k + 1}`), ...n }),
    ),
    drawn(...out(FOOT, -0.1), CEIL - 0.04, CEIL, C.ceiling, { id: id('ceiling') }),
    box(...out(FOOT, 0.1), CEIL, CEIL + ROOF, C.trim, { id: id('roof') }),
  ];

  // ------------------------------------------------------------ the army's marks inside
  // stenciled on the walls the way evacuees walked: which room is which, in the army's paint
  const marks = [];
  const stencil = (text, at, outDir, cell = 0.06, color = C.stencil) =>
    paint(text, { at, out: outDir, cell, color }).forEach((n) =>
      marks.push({ id: id(`mark-${marks.length + 1}`), ...n }),
    );
  stencil('DECON', [135.8, F + 2.75, 51.9], [0, -1]);
  stencil('STRIP', [133.5, F + 2.75, 44.1], [0, 1]);
  stencil('SHOWER', [133.6, F + 2.75, 34.1], [0, 1]);
  stencil('CLEAN SIDE', [142.5, F + 2.75, 37.9], [0, -1]);
  stencil('BAY A', [138.85, F + 2.6, 38.1], [0, 1], 0.05);
  stencil('BAY B', [142.05, F + 2.6, 38.1], [0, 1], 0.05);
  stencil('C', [142, F + 2.55, 42.9], [0, -1], 0.08);
  stencil('QUARANTINE', [146.6, F + 2.55, 42.3], [0, -1], 0.05, C.black);
  // the hazard stripes across quarantine's front, at waist height
  for (let x = 145.35, k = 0; x < 147.9; x += 0.3, k++)
    marks.push(
      drawn(x, 42.27, x + 0.15, 42.29, F + 0.9, F + 1.1, k % 2 ? C.black : C.hazard, {
        id: id(`hazard-${k + 1}`),
      }),
    );

  // ------------------------------------------------------------ furniture (no loot: calder-loot)
  const furniture = [];
  let fn = 0;
  const put = (name, x, z, yaw = 0, y = F, extra = {}) =>
    furniture.push(
      prefab(name, x, z, { id: id(`f${++fn}-${name}`), ...(yaw ? { yaw } : {}), ...extra }, y),
    );
  // the intake hall: the washers down the west wall, back-to-back dryers as the island the
  // front door looks at, folding tables, the coin changer, the army's intake desk across the
  // hall's back with the queue's posts in front of it
  for (const z of [55, 57.3, 59.6, 61.9]) put('washer-row', 130.6, z, 90);
  put('dryer-bank', 136.05, 59, 0);
  put('dryer-bank', 136.05, 59.95, 180);
  put('folding-table', 139.6, 62.6, 90);
  put('folding-table', 132.6, 64.9);
  put('laundry-cart', 138.6, 57.4, 20);
  put('coin-changer', 140.9, 63.6, -90);
  put('intake-desk', 136.5, 53.2, 180);
  put('vending-machine', 140.5, 54.5, -90);
  // the crew post: the radio by the street window, cots and a jacket rail along the east wall,
  // the racks and footlockers by the hall door, sandbags inside the side door
  put('field-radio-desk', 144.6, 65.2, 180);
  put('army-cot', 147.35, 54.4);
  put('army-cot', 144.1, 54.4);
  put('jacket-rail-army', 147.6, 57.6, -90);
  put('metal-shelving', 141.35, 53.2, 90);
  put('ammo-can-stack', 142, 62.2, 90);
  put('notice-board', 141.12, 64.4, 90, F + 1.2);
  put('sandbag-wall', 146.3, 62, 0);
  // the strip room: the evacuees' jackets on rails down the west wall, benches, bins
  put('jacket-rail', 130.6, 46.4, 90);
  put('jacket-rail', 130.6, 49.2, 90);
  put('changing-bench', 133.9, 48.4, 90);
  put('laundry-cart', 136.1, 50.6, 0);
  put('laundry-cart', 136.1, 46.2, 90);
  // the shower line: in off the strip room, through two stalls, across and out through the third
  put('decon-shower', 135.4, 41.6);
  put('decon-shower', 132.2, 38.6);
  put('decon-shower', 134.2, 35.6, 90);
  // the clean side: towels and clean clothes on shelves, a bench
  put('metal-shelving', 139.2, 34.5);
  put('metal-shelving', 140.6, 34.5);
  put('changing-bench', 142.4, 35.2, 90);
  // the belongings hall: two canvas bays against the north wall, the booths' shelves
  put('canvas-bay', 138.85, 39.6, 0);
  put('canvas-bay', 142.05, 39.6, 0);
  put('belongings-shelf', 142, 45.62, 180);
  put('quarantine-cart', 147, 43.2, -90);
  put('belongings-shelf', 147.62, 45, -90);
  put('laundry-cart', 144.4, 40, 10);
  // sampling: the bench down the west wall, the cooler by the door, swab kits on a shelf
  put('lab-bench', 138.2, 49, 90);
  put('sample-cooler', 142.3, 47, 180);
  put('metal-shelving', 142.65, 50.4, -90);
  // utility: the heater and the pump that feed the showers
  put('water-heater', 147.4, 46.6);
  put('pump-set', 147.4, 49.6, 90);
  put('toolbox', 143.6, 51.4, 15);

  return group('laundromat', [
    group('laundromat-inside', [...walls, ...booths, ...trims, ...floors, ...marks]),
    group('laundromat-furniture', furniture),
    group('laundromat-outside', [...laundromatOutside(F, CEIL + ROOF), ...(tower(p, CEIL + ROOF) ?? [])]),
  ]);
}

/**
 * The street front: the laundry's sign on its fascia and its awning, as it was, with the army's
 * banner hung under the sign and a queue's barrier rails along the sidewalk to the door.
 */
function laundromatOutside(F, top) {
  const id = (s) => `laundromat-ext-${s}`;
  const [x0, , x1, z1] = out(FOOT, 0.1);
  const look = [];
  // the sign's fascia and its letters
  look.push(drawn(134.2, z1, 143.8, z1 + 0.12, F + 2.83, F + 3.53, C.trim, { id: id('fascia') }));
  paint('LAUNDRY', { at: [139, F + 2.95, z1 + 0.12], out: [0, 1], cell: 0.1, color: C.sign }).forEach(
    (n, k) => look.push({ id: id(`sign-${k + 1}`), ...n }),
  );
  // the army's banner over the door, under the fascia, and its letters
  look.push(drawn(134.6, z1 + 0.13, 137.4, z1 + 0.15, F + 2.62, F + 2.8, C.army, { id: id('banner') }));
  paint('DECON', { at: [136, F + 2.65, z1 + 0.15], out: [0, 1], cell: 0.025, color: C.sign, fine: true }).forEach(
    (n, k) => look.push({ id: id(`banner-${k + 1}`), ...n }),
  );
  // the awning along the front's west half
  look.push(box(x0 + 0.9, z1 + 0.12, 141, z1 + 1.5, F + 2.82, F + 2.9, C.sign, { id: id('awning') }));
  // the queue's rails out from the door, two lines of posts that turn people in
  for (const [k, [ax, bx]] of [
    [133.6, 133.6],
    [138.4, 138.4],
  ].entries()) {
    for (const [j, z] of [z1 + 0.6, z1 + 1.8, z1 + 3].entries())
      look.push(box(ax - 0.04, z - 0.04, ax + 0.04, z + 0.04, F, F + 0.95, C.black, { id: id(`post-${k}-${j}`) }));
    look.push(drawn(bx - 0.02, z1 + 0.6, bx + 0.02, z1 + 3, F + 0.85, F + 0.9, C.hazard, { id: id(`tape-${k}`) }));
  }
  // a corner pier each side of the front, from the sidewalk to the roof
  for (const [k, x] of [x0, x1 - 0.3].entries())
    look.push(box(x, z1 - 0.3, x + 0.3, z1 + 0.05, F, top, C.trim, { id: id(`pier-${k + 1}`) }));
  return look;
}
