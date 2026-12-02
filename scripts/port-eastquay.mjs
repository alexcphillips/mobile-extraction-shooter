// The Port's east quay cluster (the user's call: the small buildings the image shows between
// the Shipyard Workshop and the east quay), used by gen-port.mjs: a row along the quay, fronts
// to the water, between the East and Boat extractions, so a stop on the way out is contested.
// Each is built in its own frame (x along its length, z across it, origin at its middle on the
// ground; its front +z) and turned onto the map there:
//
// - The chandlery: the shop at the front (counter, shelves of stock), the store behind it;
//   doors front and back, so it's a way through.
// - The net and rope store: a long shed with its wide door to the quay and a side door, nets
//   piled along the back, rope reels and crates.
// - The harbor office: the hut (scripts/port-small.mjs).
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const win = (C, axis, c, at, w) => ({ axis, c, at, w, y: 1, h: 1.2, glass: C['ship-glass'] });

/** The chandlery, L × D, front on +z: the shop across the front, the store behind. */
export function chandlery({ C, id, name, L = 14, D = 9, h = 3.2 }) {
  const out = [];
  const [hx, hz] = [L / 2, D / 2];
  const BZ = hz - 5.5; // the shop's back wall
  out.push(
    ...roomWalls({
      floor: '#7d6a52',
      rooms: [
        { r: [-hx, BZ, hx, hz], yb: 0, yt: h },
        { r: [-hx, -hz, hx, BZ], yb: 0, yt: h },
      ],
      openings: [
        { axis: 'x', c: hz, at: -hx + 2.5, w: 1.4, y: 0, h: 2.2, door: doorOf(C, `${name} front`) },
        { axis: 'x', c: BZ, at: hx - 2, w: 1.1, y: 0, h: 2.1, door: doorOf(C, `${name} store`) },
        { axis: 'x', c: -hz, at: -hx + 2, w: 1.1, y: 0, h: 2.1, door: doorOf(C, `${name} back`) },
        win(C, 'x', hz, 1.5, 4),
        win(C, 'z', hx, hz - 2.5, 2),
        win(C, 'z', -hx, hz - 2.5, 2),
      ],
      inside: C['ship-inside'],
      outside: '#d8d2c4',
    }),
  );
  out.push(
    ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['red-roof'])),
  );
  out.push(ided(`${id}-sign`, drawn(-2.5, hz + 0.1, 2.5, hz + 0.2, h - 0.9, h - 0.2, '#2f5566')));
  // the shop: the counter by the door, shelves down the middle and along the back wall
  out.push(prefab('shop-counter', -hx + 2.2, BZ + 1.2, { id: `${id}-counter` }));
  out.push(prefab('cash-register', -hx + 2.6, BZ + 1.2, { id: `${id}-till` }, 1));
  out.push(prefab('store-shelf', 1.5, BZ + 2.7, { id: `${id}-shelf-1` }));
  out.push(prefab('store-shelf-low', 4.8, BZ + 2.7, { id: `${id}-shelf-2` }));
  out.push(prefab('retail-wall-shelf', 2.8, BZ + 0.4, { id: `${id}-wall-shelf`, yaw: 180 }));
  // the store: stock on shelving and pallets, a clear way from its door to the back door
  out.push(prefab('metal-shelving', hx - 0.5, -hz + 1.5, { id: `${id}-store-shelf-1`, yaw: -90 }));
  out.push(prefab('metal-shelving', 1, -hz + 0.4, { id: `${id}-store-shelf-2` }));
  out.push(prefab('stock-crate', 3.6, -hz + 0.8, { id: `${id}-stock-1` }));
  out.push(prefab('stock-crate', 3.6, -hz + 2.1, { id: `${id}-stock-2`, yaw: 90 }));
  return out;
}

/**
 * The net and rope store, L × D, front on +z: one long room, its wide door to the quay, a
 * side door at −x; nets piled along the back wall, rope reels and crates.
 */
export function netStore({ C, id, name, L = 12, D = 5, h = 3.6 }) {
  const out = [];
  const [hx, hz] = [L / 2, D / 2];
  out.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'x', c: hz, at: 1.5, w: 3.4, y: 0, h: 3 },
        { axis: 'z', c: -hx, at: 0, w: 1, y: 0, h: 2.1, door: doorOf(C, `${name} side`) },
        win(C, 'x', -hz, -3, 1.4),
      ],
      inside: C.offices,
      outside: '#e2ded4',
    }),
  );
  out.push(
    ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.5, h, h + 0.25, '#5d5b57')),
  );
  // nets piled along the back wall (low, drawn), the reels and crates that stop shots
  for (const [k, x0, x1, top] of [
    [1, -hx + 0.3, -1.5, 0.6],
    [2, 0.5, hx - 0.3, 0.45],
  ])
    out.push(ided(`${id}-nets-${k}`, drawn(x0, -hz + 0.2, x1, -hz + 1.3, 0, top, '#4a6b3a')));
  out.push(prefab('cable-drum-small', -hx + 1.2, hz - 1, { id: `${id}-reel-1` }));
  out.push(prefab('cable-drum-small', -hx + 2.3, hz - 1.2, { id: `${id}-reel-2`, yaw: 40 }));
  out.push(prefab('stock-crate', hx - 1, hz - 1, { id: `${id}-crate-1` }));
  out.push(prefab('crate', hx - 2.3, hz - 0.8, { id: `${id}-crate-2` }));
  return out;
}
