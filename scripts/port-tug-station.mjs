// The tug base's station (the user's pick: a tug base where the East Quay's shops were), used
// by gen-port.mjs. Built in its own frame: x along it (+x the north end), z across it, its
// front (+z) to the water and the tugs, origin at its middle on the ground.
//
// - Ground floor: the crew mess and galley at the north end (doors to the apron and the yard),
//   the hall and its stair in the middle (front door), the locker room (back door to the yard)
//   and two single all-gender restrooms off it at the south end.
// - Upstairs: a corridor along the back from the stair; two bunk rooms and the skipper's cabin
//   along the front; the dispatcher's office at the north end, glazed to the tugs, its door
//   out onto a balcony over the apron with a steel stair down the north end, so upstairs has
//   two ways down.
// - Its own look, the tug fleet's: white render, a red band (the tugs' boot top), a low gable,
//   TUG BASE along the front.
//
// What looks structural collides; the roof is out of reach. No loot: the user's.
import { buildingKit } from './mapkit/building.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { facade } from './port-works-exterior.mjs';

export const TUG_STATION_LOOK = {
  render: '#ebe8e0',
  inside: '#d6d1c5',
  floor: '#8f8b82',
  slab: '#8a8478',
  steel: '#3b3e42',
  red: '#b23a2e',
  roof: '#4d5257',
};
const F = 3.2; // the upper floor
const TOP = 6.4; // the eaves
const ided = (id, node) => ({ id, ...node });

