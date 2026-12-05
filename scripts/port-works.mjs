// The Port's Maintenance Facility, Storage Sheds and North Checkpoint (roadmap PT-9), used by
// gen-port.mjs. Each building is built in its own frame (x along its length, z across it,
// origin at its middle on the ground) and turned to the image's angle:
//
// - The maintenance garage: a vehicle hall entered off the avenue, an inspection pit, lifts with
//   cars up on them; a range of parts store, office and lockers down its west side under a
//   parts mezzanine with the foreman's office; the compressor room across the alley to the
//   workshop.
// - The maintenance workshop: three bays through from one to the next, each with a big door
//   north to the yard; a lean-to of rooms opening into one another along the south, the
//   control room on its roof (the roof a perch); the dispatch annex in the yard.
// - The oil store (the red roof): a gabled store and storeman's office, a canopied drum bay
//   south, the waste-oil tank in its bund.
// - Storage shed 1: an enclosed store (the image's dark roof) beside an open-sided bay on
//   columns (its light roof). Storage shed 2: an enclosed hall of rack rows with an office.
//   The huts: three small lock-up huts in a row.
// - The checkpoint (map coordinates): a canopy over the lane, a boom barrier, the guard booth,
//   a guardhouse, palisade wings either side.
//
// No loot yet: loot comes last, from the user.
import { buildingKit } from './mapkit/building.mjs';
import { along, box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { FLOOR_TOP, roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });

/**
 * The maintenance garage, L × D (north −z to the long avenue, east +x to the workshop, south
 * to the oil store). One 8 m shell: the vehicle hall, and down its west side a range of
 * rooms (parts store, office, lockers) under an open parts mezzanine with the foreman's
 * glazed office at its north end.
 *
 * - Vehicles come in off the avenue: two big doors north, one east to the workshop's yard,
 *   one south to the oil store. The parts store has a second way in, a breach in its north
 *   wall; the office and the lockers open into each other.
 * - The mezzanine (`MZ` up) is reached by an open stair across the hall (the AI follows),
 *   railed along its edge but for a pallet gate, a drop to the hall floor. Windows in the
 *   west wall up there look over the open ground west: seen from it too.
 * - The inspection pit (`pit`, local x0, z0, x1, z1 over terrain holes the generator cuts):
 *   a channel 1 m wide and 1 m deep with steps at its south end, a lane under the hall floor.
 * - The compressor room (`link`, its x to the workshop's west wall face and z0..z1) bridges
 *   the alley to the workshop's west door, with doors to both halves of the alley: a room
 *   between the two buildings instead of one 38 m lane.
 */
