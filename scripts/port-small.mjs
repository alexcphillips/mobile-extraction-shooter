// The Port's small buildings (the user's call: small POIs and enterable non-POI buildings,
// all on structures the image shows), used by gen-port.mjs. Each is built in its own frame
// (x along its length, z across it, origin at its middle on the ground) and turned to the
// image's angle there:
//
// - Small POIs: the pilot station on the south pier (an ops room and a rest room, a railed
//   lookout roof up an outside stair, a low perch over the South extraction); the boathouse
//   on the east shore (a boat in its cradle, the slip door open to the water, a workshop
//   corner); the radio hut on the north edge (the radio room and the generator room under
//   an antenna mast).
// - Enterable buildings: the houses (a living room, a kitchen and a bedroom), the crane
//   operator's hut, the shed west of the Main Warehouse (a store of racks behind a roller
//   door), the east shore hut.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { buildingKit } from './mapkit/building.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const win = (C, axis, c, at, w) => ({ axis, c, at, w, y: 1, h: 1.2, glass: C['ship-glass'] });

/** A house, L × D (L ≥ D): the living room west, the kitchen and bedroom east. */
export function house({ C, id, name, L, D, h = 3 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const MX = -hx + L * 0.55; // the living room's east wall
  n.push(
    ...roomWalls({
      floor: '#7d6a52',
      rooms: [
        { r: [-hx, -hz, MX, hz], yb: 0, yt: h },
        { r: [MX, -hz, hx, 0], yb: 0, yt: h },
        { r: [MX, 0, hx, hz], yb: 0, yt: h },
      ],
      openings: [
        { axis: 'x', c: hz, at: -hx + 2, w: 1.1, y: 0, h: 2.1, door: doorOf(C, `${name} front`) },
        { axis: 'x', c: -hz, at: hx - 1.5, w: 1, y: 0, h: 2.1, door: doorOf(C, `${name} back`) },
        { axis: 'z', c: MX, at: -hz / 2, w: 1, y: 0, h: 2.1 },
        { axis: 'z', c: MX, at: hz / 2, w: 1, y: 0, h: 2.1, door: doorOf(C, `${name} bedroom`) },
        win(C, 'x', hz, (MX - hx) / 2 + 1, 2),
        win(C, 'x', -hz, (-hx + MX) / 2, 2),
        win(C, 'z', -hx, 0, 2),
        win(C, 'x', hz, (MX + hx) / 2, 1.6),
        win(C, 'z', hx, -hz / 2, 1.4),
      ],
      inside: C['ship-inside'],
      outside: C.house,
    }),
  );
  n.push(
    ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['red-roof'])),
  );
  n.push(prefab('couch', (-hx + MX) / 2, -hz + 0.9, { id: `${id}-couch` }));
  n.push(prefab('coffee-table', (-hx + MX) / 2, -hz + 2.4, { id: `${id}-coffee-table` }));
  n.push(prefab('table-and-chairs', (-hx + MX) / 2, hz - 2.2, { id: `${id}-table` }));
  n.push(prefab('kitchen-run', (MX + hx) / 2, -hz + 0.4, { id: `${id}-kitchen` }));
  n.push(prefab('bed-double', hx - 1.4, hz / 2 + 0.2, { id: `${id}-bed`, yaw: -90 }));
  return n;
}

