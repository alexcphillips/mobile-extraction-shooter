// The Port's truck yard round the Main Warehouse (the user's push for density:
// the small buildings the image shows there), used by gen-port.mjs. Each is built in its own
// frame (x along its length, z across it, origin at its middle on the ground; its front +z)
// and turned onto the map there:
//
// - The lockup court east of the warehouse is port-lockups.mjs's, in the warehouse's frame.
// - The tally sheds north of the upper avenue: open-fronted sheds with pallets in, cover
//   along the avenue's edge and somewhere to look from without being in the open.
// - The weighbridge: the plate in the ground beside the weighbridge hut.
// - The truckers' canteen west of the warehouse's loading bays: the dining room with its
//   counter, the kitchen behind, a washroom; doors front and back, so it's a way through.
//
// Loot: scripts/port-loot.mjs.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { TALLY_LOOK, tallyOutside } from './port-truckyard-exterior.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const win = (C, axis, c, at, w) => ({ axis, c, at, w, y: 1, h: 1.2, glass: C['ship-glass'] });

/** Shed `k` (0–2; its look, port-truckyard-exterior.mjs), open-fronted, L × D: three walls and a roof, pallets in its back half. */
export function tallyShed({ C, id, k = 0, L = 9, D = 5, h = 3.2 }) {
  const out = [];
  const [hx, hz] = [L / 2, D / 2];
  out.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [{ axis: 'x', c: hz, at: 0, w: L - 0.9, y: 0, h: h - 0.4 }],
      inside: C.offices,
      outside: TALLY_LOOK[k].wall,
    }),
  );
  out.push(...tallyOutside({ id, nodes: out, k, half: [hx, hz], h }));
  out.push(prefab('wood-pallet-boxes', -hx + 1.4, -hz + 1, { id: `${id}-boxes-1` }));
  out.push(prefab('wood-pallet-boxes', -hx + 2.9, -hz + 1, { id: `${id}-boxes-2`, yaw: 90 }));
  out.push(prefab('wood-pallet', hx - 1.6, -hz + 1, { id: `${id}-pallet` }));
  return out;
}

/** The weighbridge plate, L long along x: drawn on the ground, its ramps' edges darker. */
export function weighbridge({ C, id, L = 16, W = 3.4 }) {
  const [hx, hw] = [L / 2, W / 2];
  return [
    ided(`${id}-plate`, drawn(-hx, -hw, hx, hw, 0, 0.04, C.fence)),
    ided(`${id}-edge-1`, drawn(-hx - 0.3, -hw, -hx, hw, 0, 0.05, C['shed-dark'])),
    ided(`${id}-edge-2`, drawn(hx, -hw, hx + 0.3, hw, 0, 0.05, C['shed-dark'])),
  ];
}

/**
 * The truckers' canteen, L × D, front on +z: the dining room across the front with the
 * counter, the kitchen behind it at +x, a washroom behind at −x; the front door, and the
 * back door out of the kitchen, so it's a way through.
 */
export function canteen({ C, id, name, L = 15, D = 9, h = 3 }) {
  const out = [];
  const [hx, hz] = [L / 2, D / 2];
  const BZ = hz - 5; // the dining room's back wall
  const WX = -hx + 3; // the washroom's east wall
  out.push(
    ...roomWalls({
      floor: '#b8b2a4',
      rooms: [
        { r: [-hx, BZ, hx, hz], yb: 0, yt: h }, // dining
        { r: [WX, -hz, hx, BZ], yb: 0, yt: h }, // kitchen
        { r: [-hx, -hz, WX, BZ], yb: 0, yt: h }, // washroom
      ],
      openings: [
        { axis: 'x', c: hz, at: -hx + 2.5, w: 1.4, y: 0, h: 2.2, door: doorOf(C, `${name} front`) },
        { axis: 'x', c: BZ, at: hx - 1.5, w: 1, y: 0, h: 2.1, door: doorOf(C, `${name} kitchen`) },
        {
          axis: 'x',
          c: BZ,
          at: -hx + 1.5,
          w: 0.9,
          y: 0,
          h: 2.1,
          door: doorOf(C, `${name} washroom`),
        },
        { axis: 'x', c: -hz, at: hx - 2, w: 1, y: 0, h: 2.1, door: doorOf(C, `${name} back`) },
        win(C, 'x', hz, 0.5, 3),
        win(C, 'x', hz, hx - 2.2, 2.2),
        win(C, 'z', hx, hz - 2.5, 2),
        win(C, 'x', -hz, 0, 1.6),
      ],
      inside: C['ship-inside'],
      outside: '#9a8a6a',
    }),
  );
  out.push(
    ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['red-roof'])),
  );
  out.push(
    ided(
      `${id}-awning`,
      box(-hx + 0.5, hz + 0.1, hx - 0.5, hz + 1.6, h - 0.5, h - 0.35, '#8a4a3c'),
    ),
  );
  // dining: the counter along the back wall, tables down the front
  out.push(prefab('till-counter', 1.6, BZ + 0.9, { id: `${id}-counter` }));
  out.push(prefab('cash-register', 2.4, BZ + 0.9, { id: `${id}-till`, yaw: 180 }, 1.02));
  out.push(prefab('vending-machine', -hx + 0.6, BZ + 1.2, { id: `${id}-vending`, yaw: 90 }));
  for (const [k, x] of [
    [1, -3.2],
    [2, -0.6],
    [3, 4.4],
  ])
    out.push(prefab('cafe-table', x, hz - 1.3, { id: `${id}-table-${k}`, yaw: 90 }));
  // kitchen: the run along the back wall, the fridge, the sink
  out.push(prefab('kitchen-run', 0.5, -hz + 0.4, { id: `${id}-kitchen` }));
  out.push(prefab('steel-sink', 3.2, -hz + 0.42, { id: `${id}-sink` }));
  out.push(prefab('fridge-v2', WX + 0.9, BZ - 1, { id: `${id}-fridge`, yaw: 90 }));
  // washroom
  out.push(prefab('toilet', -hx + 1.5, -hz + 0.4, { id: `${id}-toilet` }));
  return out;
}