/** The station's nodes, in its frame. */
export function tugStation({ C }) {
  const L = TUG_STATION_LOOK;
  const out = [];
  const door = (name) => ({ color: C.fence, name });
  const glass = C['ship-glass'];
  const put = (name, x, z, id, yaw = 0, y = 0) =>
    out.push(prefab(name, x, z, { id: `ts-${id}`, ...(yaw ? { yaw } : {}) }, y));
  const g = 0.95; // a window's sill over its floor
  out.push(
    ...roomWalls({
      floor: L.floor,
      rooms: [
        { r: [3, -5, 13, 5], yb: 0, yt: F }, // mess and galley
        { r: [-3.5, -5, 3, 5], yb: 0, yt: F }, // hall and stair
        { r: [-9, -5, -3.5, 5], yb: 0, yt: F }, // locker room
        { r: [-13, -5, -9, 0], yb: 0, yt: F }, // restroom 1
        { r: [-13, 0, -9, 5], yb: 0, yt: F }, // restroom 2
        { r: [3, -5, 13, 5], yb: F, yt: TOP }, // dispatcher's office
        { r: [-13, -5, 3, -1.6], yb: F, yt: TOP }, // corridor
        { r: [-13, -1.6, -7, 5], yb: F, yt: TOP }, // bunk room 1
        { r: [-7, -1.6, -1, 5], yb: F, yt: TOP }, // bunk room 2
        { r: [-1, -1.6, 3, 5], yb: F, yt: TOP }, // the skipper's cabin
      ],
      // Openings on one wall line don't overlap along it, whatever the storey.
      openings: [
        // front (+z, the water)
        { axis: 'x', c: 5, at: 0.25, w: 1.2, y: 0, h: 2.2, door: door('Tug station') },
        { axis: 'x', c: 5, at: 9, w: 1.2, y: 0, h: 2.2, door: door('Crew mess') },
        { axis: 'x', c: 5, at: 5.5, w: 1.6, y: g, h: 1.3, glass },
        { axis: 'x', c: 5, at: 11.8, w: 1.2, y: g, h: 1.3, glass },
        { axis: 'x', c: 5, at: -6, w: 1.4, y: g, h: 1.3, glass },
        { axis: 'x', c: 5, at: -12.2, w: 0.6, y: 1.6, h: 0.5, glass },
        { axis: 'x', c: 5, at: 3.9, w: 1, y: F, h: 2.1, door: door('Balcony') },
        { axis: 'x', c: 5, at: 7.4, w: 1.8, y: F + g, h: 1.3, glass },
        { axis: 'x', c: 5, at: 10.3, w: 1, y: F + g, h: 1.3, glass },
        { axis: 'x', c: 5, at: -9.5, w: 1.2, y: F + g, h: 1.3, glass },
        { axis: 'x', c: 5, at: -3.5, w: 1.2, y: F + g, h: 1.3, glass },
        { axis: 'x', c: 5, at: 1.7, w: 1, y: F + g, h: 1.3, glass },
        // back (−z, the yard)
        { axis: 'x', c: -5, at: -6.3, w: 1.1, y: 0, h: 2.2, door: door('Locker room yard') },
        { axis: 'x', c: -5, at: 6, w: 1.1, y: 0, h: 2.2, door: door('Crew mess yard') },
        { axis: 'x', c: -5, at: 8.5, w: 1.4, y: g, h: 1.3, glass },
        { axis: 'x', c: -5, at: 10.5, w: 1.4, y: F + g, h: 1.3, glass },
        { axis: 'x', c: -5, at: -10, w: 1, y: F + g, h: 1.3, glass },
        { axis: 'x', c: -5, at: -4.6, w: 1, y: F + g, h: 1.3, glass },
        // the ends
        { axis: 'z', c: 13, at: -3, w: 1.6, y: g, h: 1.3, glass },
        { axis: 'z', c: -13, at: 1.5, w: 1.2, y: F + g, h: 1.3, glass },
        // inside
        { axis: 'z', c: 3, at: 0, w: 1, y: 0, h: 2.1, door: door('Hall to mess') },
        { axis: 'z', c: 3, at: -2.75, w: 1, y: F, h: 2.1, door: door("Dispatcher's office") },
        { axis: 'z', c: -3.5, at: 1, w: 1, y: 0, h: 2.1, door: door('Locker room') },
        {
          axis: 'z',
          c: -9,
          at: -2.5,
          w: 1,
          y: 0,
          h: 2.1,
          door: { ...door('Restroom'), vacancy: true },
        },
        {
          axis: 'z',
          c: -9,
          at: 2.5,
          w: 1,
          y: 0,
          h: 2.1,
          door: { ...door('Restroom'), vacancy: true },
        },
        { axis: 'x', c: -1.6, at: -10, w: 0.9, y: F, h: 2.1, door: door('Bunk room') },
        { axis: 'x', c: -1.6, at: -4, w: 0.9, y: F, h: 2.1, door: door('Bunk room') },
        { axis: 'x', c: -1.6, at: 1, w: 0.9, y: F, h: 2.1, door: door("Skipper's cabin") },
      ],
      inside: L.inside,
      outside: L.render,
    }),
  );
  // the upper floor, the stair's hole along the back wall; the ceiling (the roof stands on it).
  // The stair rises west from the hall's east end, so it lands in the corridor, clear of the
  // walls, and the hall's wall closes the hole's east end upstairs.
  const hole = [-3.24, -4.9, 2.88, -3.75];
  const foot = 1.88; // the stair's foot, with a meter of floor before the hall's east wall
  // (the slab's hole a little wider than the stair, for the rail up its open side)
  out.push(
    ...union(
      [[-13, -5, 13, 5]],
      [[hole[0], hole[1], hole[2], hole[3] + 0.2]],
      F - 0.2,
      F,
      L.slab,
    ).map((b, k) => ided(`ts-floor-${k + 1}`, b)),
  );
  out.push(ided('ts-ceiling', box(-13.1, -5.1, 13.1, 5.1, TOP, TOP + 0.2, L.inside)));
  out.push({
    type: 'stairs',
    id: 'ts-stairs',
    color: L.steel,
    pos: [(hole[0] + foot) / 2, 0, (hole[1] + hole[3]) / 2],
    yaw: -90,
    size: [hole[3] - hole[1], F, foot - hole[0]],
    thickness: 0.2,
  });
  out.push(
    ...railing(
      'ts-stairs-rail',
      [foot - 0.05, hole[3] + 0.08],
      [hole[0], hole[3] + 0.08],
      0,
      L.steel,
      F,
    ),
  );
  out.push(
    ...railing(
      'ts-hole-rail',
      [hole[0] + 0.05, hole[3] + 0.25],
      [hole[2] - 0.05, hole[3] + 0.25],
      F,
      L.steel,
    ),
  );

  // the balcony along the office's front and its stair down the north end
  out.push(ided('ts-balcony', box(3, 5.1, 14.3, 6.9, F - 0.2, F, L.steel)));
  out.push(...railing('ts-balcony-rail-e', [3.05, 6.85], [14.25, 6.85], F, L.red));
  out.push(...railing('ts-balcony-rail-s', [3.05, 5.15], [3.05, 6.8], F, L.red));
  out.push(...railing('ts-balcony-rail-n', [14.25, 5.15], [14.25, 6.8], F, L.red));
  out.push({
    type: 'stairs',
    id: 'ts-ext-stairs',
    color: L.steel,
    pos: [13.7, 0, 5.1 - 2.56],
    size: [1.2, F, 5.12],
    thickness: 0.2,
  });
  out.push(...railing('ts-ext-stairs-rail', [14.35, -0.02], [14.35, 5.05], 0, L.red, F));

  // ---------------------------------------------------------------- the rooms
  // the mess and galley
  put('table-and-chairs', 7.2, 0.6, 'mess-table-1');
  put('table-and-chairs', 10.5, 1.5, 'mess-table-2');
  put('steel-sink', 11.9, -4.58, 'galley');
  put('kitchen-run', 9.7, -4.55, 'galley-run');
  put('vending-machine', 3.5, -3.4, 'mess-vending', 90);
  put('tv-unit', 3.4, 3.4, 'mess-tv', 90);
  put('couch', 5.5, 3.4, 'mess-couch', -90);
  put('dartboard', 12.7, 2.4, 'mess-darts', -90);
  // the hall, where the crews muster: the owners' tug in her case by the door, seats to wait
  // on, the oilskins and helmets by the locker room, the spare lines under the stair
  put('hull-model-case', 2.35, 3.1, 'hall-model', -90);
  put('waiting-seats', -2.8, 3.4, 'hall-seats', 90);
  put('floor-rug', 0.25, 3.7, 'hall-mat', 90);
  put('coat-rack', -3.39, -2.6, 'hall-oilskins', 90);
  put('ppe-shelf', -3.38, -0.8, 'hall-ppe', 90);
  put('mall-bench', -1.0, -2.6, 'hall-bench');
  put('rope-coil-pallet', -2.3, -4.2, 'hall-lines');
  put('notice-board', 2.88, -1.7, 'hall-board', -90);
  // the locker room and restrooms (toilets against the end wall, basins clear of the doors)
  put('locker-bank', -8, -4.65, 'lockers-1');
  put('locker-bank', -4.5, -4.65, 'lockers-2');
  put('mall-bench', -5.8, 1, 'bench');
  put('toilet', -12.55, -3.5, 'wc-1-toilet', 90);
  put('wash-basin', -11, -4.7, 'wc-1-basin');
  put('toilet', -12.55, 3.5, 'wc-2-toilet', 90);
  put('wash-basin', -11, 4.7, 'wc-2-basin', 180);
  // upstairs: the office over the tugs, the bunk rooms, the skipper's cabin
  put('monitor-desk', 7.6, 4.4, 'office-desk', 180, F);
  put('office-chair', 7.6, 3.4, 'office-chair', 0, F);
  put('metal-shelving', 12.7, -2, 'office-shelf', -90, F);
  put('notice-board', 5.5, -4.88, 'office-tides', 0, F);
  put('bunk-bed', -12.4, 1.5, 'bunk-1a', 0, F);
  put('bunk-bed', -10.6, 1.5, 'bunk-1b', 0, F);
  put('bunk-bed', -6.4, 1.5, 'bunk-2a', 0, F);
  put('bunk-bed', -1.6, 1.5, 'bunk-2b', 0, F);
  put('bed-double', 0.4, 3.75, 'skipper-bed', 0, F);
  put('metal-desk', 2.2, 1.0, 'skipper-desk', -90, F);
  return out;
}

/** The station's nodes with its outside added. */
export function withTugStationOutside(nodes) {
  const L = TUG_STATION_LOOK;
  const P = { base: '#4b5052', band: L.red, trim: '#3b3f42', roof: L.roof, glass: '#5d7b8c' };
  const { roof } = buildingKit({ C: {} });
  const out = [...facade('ts-ext', nodes, { color: L.render, mid: [0, 0], palette: P })];
  const top = TOP + 0.2;
  const r = roof('ts-ext-roof', -13.2, 13.2, -5.2, 5.2, top + 0.25, 18, {
    roof: L.roof,
    gable: L.render,
  });
  out.push(...r.nodes);
  out.push(ided('ts-ext-roof-fill', drawn(-13.19, -5.2, 13.19, 5.2, top, top + 0.17, L.render)));
  // TUG BASE along the front, over the bunk rooms' windows
  out.push(
    ...paint('TUG BASE', {
      at: [-5.5, 5.62, 5.1],
      out: [0, 1],
      cell: 0.13,
      color: L.red,
      off: 0.04,
    }),
  );
  return [...nodes, ...out];
}