/** A hut of one room, L × D: a desk, lockers, a door on +z. */
export function hut({ C, id, name, L, D, h = 3 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  n.push(
    ...roomWalls({
      floor: '#9a958a',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'x', c: hz, at: -hx + 1.8, w: 1.2, y: 0, h: 2.2, door: doorOf(C, name) },
        win(C, 'x', hz, hx - 2.5, 2.5),
        win(C, 'x', -hz, 0, 3),
        win(C, 'z', hx, 0, 2),
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  n.push(ided(`${id}-roof`, box(-hx - 0.2, -hz - 0.2, hx + 0.2, hz + 0.2, h, h + 0.25, C.offices)));
  n.push(prefab('metal-desk', 0, -hz + 1.1, { id: `${id}-desk` }));
  n.push(prefab('locker-bank', -hx + 0.6, -hz / 2, { id: `${id}-lockers`, yaw: 90 }));
  n.push(prefab('metal-shelving', hx - 0.6, hz / 2, { id: `${id}-shelf`, yaw: -90 }));
  return n;
}

/**
 * The boatman's cabin by the boat jetty (the user's call), L × D: a log cabin. The main room
 * at −x (a kitchen, a table, the rug) with the front door in its gable end, under the roof
 * carried out over a porch on posts; the bunk room at +x with the wood stove against the
 * stone chimney and the back door, so it's a way through and never a trap. The floor is a
 * step up; the log ends crossing at the corners, the shutters and the rug are drawn only.
 */
export function cabin({ C, id, name, L = 8, D = 5 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const MX = -hx + 5; // the bunk room's wall
  const FL = 0.3; // the floor, a step up
  const EAVE = FL + 2.5;
  const PORCH = 2; // how far the porch and its roof run out past the front
  const K = {
    log: '#7a5636',
    logEnd: '#9a7048',
    inside: '#9b7a55',
    dark: '#5e4630',
    roof: '#3c4038',
    stone: '#7f7a72',
    shutter: '#4c5f3c',
    boards: '#6e5c48',
  };
  const windows = [
    { side: 1, at: (-hx + MX) / 2, w: 1.6 }, // the main room, over the water
    { side: -1, at: (-hx + MX) / 2 + 0.6, w: 1.6 },
    { side: -1, at: (MX + hx) / 2, w: 1 }, // the bunk room
  ];
  n.push(ided(`${id}-base`, box(-hx - 0.1, -hz - 0.1, hx + 0.1, hz + 0.1, -0.3, FL, K.dark)));
  n.push(
    ided(`${id}-boards`, drawn(-hx + 0.1, -hz + 0.1, hx - 0.1, hz - 0.1, FL, FL + 0.01, K.boards)),
  );
  n.push(
    ...roomWalls({
      rooms: [
        { r: [-hx, -hz, MX, hz], yb: FL, yt: EAVE },
        { r: [MX, -hz, hx, hz], yb: FL, yt: EAVE },
      ],
      openings: [
        { axis: 'z', c: -hx, at: 0.6, w: 1.1, y: FL, h: 2.1, door: doorOf(C, `${name} front`) },
        { axis: 'z', c: MX, at: hz - 1, w: 1, y: FL, h: 2.1, door: doorOf(C, `${name} bunks`) },
        { axis: 'z', c: hx, at: hz - 1.2, w: 1, y: FL, h: 2.1, door: doorOf(C, `${name} back`) },
        ...windows.map(({ side, at, w }) => ({ ...win(C, 'x', side * hz, at, w), y: FL + 1 })),
      ],
      inside: K.inside,
      outside: K.log,
    }),
  );
  // the log ends crossing at the corners, a course each way in turn
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    for (let k = 0; k < 8; k++) {
      const y = FL + 0.05 + k * 0.3;
      const [ox, oz] = [sx * (hx + 0.1), sz * (hz + 0.1)];
      const tag = `${id}-log-${sx < 0 ? 'w' : 'e'}${sz < 0 ? 'n' : 's'}${k + 1}`;
      n.push(
        ided(
          tag,
          k % 2
            ? drawn(
                Math.min(ox, ox + sx * 0.3),
                sz * hz - 0.1,
                Math.max(ox, ox + sx * 0.3),
                sz * hz + 0.1,
                y,
                y + 0.24,
                K.logEnd,
              )
            : drawn(
                sx * hx - 0.1,
                Math.min(oz, oz + sz * 0.3),
                sx * hx + 0.1,
                Math.max(oz, oz + sz * 0.3),
                y,
                y + 0.24,
                K.logEnd,
              ),
        ),
      );
    }
  // shutters either side of each window
  for (const [k, { side, at, w }] of windows.entries())
    for (const [s, x0] of [
      ['a', at - w / 2 - 0.5],
      ['b', at + w / 2 + 0.05],
    ]) {
      const z = side * (hz + 0.1);
      n.push(
        ided(
          `${id}-shutter-${k + 1}${s}`,
          drawn(
            x0,
            Math.min(z, z + side * 0.04),
            x0 + 0.45,
            Math.max(z, z + side * 0.04),
            FL + 1,
            FL + 2.2,
            K.shutter,
          ),
        ),
      );
    }
  // the roof, carried out over the porch
  const { roof } = buildingKit({ C: {} });
  const rf = roof(`${id}-roof`, -hx - PORCH, hx, -hz - 0.1, hz + 0.1, EAVE, 35, {
    roof: K.roof,
    gable: K.log,
  });
  n.push(...rf.nodes);
  // the porch: a deck level with the floor, two posts at its front corners
  n.push(ided(`${id}-porch`, box(-hx - PORCH, -hz - 0.1, -hx - 0.1, hz + 0.1, -0.3, FL, K.boards)));
  for (const [k, z] of [
    [1, -hz + 0.05],
    [2, hz - 0.2],
  ])
    n.push(
      ided(
        `${id}-post-${k}`,
        box(-hx - PORCH + 0.1, z, -hx - PORCH + 0.25, z + 0.15, FL, EAVE - 0.1, K.dark),
      ),
    );
  n.push(prefab('wooden-chair', -hx - 1, hz - 0.7, { id: `${id}-porch-chair`, yaw: 90 }, FL));
  // the stone chimney on the back gable: wide below the eaves, its stack clear of the roof
  n.push(ided(`${id}-chimney`, box(hx + 0.1, -0.55, hx + 0.9, 0.55, 0, EAVE - 0.1, K.stone)));
  n.push(
    ided(
      `${id}-chimney-stack`,
      box(hx + 0.35, -0.4, hx + 0.9, 0.4, EAVE - 0.1, rf.ridge + 0.6, K.stone),
    ),
  );
  // the firewood stacked under the bunk room's window
  n.push(ided(`${id}-firewood`, box(MX + 0.6, -hz - 0.8, hx - 0.3, -hz - 0.1, 0, 1.1, K.dark)));
  n.push(
    ided(
      `${id}-firewood-ends`,
      drawn(MX + 0.6, -hz - 0.82, hx - 0.3, -hz - 0.8, 0.05, 1.05, K.logEnd),
    ),
  );
  // inside: the main room
  n.push(prefab('kitchen-run', (-hx + MX) / 2, -hz + 0.4, { id: `${id}-kitchen` }, FL));
  n.push(ided(`${id}-rug`, drawn(-2.7, -0.2, -0.3, 1.9, FL + 0.01, FL + 0.02, '#7a3b2e')));
  n.push(prefab('wooden-table', -1.5, 0.9, { id: `${id}-table` }, FL));
  n.push(prefab('wooden-chair', -2.4, 0.9, { id: `${id}-chair-1`, yaw: -90 }, FL));
  n.push(prefab('wooden-chair', -0.6, 0.9, { id: `${id}-chair-2`, yaw: 90 }, FL));
  // the bunk room: the stove against the chimney, its flue up into the roof
  n.push(prefab('bunk-bed', (MX + hx) / 2 - 0.2, -hz + 0.65, { id: `${id}-bunk`, yaw: 90 }, FL));
  n.push(prefab('footlocker', (MX + hx) / 2 - 0.2, -0.9, { id: `${id}-footlocker` }, FL));
  n.push(ided(`${id}-stove`, box(hx - 0.75, -0.3, hx - 0.15, 0.3, FL, FL + 0.8, '#2f2f30')));
  n.push(
    ided(`${id}-flue`, drawn(hx - 0.52, -0.08, hx - 0.38, 0.08, FL + 0.8, EAVE - 0.1, '#2f2f30')),
  );
  return n;
}

/** The shed west of the Main Warehouse, L × D: racks behind a roller door on −z. */
export function rackShed({ C, id, L, D, h = 5 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'x', c: -hz, at: -hx + 5, w: 4, y: 0, h: 3.8 },
        { axis: 'x', c: -hz, at: hx - 3, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Rack shed') },
        { axis: 'z', c: hx, at: 0, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Rack shed end') },
      ],
      inside: C['ship-inside'],
      outside: C.offices,
    }),
  );
  n.push(ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C.offices)));
  const racks = ['warehouse-rack-stocked-6', 'warehouse-rack', 'warehouse-rack-stocked-3'];
  for (let k = 0; k < 6; k++)
    n.push(
      prefab(racks[k % 3], -hx + 6 + k * 2.8, hz - 0.8, { id: `${id}-rack-${k + 1}`, yaw: 180 }),
    );
  n.push(prefab('forklift', hx - 5, -1, { id: `${id}-forklift`, yaw: 90 }));
  return n;
}