export function maintenanceGarage({ C, L, D, h = 8, pit, link }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const SX = -hx + 8; // the west range's inner wall
  const MZ = 3.2; // the mezzanine's floor: a drop under 3.3 m
  const glass = C['ship-glass'];
  const kit = buildingKit({ C: { glass, 'timber-dark': C.fence } });
  const inner = C['ship-inside'];
  const floor = '#8a8780';
  n.push(
    ...roomWalls({
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        // vehicles: two north off the avenue, east to the workshop's yard, south
        { axis: 'x', c: -hz, at: 0, w: 5.5, y: 0, h: 5 },
        { axis: 'x', c: -hz, at: 10, w: 5.5, y: 0, h: 5 },
        { axis: 'z', c: hx, at: -14, w: 5.5, y: 0, h: 5 },
        { axis: 'x', c: hz, at: 10, w: 4.5, y: 0, h: 4.4 },
        // the parts store's breach, ragged and doorless
        { axis: 'x', c: -hz, at: -12, w: 2.2, y: 0, h: 2.5 },
        // the compressor room's door
        {
          axis: 'z',
          c: hx,
          at: link.door,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: doorOf(C, 'Compressor room west'),
        },
        // west: the office's door and window, and the mezzanine's windows up over them
        { axis: 'z', c: -hx, at: 0, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Garage west') },
        { axis: 'z', c: -hx, at: 5, w: 2.5, y: 1, h: 1.2, glass },
        { axis: 'z', c: -hx, at: -14, w: 2, y: MZ + 1, h: 1.2, glass },
        { axis: 'z', c: -hx, at: -3, w: 2, y: MZ + 1, h: 1.2, glass },
        { axis: 'z', c: -hx, at: 10, w: 2, y: MZ + 1, h: 1.2, glass },
      ],
      inside: inner,
      outside: C.maintenance,
    }),
  );
  // the floor, less the pit
  union([[-hx - 0.1, -hz - 0.1, hx + 0.1, hz + 0.1]], [pit], 0, FLOOR_TOP, floor, {
    collide: false,
  }).forEach((b, j) => n.push(ided(`mg-floor-${j + 1}`, b)));
  n.push(ided('mg-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C.maintenance)));

  // The west range: its inner wall and cross walls under the mezzanine.
  const RT = MZ - 0.2; // under the mezzanine slab
  n.push(
    kit.wZ('mg-range-wall', SX, -hz + 0.1, hz - 0.1, 0, RT, inner, [
      { at: -14, width: 1.6, bottom: 0, top: 2.2 },
      { at: 2, width: 1, bottom: 0, top: 2.1 },
      { at: 4.5, width: 3, bottom: 1, top: 2.2, glass },
      { at: 15, width: 1, bottom: 0, top: 2.1 },
    ]),
    kit.doorZ('mg-door-parts', SX, -14, 0, 1.6, { color: C.fence, name: 'Parts store' }),
    kit.doorZ('mg-door-office', SX, 2, 0, 1, { color: C.fence, name: 'Garage office' }),
    kit.doorZ('mg-door-lockers', SX, 15, 0, 1, { color: C.fence, name: 'Garage lockers' }),
    kit.wX('mg-wall-parts', -hx + 0.1, SX - 0.1, -6, 0, RT, inner),
    kit.wX('mg-wall-lockers', -hx + 0.1, SX - 0.1, 8, 0, RT, inner, [
      { at: -12, width: 1, bottom: 0, top: 2.1 },
    ]),
    kit.doorX('mg-door-office-lockers', -12, 8, 0, 1, {
      color: C.fence,
      name: 'Office to lockers',
    }),
  );
  // The mezzanine: its slab, its rail along the hall (a gap where the stair arrives and the
  // pallet gate), the foreman's office at its north end, glazed to the hall.
  n.push(ided('mg-mezz', box(-hx + 0.1, -hz + 0.1, SX + 0.1, hz - 0.1, MZ - 0.2, MZ, C.fence)));
  const STAIR = [-4.4, -3.2]; // the stair's z
  const GATE = [10, 12]; // the pallet gate
  const OFFICE_Z = -9; // the foreman's office's south wall
  for (const [k, z0, z1] of [
    [1, OFFICE_Z + 0.1, STAIR[0]],
    [2, STAIR[1], GATE[0]],
    [3, GATE[1], hz - 0.1],
  ])
    n.push(ided(`mg-mezz-rail-${k}`, box(SX, z0, SX + 0.1, z1, MZ, MZ + 1.1, C.crane)));
  n.push(
    kit.wX('mg-foreman-s', -hx + 0.1, SX + 0.1, OFFICE_Z, MZ, MZ + 2.8, inner, [
      { at: -11, width: 1, bottom: 0, top: 2.1 },
    ]),
    kit.doorX('mg-door-foreman', -11, OFFICE_Z, MZ, 1, { color: C.fence, name: 'Foreman office' }),
    kit.wZ('mg-foreman-e', SX, -hz + 0.1, OFFICE_Z - 0.1, MZ, MZ + 2.8, inner, [
      { at: (OFFICE_Z - hz) / 2, width: 4, bottom: 0.9, top: 2.2, glass },
    ]),
  );
  // the open stair across the hall, rising west onto the mezzanine
  n.push({
    type: 'stairs',
    id: 'mg-stairs',
    color: C.fence,
    pos: [SX + 0.1 + 4, 0, (STAIR[0] + STAIR[1]) / 2],
    yaw: -90,
    size: [STAIR[1] - STAIR[0], MZ, 8],
    thickness: 0.3,
  });

  // The inspection pit: a floor, linings either side of a 1 m channel, steps at its south end.
  const [px0, pz0, px1, pz1] = pit;
  const cx = (px0 + px1) / 2;
  n.push(ided('mg-pit-floor', box(px0, pz0, px1, pz1, -1.2, -1, '#5d5b57')));
  n.push(ided('mg-pit-w', box(px0, pz0, cx - 0.5, pz1, -1, FLOOR_TOP, '#7d7a74')));
  n.push(ided('mg-pit-e', box(cx + 0.5, pz0, px1, pz1, -1, FLOOR_TOP, '#7d7a74')));
  n.push(ided('mg-pit-n', box(cx - 0.5, pz0, cx + 0.5, pz0 + 0.5, -1, FLOOR_TOP, '#7d7a74')));
  n.push({
    type: 'stairs',
    id: 'mg-pit-steps',
    color: '#7d7a74',
    pos: [cx, -1, pz1 - 1],
    size: [1, 1 + FLOOR_TOP, 2],
  });

  // The compressor room across the alley.
  const [lx0, lx1] = [hx + 0.1, link.x1];
  const lmx = (lx0 + lx1) / 2;
  n.push(
    kit.wX('mg-link-n', lx0, lx1, link.z0, 0, 3.2, C.maintenance, [
      { at: lmx, width: 1.2, bottom: 0, top: 2.2 },
    ]),
    kit.doorX('mg-door-link-n', lmx, link.z0, 0, 1.2, {
      color: C.fence,
      name: 'Compressor room north',
    }),
    kit.wX('mg-link-s', lx0, lx1, link.z1, 0, 3.2, C.maintenance, [
      { at: lmx, width: 1.2, bottom: 0, top: 2.2 },
    ]),
    kit.doorX('mg-door-link-s', lmx, link.z1, 0, 1.2, {
      color: C.fence,
      name: 'Compressor room south',
    }),
  );
  n.push(
    ided('mg-link-roof', box(lx0, link.z0 - 0.1, lx1, link.z1 + 0.1, 3.2, 3.4, C.maintenance)),
  );
  n.push(ided('mg-link-floor', drawn(lx0, link.z0 + 0.1, lx1, link.z1 - 0.1, 0, FLOOR_TOP, floor)));

  // What stays of the hall's dressing: the lifts with cars up on them, the truck in.
  for (const [k, z] of [
    [1, -14],
    [2, 0],
  ]) {
    const x = hx - 9;
    for (const [s, dz] of [
      ['n', -1.7],
      ['s', 1.7],
    ])
      n.push(
        ided(
          `mg-lift-${k}-${s}`,
          box(x - 0.3, z + dz - 0.2, x + 0.3, z + dz + 0.2, 0, 3.8, C.crane),
        ),
      );
    n.push(ided(`mg-lift-${k}-arms`, drawn(x - 2, z - 1.5, x + 2, z + 1.5, 1.6, 1.7, C.fence)));
    n.push(prefab('car', x, z, { id: `mg-lift-car-${k}`, yaw: 90 }, 1.7));
  }
  n.push(prefab('container-truck', hx - 10, 14, { id: 'mg-truck', yaw: 90 }));

  // The hall: a bench and tool chests along the range wall (clear of its doors and the stair
  // foot), cover at the north doors and across the hall's west half, tires by the east door.
  const at = (name, x, z, id, yaw = 0, y = 0) =>
    n.push(prefab(name, x, z, { id, ...(yaw ? { yaw } : {}) }, y));
  at('workbench', SX + 0.5, -9, 'mg-bench', 90);
  at('tool-chest', SX + 0.35, -6.2, 'mg-tool-chest-1', 90);
  at('tool-chest', SX + 0.35, 6.8, 'mg-tool-chest-2', 90);
  at('pallet-variation-1', -4.5, -15, 'mg-hall-pallet-1', 8);
  at('roll-cage', -4.4, -11.6, 'mg-hall-cage-1', 12);
  at('roll-cage', -3.4, -11.3, 'mg-hall-cage-2', 4);
  at('pallet-variation-2', -3.5, 7, 'mg-hall-pallet-2', 15);
  at('spill-pallet-drums', -6.6, 10.6, 'mg-hall-drums');
  at('truck-tire-1', 14.6, -8.6, 'mg-tire-1', 0, 0.4);
  at('truck-tire-1', 14.4, -6.9, 'mg-tire-2', 20, 0.4);
  at('battery-rack', hx - 0.5, 3, 'mg-battery-rack', -90);
  at('small-crate', (pit[0] + pit[2]) / 2, pit[1] + 0.9, 'mg-pit-crate', 0, -1);
  // the parts store: shelves on the west wall, an island to go round, batteries by the wall
  at('metal-shelving', -hx + 0.4, -16.4, 'mg-parts-shelf-1', 90);
  at('metal-shelving', -hx + 0.4, -15.1, 'mg-parts-shelf-2', 90);
  at('metal-shelving', -13.2, -11.15, 'mg-parts-island-1');
  at('metal-shelving', -12, -11.15, 'mg-parts-island-2');
  at('metal-shelving', -13.2, -10.6, 'mg-parts-island-3', 180);
  at('metal-shelving', -12, -10.6, 'mg-parts-island-4', 180);
  at('battery-rack', -14.6, -6.6, 'mg-parts-batteries', 180);
  // the office and the lockers
  at('metal-desk', -11, 4.6, 'mg-office-desk', -90);
  at('office-chair', -10.1, 4.6, 'mg-office-chair', -90);
  at('filing-cabinet', -15.6, -5.6, 'mg-office-files-1');
  at('filing-cabinet', -15, -5.6, 'mg-office-files-2');
  at('notice-board', -9.8, -5.85, 'mg-office-board', 0, 1.2);
  for (const [k, z] of [
    [1, 10],
    [2, 11.9],
    [3, 13.8],
  ])
    at('locker-bank', -hx + 0.4, z, `mg-lockers-${k}`, 90);
  at('mall-bench', -12.4, 13, 'mg-lockers-bench', 90);
  // The mezzanine: the foreman's office, then shelf rows from alternate sides, so no line
  // runs its length (clear of the stair's arrival and the pallet gate).
  at('metal-desk', -12.4, -13.4, 'mg-foreman-desk', 90, MZ);
  at('office-chair', -13.3, -13.4, 'mg-foreman-chair', 90, MZ);
  at('filing-cabinet', -15.6, -9.6, 'mg-foreman-files', 180, MZ);
  at('metal-shelving', -15.4, -17.3, 'mg-foreman-shelf', 0, MZ);
  for (const [k, x, z] of [
    [1, -15.5, -6],
    [2, -9.9, 2],
    [3, -15.5, 7.6],
    [4, -9.9, 14.6],
  ]) {
    at('metal-shelving', x, z - 0.27, `mg-mezz-shelf-${k}a`, 0, MZ);
    at('metal-shelving', x + (x < -12 ? 1.2 : -1.2), z - 0.27, `mg-mezz-shelf-${k}b`, 0, MZ);
    at('metal-shelving', x, z + 0.27, `mg-mezz-shelf-${k}c`, 180, MZ);
    at('metal-shelving', x + (x < -12 ? 1.2 : -1.2), z + 0.27, `mg-mezz-shelf-${k}d`, 180, MZ);
  }
  at('stock-cartons', -14.8, 16.6, 'mg-mezz-cartons', 0, MZ);
  // the compressor room: its panel on the garage's wall
  at('electrical-panel', hx + 0.22, 7.6, 'mg-link-panel', 90);
  return n;
}

/**
 * The maintenance workshop, L × D (north −z to its yard and the avenue): three bays through
 * from one to the next, each with a big door north; a lean-to of rooms along the south; the
 * dispatch annex standing out into the yard at the north-west corner.
 *
 * - The lean-to's rooms open into one another, the doors staggered so no line runs its
 *   length, with outside doors at both ends and in the middle: a back route under cover.
 * - The control room over the lean-to's middle, up a stair against the heavy bay's south
 *   wall (the AI follows): glazed into the bays, doors out onto the lean-to's roof both ways.
 *   The roof is a long perch over the back lane and the ring road, seen from both, low
 *   enough to drop off anywhere, with roof plant to break its length; windows from it look
 *   into the bays.
 * - The dispatch annex: two storeys in the yard, a door into the machine bay and one to the
 *   yard; upstairs, windows over the yard and the avenue, an inside stair and an outside one.
 * - A breach in the fabrication bay's east wall, onto the alley by the car park.
 */
export function maintenanceShop({ C, L, D, h = 7 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const SZ = hz - 8; // the lean-to's inner wall
  const LH = 3; // the lean-to's ceiling; its roof's top is the perch
  const RT = LH + 0.25;
  const BX = [-hx, -12.5, 12.5, hx]; // the bays' walls
  const LX = [-hx, -20, -5, 8, 22, hx]; // the lean-to's rooms' walls
  const CR = [0, 12]; // the control room's x
  const AX = [-hx, -28.8]; // the annex's x
  const AZ = -hz - 8; // the annex's north wall
  const AF = 3.2; // the annex's upper floor: a drop under 3.3 m
  const glass = C['ship-glass'];
  const rooms = [];
  const openings = [];
  for (let k = 0; k < 3; k++) {
    rooms.push({ r: [BX[k], -hz, BX[k + 1], SZ], yb: 0, yt: h });
    openings.push({ axis: 'x', c: -hz, at: (BX[k] + BX[k + 1]) / 2, w: 6, y: 0, h: 5.5 });
  }
  openings.push({ axis: 'z', c: BX[1], at: 2, w: 4, y: 0, h: 4 });
  openings.push({ axis: 'z', c: BX[2], at: -4, w: 4, y: 0, h: 4 });
  // the lean-to's rooms, each opening into the next (staggered)
  const names = ['Shop stores', 'Shop office', 'Shop break room', 'Shop lockers', 'Shop parts'];
  for (let k = 0; k < 5; k++) {
    rooms.push({ r: [LX[k], SZ, LX[k + 1], hz], yb: 0, yt: LH });
    openings.push({
      axis: 'x',
      c: SZ,
      at: LX[k] + 2,
      w: 1.2,
      y: 0,
      h: 2.2,
      door: doorOf(C, names[k]),
    });
    openings.push({
      axis: 'x',
      c: hz,
      at: (LX[k] + LX[k + 1]) / 2 + 1,
      w: 2.5,
      y: 1,
      h: 1.2,
      glass,
    });
    if (k > 0)
      openings.push({
        axis: 'z',
        c: LX[k],
        at: k % 2 ? SZ + 2.4 : hz - 2,
        w: 1,
        y: 0,
        h: 2.1,
        door: doorOf(C, `${names[k - 1]} to ${names[k].replace('Shop ', '')}`),
      });
  }
  openings.push({ axis: 'x', c: hz, at: -3, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shop south') });
  openings.push({
    axis: 'z',
    c: -hx,
    at: 15.5,
    w: 1.2,
    y: 0,
    h: 2.2,
    door: doorOf(C, 'Shop stores west'),
  });
  openings.push({
    axis: 'z',
    c: hx,
    at: 15.5,
    w: 1.2,
    y: 0,
    h: 2.2,
    door: doorOf(C, 'Shop parts east'),
  });
  openings.push({ axis: 'x', c: hz, at: 26, w: 2.2, y: 0, h: 2.4 }); // the parts room's breach
  openings.push({ axis: 'z', c: -hx, at: -6, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shop west') });
  openings.push({ axis: 'z', c: hx, at: -8, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shop east') });
  openings.push({ axis: 'z', c: hx, at: 2, w: 2.4, y: 0, h: 2.6 }); // the fabrication bay's breach
  // windows from the lean-to's roof into the bays
  for (const x of [-28, -10, 20, 31])
    openings.push({ axis: 'x', c: SZ, at: x, w: 3, y: RT + 0.8, h: 1.2, glass });
  // The control room: on the lean-to's roof, glazed into the bays, doors out onto the roof.
  rooms.push({ r: [CR[0], SZ, CR[1], hz], yb: RT, yt: RT + 3 });
  openings.push({
    axis: 'x',
    c: SZ,
    at: 8.6,
    w: 1,
    y: RT,
    h: 2.1,
    door: doorOf(C, 'Control room'),
  });
  openings.push({ axis: 'x', c: SZ, at: 3, w: 3, y: RT + 0.9, h: 1.2, glass });
  openings.push({ axis: 'x', c: SZ, at: 11.4, w: 1, y: RT + 0.9, h: 1.2, glass });
  openings.push({
    axis: 'z',
    c: CR[0],
    at: 15,
    w: 1,
    y: RT,
    h: 2.1,
    door: doorOf(C, 'Control room west'),
  });
  openings.push({
    axis: 'z',
    c: CR[1],
    at: 15,
    w: 1,
    y: RT,
    h: 2.1,
    door: doorOf(C, 'Control room east'),
  });
  openings.push({ axis: 'x', c: hz, at: 6, w: 3, y: RT + 0.9, h: 1.2, glass });
  // The dispatch annex: two storeys, the bay's north wall its south side.
  rooms.push({ r: [AX[0], AZ, AX[1], -hz], yb: 0, yt: AF - 0.2 });
  rooms.push({ r: [AX[0], AZ, AX[1], -hz], yb: AF, yt: AF + 3 });
  openings.push({
    axis: 'x',
    c: -hz,
    at: -35,
    w: 1.2,
    y: 0,
    h: 2.2,
    door: doorOf(C, 'Dispatch to shop'),
  });
  openings.push({
    axis: 'z',
    c: AX[1],
    at: -25.8,
    w: 1.2,
    y: 0,
    h: 2.2,
    door: doorOf(C, 'Dispatch'),
  });
  openings.push({ axis: 'z', c: AX[1], at: -22, w: 2, y: AF + 0.9, h: 1.2, glass });
  openings.push({ axis: 'x', c: AZ, at: -35, w: 2, y: AF + 0.9, h: 1.2, glass });
  openings.push({
    axis: 'x',
    c: AZ,
    at: -30.2,
    w: 1,
    y: AF,
    h: 2.1,
    door: doorOf(C, 'Dispatch upstairs'),
  });
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms,
      openings,
      inside: C['ship-inside'],
      outside: C.maintenance,
    }),
  );
  n.push(ided('ms-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, SZ, h, h + 0.3, C.maintenance)));
  // the lean-to's roof, walked on, less the control room's floor (its own slab)
  n.push(ided('ms-lean-to-roof', box(-hx - 0.3, SZ, hx + 0.3, hz + 0.3, LH, RT, C.maintenance)));
  n.push(
    ided(
      'ms-control-roof',
      box(CR[0] - 0.3, SZ, CR[1] + 0.3, hz + 0.3, RT + 3, RT + 3.25, C.maintenance),
    ),
  );
  // roof plant breaking the roof's length
  n.push(prefab('ac-condenser', -24, hz - 2.2, { id: 'ms-roof-plant-1', yaw: 90 }, RT));
  n.push(prefab('ac-condenser', 27, SZ + 2.5, { id: 'ms-roof-plant-2', yaw: -90 }, RT));
  // the stair up to the control room, against the heavy bay's south wall, and its landing
  const SW = [SZ - 1.45, SZ - 0.1];
  n.push({
    type: 'stairs',
    id: 'ms-control-stairs',
    color: C.fence,
    pos: [1 + 3.25, 0, (SW[0] + SW[1]) / 2],
    yaw: 90,
    size: [SW[1] - SW[0], RT, 6.5],
    thickness: 0.3,
  });
  n.push(ided('ms-landing', box(7.5, SW[0], 9.7, SW[1], RT - 0.25, RT, C.fence)));
  n.push(ided('ms-landing-post', box(9.5, SW[0], 9.7, SW[0] + 0.2, 0, RT - 0.25, C.fence)));
  n.push(ided('ms-landing-rail', box(7.5, SW[0] - 0.1, 9.7, SW[0], RT, RT + 1.1, C.crane)));
  // The annex: its upper floor (a hole over the inside stair), the stairs, its roof.
  const IS = [AX[0] + 0.2, AX[0] + 1.4]; // the inside stair's x
  union(
    [[AX[0] + 0.1, AZ + 0.1, AX[1] - 0.1, -hz - 0.1]],
    [[IS[0], AZ + 0.3, IS[1], AZ + 6.8]],
    AF - 0.2,
    AF,
    C.fence,
  ).forEach((b, j) => n.push(ided(`ms-annex-floor-${j + 1}`, b)));
  n.push({
    type: 'stairs',
    id: 'ms-annex-stairs',
    color: C.fence,
    pos: [(IS[0] + IS[1]) / 2, 0, AZ + 0.3 + 3.25],
    size: [IS[1] - IS[0], AF, 6.5],
  });
  n.push(
    ided('ms-annex-stair-rail', box(IS[1], AZ + 0.3, IS[1] + 0.1, AZ + 6.8, AF, AF + 1.1, C.crane)),
  );
  n.push(
    ided(
      'ms-annex-roof',
      box(AX[0] - 0.3, AZ - 0.3, AX[1] + 0.3, -hz, AF + 3, AF + 3.25, C.maintenance),
    ),
  );
  // the outside stair down the annex's north face, from its upstairs door west to the yard
  const OS = [AZ - 1.4, AZ - 0.1];
  n.push(ided('ms-annex-landing', box(-31.1, OS[0], -29.3, OS[1], AF - 0.25, AF, C.fence)));
  n.push(
    ided('ms-annex-landing-post', box(-29.5, OS[0], -29.3, OS[0] + 0.2, 0, AF - 0.25, C.fence)),
  );
  n.push({
    type: 'stairs',
    id: 'ms-annex-outside-stairs',
    color: C.fence,
    pos: [-31.1 - 3.4, 0, (OS[0] + OS[1]) / 2],
    yaw: 90,
    size: [OS[1] - OS[0], AF, 6.8],
    thickness: 0.3,
  });

  // Dressing. Each bay has its own fight; doorways, the openings between bays, the stair
  // feet and the lean-to's doors stay clear for the AI.
  const at = (name, x, z, id, yaw = 0, y = 0) =>
    n.push(prefab(name, x, z, { id, ...(yaw ? { yaw } : {}) }, y));

  // Bay 1, the machine shop: three rows of machines along z make aisles, each row's gaps
  // staggered against the next, each aisle broken partway down so none runs the bay's depth.
  // A rack line in from the north door; the bench run on the south wall; the tool crib in the
  // south-west corner, steel bars you see through, its gate to the bay and its back door to
  // the stores.
  at('lathe', -33, -14, 'ms-row-a-1', 90);
  at('milling-machine', -33, -8.6, 'ms-row-a-2', 90);
  at('lathe', -33, -1.8, 'ms-row-a-3', 90);
  at('milling-machine', -26.5, -13, 'ms-row-b-1', -90);
  at('lathe', -26.5, -6.2, 'ms-row-b-2', 90);
  at('milling-machine', -26.5, 1.6, 'ms-row-b-3', -90);
  at('warehouse-rack-stocked-3', -20, -14.5, 'ms-bay1-rack-1', 90);
  at('warehouse-rack', -20, -11.6, 'ms-bay1-rack-2', 90);
  at('lathe', -20, -3.8, 'ms-row-c-1', 90);
  at('milling-machine', -19.6, 3.6, 'ms-row-c-2', 90);
  at('engine-stand', -29.8, -4.2, 'ms-aisle-ab', 30);
  at('roll-cage', -23.2, -1, 'ms-aisle-bc-1', 10);
  at('roll-cage', -22.4, -0.6, 'ms-aisle-bc-2', -5);
  at('hydraulic-press', -16, -12.5, 'ms-bay1-press', 90);
  at('workbench', -29, SZ - 0.5, 'ms-bay1-bench-1', 180);
  at('workbench', -26.5, SZ - 0.5, 'ms-bay1-bench-2', 180);
  at('tool-chest', -24.6, SZ - 0.35, 'ms-bay1-tools', 180);
  at('metal-shelving', -hx + 0.4, -14, 'ms-bay1-shelf-1', 90);
  at('metal-shelving', -hx + 0.4, -12.7, 'ms-bay1-shelf-2', 90);
  at('steel-bar-fence', -36.1, 4.5, 'ms-crib-n-1');
  at('steel-bar-fence', -32.9, 4.5, 'ms-crib-n-2');
  at('steel-bar-fence', -31.3, 6.2, 'ms-crib-e', 90);
  at('metal-shelving', -hx + 0.4, 6.4, 'ms-crib-shelf-1', 90);
  at('metal-shelving', -hx + 0.4, 7.7, 'ms-crib-shelf-2', 90);
  at('tool-chest', -33.5, 5.1, 'ms-crib-tools-1');
  at('tool-chest', -32.6, 5.1, 'ms-crib-tools-2');
  at('workbench', -34, SZ - 0.5, 'ms-crib-bench', 180);

  // Bay 2, the heavy bay: the storage platform over the north entrance, up a stair along the
  // machine shop's wall (walked under, the AI follows), railed but for a drop gap; a pocket
  // of stock under it and cover on top, both ways exposed. The truck in the middle, engines
  // and a bench island round it.
  const PF = 3.2;
  const P = [-12.4, -19.025, -4.5, -11.5]; // the platform's x0, z0, x1, z1
  n.push(ided('ms-platform', box(P[0], P[1], P[2], P[3], PF - 0.2, PF, C.fence)));
  for (const [k, x, z] of [
    [1, P[2] - 0.2, P[3] - 0.2],
    [2, P[2] - 0.2, P[1]],
    [3, -8, P[3] - 0.2],
  ])
    n.push(ided(`ms-platform-col-${k}`, box(x, z, x + 0.2, z + 0.2, 0, PF - 0.2, C.crane)));
  n.push(ided('ms-platform-rail-e', box(P[2] - 0.1, P[1], P[2], P[3], PF, PF + 1.1, C.crane)));
  n.push(ided('ms-platform-rail-s1', box(-11.2, P[3] - 0.1, -8.5, P[3], PF, PF + 1.1, C.crane)));
  n.push(ided('ms-platform-rail-s2', box(-6.5, P[3] - 0.1, P[2], P[3], PF, PF + 1.1, C.crane)));
  n.push({
    type: 'stairs',
    id: 'ms-platform-stairs',
    color: C.fence,
    pos: [-11.8, 0, P[3] + 4],
    yaw: 180,
    size: [1.2, PF, 8],
    thickness: 0.3,
  });
  at('pallet-variation-1', -10.2, -17, 'ms-under-1');
  at('stock-crate', -7.4, -17.4, 'ms-under-2', 12);
  at('truck-tire-1', -6.2, -14.6, 'ms-under-tire-1', 0, 0.4);
  at('truck-tire-1', -6.2, -12.5, 'ms-under-tire-2', 15, 0.4);
  at('roll-cage', -10.6, -13.4, 'ms-under-cage');
  at('wood-pallet-boxes', -10.4, -17.3, 'ms-top-1', 0, PF);
  at('stock-crate', -7, -17.6, 'ms-top-2', -8, PF);
  at('cable-drum-small', -9.6, -13.2, 'ms-top-3', 0, PF);
  n.push(prefab('container-truck', 0, -2, { id: 'ms-truck' }));
  at('engine-stand', 6.5, -12, 'ms-bay2-engine-1', 15);
  at('engine-stand', 9.5, -14.5, 'ms-bay2-engine-2', -20);
  at('workbench', 5.8, -6.8, 'ms-bay2-bench-1');
  at('workbench', 5.8, -7.6, 'ms-bay2-bench-2', 180);
  // dunnage stacked facing the openings from the other bays, so no line runs the building's length
  at('lumber-stack-tall', -8.5, 2, 'ms-bay2-dunnage-w', 90);
  at('lumber-stack-tall', 9, -4, 'ms-bay2-dunnage-e', 90);
  at('spill-pallet-drums', 10.8, 1.5, 'ms-bay2-drums');
  at('steel-barrel-pallet-1', -7.5, 5.5, 'ms-bay2-drum-pallet');
  at('roll-cage', -5, -3, 'ms-bay2-cage', 20);
  at('forklift', 8, 5.5, 'ms-forklift', -30);
  at('tool-chest', -11, SZ - 0.45, 'ms-bay2-tools', 180);

  // Bay 3, fabrication: curtained welding booths on the east wall (they hide, they don't
  // stop rounds), a curtain wall screening the way in from the heavy bay, stock racks you
  // see between as a lane divider, plate stacks and tables as waist cover, the press.
  for (const [k, z0, z1] of [
    [1, -17.2, -13.4],
    [2, -13.4, -9.6],
    [3, 4.4, 8.4],
  ]) {
    if (k !== 2) at('welding-screen', 36.7, z0, `ms-booth-${k}-n`);
    at('welding-screen', 36.7, z1, `ms-booth-${k}-s`);
    at('welding-screen', 35.6, (z0 + z1) / 2 - 0.5, `ms-booth-${k}-front`, 90);
    at('workbench', hx - 0.5, (z0 + z1) / 2, `ms-booth-${k}-bench`, -90);
  }
  at('welding-screen', 17.5, -5.1, 'ms-curtain-1', 90);
  at('welding-screen', 17.5, -3, 'ms-curtain-2', 90);
  at('steel-stock-rack', 27, -13, 'ms-stock-rack-1', 90);
  at('steel-stock-rack', 27, -8, 'ms-stock-rack-2', 90);
  at('plate-stack', 21, -2, 'ms-plates-1', 90);
  at('plate-stack', 31, 1, 'ms-plates-2', 8);
  at('hydraulic-press', 17.5, -14, 'ms-press');
  at('fab-table', 21.5, -10.5, 'ms-fab-table-1');
  at('fab-table', 31.5, -4.5, 'ms-fab-table-2', 90);
  at('workbench', 28.8, SZ - 0.5, 'ms-bay3-bench-1', 180);
  at('workbench', 31.3, SZ - 0.5, 'ms-bay3-bench-2', 180);
  at('steel-barrel', 33.6, 3.4, 'ms-drums-1');
  at('steel-barrel', 34.3, 3.6, 'ms-drums-2');
  at('cable-drum-small', 16, 6, 'ms-bay3-drum');

  // The lean-to: stores (shelves both walls, an island, cages of stock), office (desks,
  // files, a bookcase), break room (kitchenette, couch, table), lockers both walls, parts
  // (shelves, an island, tires).
  for (const [k, x] of [
    [1, -34.5],
    [2, -33.3],
    [3, -31.5],
    [4, -30.3],
  ])
    at('metal-shelving', x, hz - 0.35, `ms-store-shelf-s${k}`, 180);
  at('metal-shelving', -30, SZ + 0.35, 'ms-store-shelf-n1');
  at('metal-shelving', -28.8, SZ + 0.35, 'ms-store-shelf-n2');
  at('metal-shelving', -25, 14.75, 'ms-store-island-1');
  at('metal-shelving', -23.8, 14.75, 'ms-store-island-2');
  at('metal-shelving', -25, 15.3, 'ms-store-island-3', 180);
  at('metal-shelving', -23.8, 15.3, 'ms-store-island-4', 180);
  at('roll-cage', -22.4, 17.8, 'ms-store-cage-1');
  at('roll-cage', -21.4, 17.9, 'ms-store-cage-2', 6);
  at('stock-cartons', -36.6, 18.1, 'ms-store-cartons');
  at('stock-wrapped', -36.6, 12.4, 'ms-store-wrapped');
  at('metal-desk', -12.5, hz - 1.2, 'ms-office-desk', 180);
  at('office-chair', -12.5, hz - 2.1, 'ms-office-chair', 180);
  at('metal-desk', -8, 14.6, 'ms-office-desk-2', 90);
  at('office-chair', -8.9, 14.6, 'ms-office-chair-2', 90);
  at('filing-cabinet', -9, SZ + 0.4, 'ms-office-files-1');
  at('filing-cabinet', -8.4, SZ + 0.4, 'ms-office-files-2');
  at('bookcase-tall', -16.5, hz - 0.3, 'ms-office-bookcase', 180);
  at('notice-board', -13.5, SZ + 0.15, 'ms-office-board', 0, 1.2);
  at('table-and-chairs', 1.5, hz - 4, 'ms-break-table');
  at('vending-machine', 6.9, SZ + 0.55, 'ms-break-vending', 180);
  at('water-cooler', -1, hz - 0.4, 'ms-break-cooler');
  at('sink-counter', 5.4, hz - 0.35, 'ms-break-sink', 180);
  at('couch', -4.2, 14.5, 'ms-break-couch', 90);
  at('dartboard', 2.5, SZ + 0.12, 'ms-break-darts', 0, 1.3);
  at('locker-bank', 15, hz - 0.35, 'ms-lockers-1', 180);
  at('locker-bank', 17, hz - 0.35, 'ms-lockers-2', 180);
  at('locker-bank', 13.5, SZ + 0.35, 'ms-lockers-3');
  at('locker-bank', 15.5, SZ + 0.35, 'ms-lockers-4');
  at('mall-bench', 14.5, 15.2, 'ms-lockers-bench');
  at('metal-shelving', 30, hz - 0.35, 'ms-parts-shelf-1', 180);
  at('metal-shelving', 31.2, hz - 0.35, 'ms-parts-shelf-2', 180);
  at('metal-shelving', 27.5, SZ + 0.35, 'ms-parts-shelf-3');
  at('metal-shelving', 28.7, SZ + 0.35, 'ms-parts-shelf-4');
  at('metal-shelving', 33, SZ + 0.35, 'ms-parts-shelf-5');
  at('metal-shelving', 34.2, SZ + 0.35, 'ms-parts-shelf-6');
  at('metal-shelving', 31, 14.75, 'ms-parts-island-1');
  at('metal-shelving', 31, 15.3, 'ms-parts-island-2', 180);
  at('truck-tire-1', 36.6, 12.3, 'ms-parts-tire-1', 90, 0.4);
  at('truck-tire-1', 36.6, 13.3, 'ms-parts-tire-2', 90, 0.4);
  at('cardboard-bale', 34.5, 18.4, 'ms-parts-bale');

  // The control room: the desk under the bay window, a table, the files and a rack.
  at('monitor-desk', 3, SZ + 0.75, 'ms-control-desk', 180, RT);
  at('folding-table', 5, 16, 'ms-control-table', 0, RT);
  at('filing-cabinet', 10.6, SZ + 0.4, 'ms-control-files', 0, RT);
  at('server-rack', 11.3, hz - 0.6, 'ms-control-rack', -90, RT);
  // The dispatch annex: the desk and files downstairs, the office upstairs.
  at('metal-desk', -31.5, -21.4, 'ms-dispatch-desk');
  at('office-chair', -31.5, -22.3, 'ms-dispatch-chair');
  at('filing-cabinet', AX[1] - 0.4, -22.4, 'ms-dispatch-files', -90);
  at('notice-board', -33, AZ + 0.15, 'ms-dispatch-board', 0, 1.2);
  at('metal-desk', -32.5, -21.2, 'ms-dispatch-up-desk', 180, AF);
  at('office-chair', -32.5, -20.3, 'ms-dispatch-up-chair', 0, AF);
  at('metal-shelving', -34, -hz - 0.4, 'ms-dispatch-up-shelf', 180, AF);
  at('filing-cabinet', AX[1] - 0.4, -20.2, 'ms-dispatch-up-files', -90, AF);
  return n;
}

/**
 * The oil store (the red roof), L × D, north (−z) to the garage, south (+z) to the open strip
 * before the rail yard. A gabled store with the storeman's office in its east end (an issue
 * hatch to the garage's alley, a hatch window into the store), the store (the lube tank bank,
 * a drum rack, spill pallets, a locked flammables cage), a goods door south onto a canopied
 * drum bay, and the waste-oil tank in its bund beside the office.
 */
export function oilStore({ C, L, D, h = 3.6 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const PX = 4.6; // the office partition
  const GX = -3.5; // the goods door's middle
  const counter = '#5a5d60';
  n.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [
        { r: [-hx, -hz, PX, hz], yb: 0, yt: h }, // the store
        { r: [PX, -hz, hx, hz], yb: 0, yt: h }, // the office
      ],
      openings: [
        { axis: 'x', c: -hz, at: 1.5, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Oil store') },
        { axis: 'x', c: -hz, at: 7, w: 1.6, y: 1, h: 1 }, // the issue hatch
        { axis: 'x', c: hz, at: GX, w: 3.2, y: 0, h: 3 }, // the goods door, shutter up
        { axis: 'z', c: -hx, at: 0, w: 1.2, y: 0, h: 2.2, door: doorOf(C, 'Oil store west') },
        { axis: 'z', c: PX, at: -3.2, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Oil store office') },
        { axis: 'z', c: PX, at: 1.6, w: 1.8, y: 1, h: 1 }, // the hatch into the store
        { axis: 'z', c: hx, at: 0, w: 1.4, y: 1, h: 1.1, glass: C['ship-glass'] },
      ],
      inside: C['ship-inside'],
      outside: C.maintenance,
    }),
  );
  const { roof } = buildingKit({ C: {} });
  n.push(
    ...roof('os-roof', -hx, hx, -hz, hz, h, 18, { roof: C['red-roof'], gable: C.maintenance })
      .nodes,
  );
  // the goods door's shutter, rolled up inside over the door
  n.push(ided('os-shutter', drawn(GX - 1.7, hz - 0.45, GX + 1.7, hz - 0.1, 3.05, 3.4, C.fence)));
  // flammable diamonds by the doors: red plates turned 45°, a white middle
  const diamond = (id, x, z, out) => {
    n.push({
      type: 'box',
      id: `${id}-plate`,
      pos: [x, 1.5, z],
      size: [0.42, 0.42, 0.02],
      roll: 45,
      color: '#b8322a',
      collide: false,
    });
    n.push({
      type: 'box',
      id: `${id}-mid`,
      pos: [x, 1.57, z + out * 0.015],
      size: [0.28, 0.28, 0.02],
      roll: 45,
      color: '#e6e1d6',
      collide: false,
    });
  };
  diamond('os-sign-n', 0.3, -hz - 0.12, -1);
  diamond('os-sign-s', GX + 2.4, hz + 0.12, 1);

  // The store. The lube tank bank on the north wall, the shelves beside it.
  n.push(prefab('lube-tank-bank', -3.4, -hz + 0.57, { id: 'os-lube-bank' }));
  n.push(prefab('metal-shelving', -7.6, -hz + 0.3, { id: 'os-shelf-1' }));
  n.push(prefab('metal-shelving', -6.3, -hz + 0.3, { id: 'os-shelf-2' }));
  // the flammables cage in the south-west corner, locked: seen through, not walked into
  n.push(prefab('steel-bar-fence', -7.5, 1.9, { id: 'os-cage-n' }));
  n.push(prefab('steel-bar-fence', -5.8, 3.45, { id: 'os-cage-e', yaw: 90 }));
  n.push(prefab('hazard-barrel-red', -8.5, 4.4, { id: 'os-cage-drum-1' }));
  n.push(prefab('hazard-barrel-red', -7.8, 4.55, { id: 'os-cage-drum-2' }));
  n.push(prefab('metal-shelving', -8.8, 3.1, { id: 'os-cage-shelf', yaw: 90 }));
  // a drum rack beside the goods door, a spill pallet by the office, the middle's stock
  n.push(prefab('drum-rack', 0.6, hz - 0.5, { id: 'os-rack-in', yaw: 180 }));
  n.push(prefab('spill-pallet-drums', 3.3, hz - 0.9, { id: 'os-spill-1' }));
  n.push(prefab('spill-pallet-drums', 0.2, -0.6, { id: 'os-spill-2' }));
  n.push(prefab('ibc-tote', 1.9, -0.9, { id: 'os-tote-1', yaw: 90 }));
  n.push(prefab('ibc-tote', -7.4, -1.9, { id: 'os-tote-2' }));

  // The office: the issue counter under the hatch, the counter under the hatch into the
  // store, the storeman's desk, files and shelf.
  n.push(ided('os-counter-n', box(6.1, -hz + 0.1, 7.9, -hz + 0.65, 0, 0.98, counter)));
  n.push(ided('os-counter-w', box(PX + 0.1, 0.6, PX + 0.65, 2.6, 0, 0.98, counter)));
  n.push(prefab('metal-desk', hx - 0.55, 3, { id: 'os-desk', yaw: -90 }));
  n.push(prefab('office-chair', hx - 1.35, 3, { id: 'os-chair', yaw: 90 }));
  n.push(prefab('filing-cabinet', hx - 0.5, hz - 0.45, { id: 'os-files-1', yaw: 180 }));
  n.push(prefab('filing-cabinet', hx - 1.05, hz - 0.45, { id: 'os-files-2', yaw: 180 }));
  n.push(prefab('metal-shelving', hx - 0.35, -2.6, { id: 'os-office-shelf', yaw: -90 }));

  // The drum bay: a canopy on columns over the goods door and the store's west half, its
  // lane to the door kept clear; racks and totes either side.
  const [CX0, CX1, CZ] = [-hx - 0.2, 1.3, hz + 5.1];
  n.push({
    ...along(
      [(CX0 + CX1) / 2, 3.25, hz + 0.14],
      [(CX0 + CX1) / 2, 2.86, CZ],
      r2(CX1 - CX0),
      0.12,
      C.fence,
    ),
    id: 'os-canopy',
    collide: true,
  });
  n.push(ided('os-canopy-beam', box(CX0 + 0.1, CZ - 0.3, CX1 - 0.1, CZ - 0.1, 2.6, 2.8, C.fence)));
  for (const [k, x] of [
    [1, CX0 + 0.25],
    [2, GX - 2.1],
    [3, CX1 - 0.25],
  ])
    n.push(ided(`os-canopy-col-${k}`, box(x - 0.1, CZ - 0.3, x + 0.1, CZ - 0.1, 0, 2.6, C.fence)));
  n.push(prefab('drum-rack', -7.6, hz + 0.62, { id: 'os-rack-out' }));
  n.push(prefab('ibc-tote', -8.4, hz + 3.4, { id: 'os-tote-3', yaw: 4 }));
  n.push(prefab('ibc-tote', -7, hz + 3.7, { id: 'os-tote-4', yaw: -6 }));
  n.push(prefab('spill-pallet-drums', -0.6, hz + 0.95, { id: 'os-spill-3' }));
  n.push(prefab('ibc-tote', 0.1, hz + 3.3, { id: 'os-tote-5', yaw: 87 }));

  // The waste-oil tank on its saddles in a low bund, against the office's south wall.
  const [BX0, BX1, BZ0, BZ1] = [3.4, 7.8, hz + 0.15, hz + 2.45];
  const bund = '#8c8a84';
  n.push(ided('os-bund-n', box(BX0, BZ0, BX1, BZ0 + 0.15, 0, 0.45, bund)));
  n.push(ided('os-bund-s', box(BX0, BZ1 - 0.15, BX1, BZ1, 0, 0.45, bund)));
  n.push(ided('os-bund-w', box(BX0, BZ0 + 0.15, BX0 + 0.15, BZ1 - 0.15, 0, 0.45, bund)));
  n.push(ided('os-bund-e', box(BX1 - 0.15, BZ0 + 0.15, BX1, BZ1 - 0.15, 0, 0.45, bund)));
  const [TX, TZ, TR, TL, TY] = [(BX0 + BX1) / 2, (BZ0 + BZ1) / 2, 0.75, 3, 1.3];
  for (const [k, dx] of [
    [1, -0.9],
    [2, 0.9],
  ])
    n.push(
      ided(
        `os-tank-saddle-${k}`,
        box(TX + dx - 0.15, TZ - 0.5, TX + dx + 0.15, TZ + 0.5, 0, 0.62, C.fence),
      ),
    );
  // a cylinder lying along x: yaw 90, pitch 90 turns it about its middle
  n.push({
    type: 'cylinder',
    id: 'os-tank',
    pos: [r2(TX), r2(TY - TL / 2), r2(TZ)],
    yaw: 90,
    pitch: 90,
    radius: TR,
    height: TL,
    sides: 12,
    color: '#3f5a3a',
  });
  n.push({
    type: 'cylinder',
    id: 'os-tank-band',
    pos: [r2(TX), r2(TY - 0.2), r2(TZ)],
    yaw: 90,
    pitch: 90,
    radius: TR + 0.01,
    height: 0.4,
    sides: 12,
    color: '#c9a227',
    collide: false,
  });
  n.push({
    type: 'cylinder',
    id: 'os-tank-fill',
    pos: [r2(TX + 0.8), r2(TY + TR - 0.05), r2(TZ)],
    radius: 0.08,
    height: 0.3,
    sides: 6,
    color: C.fence,
    collide: false,
  });

  // Out in the strip toward the rail yard: the forklift that works the bay, the skip of
  // empty drums.
  n.push(prefab('forklift', GX + 0.3, hz + 7.1, { id: 'os-forklift', yaw: 200 }));
  n.push(prefab('skip-bin', 5.2, hz + 4.8, { id: 'os-skip', yaw: -8 }));
  return n;
}

/** Storage shed 1: an enclosed store beside an open-sided bay. */
export function storageShedOne({ C, L, D, h = 6 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const WX = -2; // the store's east wall, the bay's west
  n.push(
    ...roomWalls({
      rooms: [{ r: [-hx, -hz, WX, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'x', c: hz, at: -10, w: 5, y: 0, h: 4.5 },
        { axis: 'x', c: -hz, at: -12, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shed store north') },
        { axis: 'z', c: WX, at: 4, w: 3, y: 0, h: 3 },
      ],
      inside: C['ship-inside'],
      outside: C['shed-dark'],
    }),
  );
  n.push(
    ided('s1-store-roof', box(-hx - 0.3, -hz - 0.3, WX, hz + 0.3, h, h + 0.3, C['shed-dark'])),
  );
  n.push(ided('s1-bay-roof', box(WX, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C.shed)));
  for (const z of [-hz + 0.3, -hz / 3, hz / 3, hz - 0.3])
    n.push(
      ided(
        `s1-column-${Math.round(z + 50)}`,
        box(hx - 0.5, z - 0.2, hx - 0.1, z + 0.2, 0, h, C.fence),
      ),
    );
  const racks = ['warehouse-rack-stocked-6', 'warehouse-rack', 'warehouse-rack-stocked-3'];
  [-12, -4].forEach((z, r) =>
    [-17, -14.1, -11.2, -8.3].forEach((x, k) =>
      n.push(prefab(racks[(r + k) % 3], x, z, { id: `s1-rack-${r + 1}-${k + 1}` })),
    ),
  );
  // the open bay: pallets of stock and a forklift
  n.push(prefab('concrete-bag-pallet-1', 4, -10, { id: 's1-bags-1' }));
  n.push(prefab('concrete-bag-pallet-1', 6.4, -9.6, { id: 's1-bags-2', yaw: 10 }));
  n.push(prefab('freight-crate', 10, 4, { id: 's1-pallet-1' }));
  n.push(prefab('freight-crate', 14, -4, { id: 's1-crate-1' }));
  n.push(prefab('freight-crate', 14, -2.6, { id: 's1-crate-2', yaw: 5 }));
  n.push(prefab('forklift', 6, 10, { id: 's1-forklift', yaw: 60 }));
  return n;
}

/** Storage shed 2: an enclosed hall of rack rows with an office in a corner. */
export function storageShedTwo({ C, L, D, h = 7 }) {
  const n = [];
  const [hx, hz] = [L / 2, D / 2];
  const glass = C['ship-glass'];
  const of = [hx - 10, hz - 8, hx - 1, hz - 1];
  n.push(
    ...roomWalls({
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'x', c: hz, at: -14, w: 5, y: 0, h: 4.6 },
        { axis: 'x', c: hz, at: 4, w: 5, y: 0, h: 4.6 },
        { axis: 'x', c: -hz, at: -4, w: 5, y: 0, h: 4.6 },
        { axis: 'z', c: -hx, at: 6, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shed hall west') },
        { axis: 'z', c: hx, at: -10, w: 1.4, y: 0, h: 2.2, door: doorOf(C, 'Shed hall east') },
      ],
      inside: C['ship-inside'],
      outside: C['shed-dark'],
    }),
  );
  n.push(
    ...roomWalls({
      rooms: [{ r: of, yb: 0, yt: 3 }],
      openings: [
        {
          axis: 'z',
          c: of[0],
          at: of[1] + 1.5,
          w: 1,
          y: 0,
          h: 2.1,
          door: doorOf(C, 'Shed office'),
        },
        { axis: 'x', c: of[1], at: of[0] + 5, w: 3, y: 1, h: 1.1, glass },
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  n.push(
    ided(
      's2-office-roof',
      box(of[0] - 0.1, of[1] - 0.1, of[2] + 0.1, of[3] + 0.1, 3, 3.15, C.offices),
    ),
  );
  n.push(
    ided('s2-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['shed-dark'])),
  );
  // Rack rows along x, back to back in pairs, a cross aisle in the middle; one bay in three empty.
  const racks = ['warehouse-rack-stocked-6', 'warehouse-rack-stocked-3', 'warehouse-rack'];
  [-14, -12.7, -3, -1.7].forEach((z, r) =>
    [-22, -19.2, -16.4, -13.6, -10.8, 2.2, 5, 7.8, 10.6, 13.4].forEach((x, k) =>
      n.push(
        prefab(racks[(r + k) % 3], x, z, {
          id: `s2-rack-${r + 1}-${k + 1}`,
          ...(r % 2 ? { yaw: 180 } : {}),
        }),
      ),
    ),
  );
  n.push(prefab('forklift', -4, 8, { id: 's2-forklift', yaw: 20 }));
  n.push(prefab('freight-crate', -18, 10, { id: 's2-pallet-1' }));
  n.push(prefab('freight-crate', -15.8, 10.4, { id: 's2-pallet-2', yaw: 12 }));
  n.push(prefab('metal-desk', of[0] + 4, of[3] - 1.2, { id: 's2-office-desk', yaw: 180 }));
  return n;
}

/**
 * The north checkpoint in map coordinates, on the checkpoint road (x `rx`, `w` wide).
 * @param {{ C: Record<string, any>, rx: number, w: number }} o
 */
export function checkpoint({ C, rx, w }) {
  const n = [];
  const [x0, x1] = [rx - w / 2 - 0.6, rx + w / 2 + 0.6];
  // the canopy over the lane, on four columns
  for (const [k, x, z] of [
    [1, x0, 9],
    [2, x1, 9],
    [3, x0, 19],
    [4, x1, 19],
  ])
    n.push(ided(`cp-column-${k}`, box(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 5.2, C.fence)));
  n.push(ided('cp-canopy', box(x0 - 0.6, 8.2, x1 + 0.6, 19.8, 5.2, 5.5, C.offices)));
  n.push(ided('cp-canopy-band', drawn(x0 - 0.62, 8.18, x1 + 0.62, 19.82, 4.9, 5.2, C.crane)));
  // (the graded road stands about 0.2 m over the map's zero here, as the booth does)
  n.push(prefab('boom-barrier', rx, 11, { id: 'cp-boom' }, 0.25));
  // the guardhouse west of the lane
  const gh = [x0 - 9.5, 12, x0 - 2.5, 17];
  n.push(
    ...roomWalls({
      floor: '#9a958a',
      floorTop: 0.3, // over the road's grading here (about 0.2 m), which it stands in
      rooms: [{ r: gh, yb: 0, yt: 3 }],
      openings: [
        { axis: 'z', c: gh[2], at: 15.5, w: 1.1, y: 0, h: 2.1, door: doorOf(C, 'Guardhouse') },
        { axis: 'z', c: gh[2], at: 13.2, w: 1.6, y: 1, h: 1.1, glass: C['ship-glass'] },
        { axis: 'x', c: gh[1], at: gh[0] + 3.5, w: 2.4, y: 1, h: 1.1, glass: C['ship-glass'] },
      ],
      inside: C.offices,
      outside: C.offices,
    }).map((wl, j) => ({ ...wl, id: `cp-guardhouse-wall-${j + 1}` })),
  );
  n.push(
    ided(
      'cp-guardhouse-roof',
      box(gh[0] - 0.2, gh[1] - 0.2, gh[2] + 0.2, gh[3] + 0.2, 3, 3.25, C.offices),
    ),
  );
  n.push(prefab('metal-desk', gh[0] + 3.5, gh[1] + 1, { id: 'cp-guardhouse-desk' }));
  n.push(prefab('locker-bank', gh[0] + 0.6, gh[3] - 1.5, { id: 'cp-guardhouse-lockers', yaw: 90 }));
  // palisade wings out from the lane either side
  for (let k = 0; k < 4; k++) {
    n.push(prefab('palisade-fence', gh[0] - 1.55 - k * 3.1, 8, { id: `cp-fence-w-${k + 1}` }));
    // the first panel stands on the road's graded edge
    n.push(
      prefab('palisade-fence', x1 + 4.55 + k * 3.1, 8, { id: `cp-fence-e-${k + 1}` }, k ? 0 : 0.12),
    );
  }
  return n;
}