/** The pilot station on the south pier: two rooms, a lookout roof up an outside stair. */
export function pilotStation({ C }) {
  const n = [];
  const [hx, hz] = [6.5, 4.5];
  const h = 3; // the lookout's floor under 3.3 m, so its rail-less stair side is a free drop
  n.push(
    ...roomWalls({
      floor: '#9a958a',
      rooms: [
        { r: [-hx, -hz, 1.5, hz], yb: 0, yt: h }, // ops room
        { r: [1.5, -hz, hx, hz], yb: 0, yt: h }, // rest room
      ],
      openings: [
        { axis: 'x', c: -hz, at: -4, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Pilot station') },
        { axis: 'z', c: 1.5, at: 2, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Pilot rest room') },
        { axis: 'x', c: hz, at: -2.5, w: 4, y: 0.9, h: 1.4, glass: C['ship-glass'] },
        { axis: 'z', c: -hx, at: 0, w: 3, y: 0.9, h: 1.4, glass: C['ship-glass'] },
        win(C, 'x', hz, 4, 2),
        win(C, 'z', hx, -1, 2),
      ],
      inside: C.offices,
      outside: C.superstructure,
    }),
  );
  // the lookout: the roof railed round, the stair up the east end (rising north)
  n.push(ided('pilot-roof', box(-hx - 0.2, -hz - 0.2, hx + 0.2, hz + 0.2, h, h + 0.25, C.deck)));
  const top = h + 0.25;
  const rail = (k, x0, z0, x1, z1) =>
    n.push(ided(`pilot-lookout-rail-${k}`, box(x0, z0, x1, z1, top, top + 1.1, C.crane)));
  rail('s', -hx - 0.2, hz + 0.1, hx + 0.2, hz + 0.2);
  rail('w', -hx - 0.2, -hz - 0.2, -hx - 0.1, hz + 0.1);
  rail('n', -hx - 0.1, -hz - 0.2, hx - 2.4, -hz - 0.1);
  rail('e', hx + 0.1, -hz - 0.1, hx + 0.2, hz + 0.1);
  n.push({
    type: 'stairs',
    id: 'pilot-stairs',
    color: C.fence,
    pos: [hx - 1.2, 0, -hz - 3.1],
    size: [2, top, 5.8],
  });
  n.push(ided('pilot-mast', box(-hx + 0.3, hz - 0.6, -hx + 0.5, hz - 0.4, top, top + 4, C.fence)));
  n.push(
    ided(
      'pilot-radar',
      drawn(-hx - 0.6, hz - 0.65, -hx + 1.4, hz - 0.35, top + 4, top + 4.15, C.crane),
    ),
  );
  n.push(prefab('monitor-desk', -2.5, hz - 0.9, { id: 'pilot-desk', yaw: 180 }));
  n.push(prefab('filing-cabinet', -hx + 0.5, -hz + 1.2, { id: 'pilot-files', yaw: 90 }));
  n.push(prefab('bunk-bed', hx - 0.8, hz - 1.2, { id: 'pilot-bunk' }));
  n.push(prefab('table-and-chairs', 4, -2, { id: 'pilot-table' }));
  return n;
}

/** The boathouse on the east shore, L × D: the boat in its cradle, the slip door on +z. */
export function boathouse({ C, L, D, h = 5 }) {
  const n = [];
  const out = [];
  const [hx, hz] = [L / 2, D / 2];
  const OX = hx - 7; // the workshop corner's west wall
  n.push(
    ...roomWalls({
      rooms: [
        { r: [-hx, -hz, OX, hz], yb: 0, yt: h },
        { r: [OX, -hz, hx, hz], yb: 0, yt: h },
      ],
      openings: [
        // every way in is from the land (north): the water side is a quay you can't climb
        { axis: 'x', c: -hz, at: -12, w: 2.4, y: 0, h: 2.6, door: doorOf(C, 'Boathouse north') },
        { axis: 'z', c: OX, at: -2, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Boathouse workshop') },
        {
          axis: 'x',
          c: -hz,
          at: OX + 3.5,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: doorOf(C, 'Boathouse east'),
        },
        win(C, 'x', -hz, 2, 3),
        win(C, 'x', hz, -6, 6),
        win(C, 'z', hx, 0, 2.5),
      ],
      inside: C['ship-inside'],
      outside: C.house,
    }),
  );
  n.push(
    ided('bh-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['shed-dark'])),
  );
  // the boat on its cradle, along x: hull, bow, wheelhouse
  const bx = -6;
  n.push(ided('bh-cradle-1', box(bx - 3, -0.9, bx - 2.6, 0.9, 0, 0.5, C.fence)));
  n.push(ided('bh-cradle-2', box(bx + 2.2, -0.9, bx + 2.6, 0.9, 0, 0.5, C.fence)));
  n.push(ided('bh-hull', box(bx - 4, -1.2, bx + 3, 1.2, 0.5, 1.7, C.hull)));
  n.push(ided('bh-bow', box(bx + 3, -0.8, bx + 4.6, 0.8, 0.7, 1.7, C.hull)));
  n.push(ided('bh-wheelhouse', box(bx - 2.5, -0.9, bx, 0.9, 1.7, 3, C.superstructure)));
  n.push(ided('bh-gunwale', drawn(bx - 4.05, -1.25, bx + 3, 1.25, 1.7, 1.8, C.superstructure)));
  n.push(ided('bh-bench', box(OX + 0.2, hz - 1.1, OX + 4.2, hz - 0.2, 0, 0.95, C.fence)));
  n.push(prefab('tool-chest', hx - 0.6, -hz + 1.5, { id: 'bh-tool-chest', yaw: -90 }));
  n.push(prefab('metal-shelving', OX + 1.5, -hz + 0.5, { id: 'bh-shelf' }));
  n.push(prefab('steel-barrel', -hx + 1, hz - 1, { id: 'bh-drum' }));
  // It stands out over the water (the image's): a deck on piles, its north edge on the land,
  // a step up (0.15 m) so it doesn't lie level with the ground and flicker.
  const DY = 0.15;
  out.push(ided('bh-deck', box(-hx - 1, -hz - 3, hx + 1, hz + 0.6, 0, DY, C.deck)));
  for (const [k, x, z] of [
    [1, -hx, hz + 0.2],
    [2, 0, hz + 0.2],
    [3, hx, hz + 0.2],
    [4, -hx, -hz],
    [5, hx, -hz],
  ])
    out.push(ided(`bh-pile-${k}`, box(x - 0.25, z - 0.25, x + 0.25, z + 0.25, -6.5, 0, C.fence)));
  out.push(group('Boathouse inside', n, { pos: [0, DY, 0] }));
  return out;
}

/** The radio hut on the north edge: the radio and generator rooms, the mast beside them. */
export function radioHut({ C }) {
  const n = [];
  const [hx, hz] = [8, 4.5];
  const h = 3.1;
  n.push(
    ...roomWalls({
      floor: '#9a958a',
      rooms: [
        { r: [-hx, -hz, 2, hz], yb: 0, yt: h },
        { r: [2, -hz, hx, hz], yb: 0, yt: h },
      ],
      openings: [
        { axis: 'x', c: hz, at: -5, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Radio hut') },
        { axis: 'x', c: hz, at: 5, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Generator room') },
        { axis: 'z', c: 2, at: -2, w: 1, y: 0, h: 2.1 },
        win(C, 'x', hz, -1, 2.5),
        win(C, 'z', -hx, 0, 2),
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  n.push(ided('radio-roof', box(-hx - 0.2, -hz - 0.2, hx + 0.2, hz + 0.2, h, h + 0.25, C.offices)));
  n.push(prefab('monitor-desk', -4, -hz + 0.9, { id: 'radio-desk' }));
  n.push(prefab('server-rack', -hx + 0.6, 1.5, { id: 'radio-rack', yaw: 90 }));
  n.push(prefab('electrical-cabinet', 2.4 + 0.3, -hz + 0.5, { id: 'radio-cabinet' }));
  n.push(prefab('bunker-generator', 5, -1, { id: 'radio-generator' }));
  // the mast east of the hut: its legs and lowest band solid, the rest drawn (out of reach)
  const mx = hx + 4;
  for (const [k, dx, dz] of [
    [1, -0.9, -0.9],
    [2, 0.9, -0.9],
    [3, -0.9, 0.9],
    [4, 0.9, 0.9],
  ])
    n.push(
      ided(
        `radio-mast-leg-${k}`,
        box(mx + dx - 0.12, dz - 0.12, mx + dx + 0.12, dz + 0.12, 0, 16, C.fence),
      ),
    );
  for (let k = 1; k <= 5; k++)
    n.push(ided(`radio-mast-band-${k}`, drawn(mx - 1, -1, mx + 1, 1, k * 3, k * 3 + 0.1, C.crane)));
  n.push(ided('radio-mast-dish', drawn(mx - 0.6, 1.02, mx + 0.6, 1.1, 13, 14.2, C.superstructure)));
  return n;
}
