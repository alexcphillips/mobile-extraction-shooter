// The Port's back lane (the user's call: the image's small buildings between the Maintenance
// Facility and the Harbor Offices), used by gen-port.mjs. Three unlike neighbors along the
// road, each its own shape, height, roof and setback (the user's rule: asymmetry and unique
// buildings, never a row of equal units):
//
// - The welding shop: a tall hall under a pitched roof, its big door to the road, a low
//   lean-to store along its west end; a door at the back, so it's a way through.
// - The tire shop: an L, its wing out toward the road, a canopy over the forecourt in the
//   L's corner; the tire bay in the wing, the office and stock in the main block.
// - The scrap yard: a palisade round a yard of wrecks and skips, its gate to the road and a
//   gap at the back, the scrap dealer's office in a back corner.
//
// Each is built in its own frame (x along the road, z across it, origin at its middle on the
// ground; the road on +z) and placed in gen-port. No loot yet: loot comes last, from the user.
import { buildingKit } from './mapkit/building.mjs';
import { box, prefab } from './mapkit/nodes.mjs';
import { FLOOR_TOP, roomWalls, union } from './mapkit/rooms.mjs';
import { hut } from './port-small.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const win = (C, axis, c, at, w, y = 1.2) => ({ axis, c, at, w, y, h: 1.2, glass: C['ship-glass'] });

/** The welding shop, L × D, its hall H tall under a pitched roof; the lean-to on −x. */
export function weldingShop({ C, id, L = 16, D = 11, H = 5.5 }) {
  const out = [];
  const [hx, hz] = [L / 2, D / 2];
  const LEAN = 4; // the lean-to's depth out from the hall's west wall
  out.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [
        { r: [-hx, -hz, hx, hz], yb: 0, yt: H },
        { r: [-hx - LEAN, -hz + 2, -hx, hz - 3], yb: 0, yt: 2.8 },
      ],
      openings: [
        { axis: 'x', c: hz, at: 2.5, w: 4.2, y: 0, h: 4 },
        {
          axis: 'x',
          c: -hz,
          at: hx - 2,
          w: 1.1,
          y: 0,
          h: 2.1,
          door: doorOf(C, 'Welding shop back'),
        },
        { axis: 'z', c: -hx, at: -1, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Welding shop store') },
        {
          axis: 'z',
          c: -hx - LEAN,
          at: -0.5,
          w: 1,
          y: 0,
          h: 2.1,
          door: doorOf(C, 'Welding shop lean-to'),
        },
        win(C, 'x', hz, -4.5, 3, 1.4),
        win(C, 'z', hx, 0, 4, 2.4),
        win(C, 'x', -hz, -3, 3, 2.6),
      ],
      inside: C['ship-inside'],
      outside: '#8f8a80',
    }),
  );
  const { roof } = buildingKit({ C: {} });
  out.push(
    ...roof(`${id}-roof`, -hx, hx, -hz, hz, H, 22, { roof: '#6a4a3a', gable: '#8f8a80' }).nodes,
  );
  out.push(
    ided(`${id}-lean-roof`, box(-hx - LEAN - 0.3, -hz + 1.7, -hx, hz - 2.7, 2.8, 3, '#5d5b57')),
  );
  // the hall: a car in for work by the door, the plate stack and the tools down the back
  out.push(prefab('car', 3.5, 0.6, { id: `${id}-car`, yaw: 90 }));
  out.push(prefab('tool-chest', -hx + 0.6, -hz + 0.6, { id: `${id}-tools-1` }));
  out.push(prefab('tool-chest-open', -hx + 1.6, -hz + 0.6, { id: `${id}-tools-2` }));
  out.push(prefab('metal-shelving', -2, -hz + 0.4, { id: `${id}-shelf` }));
  out.push(ided(`${id}-plates`, box(1, -hz + 0.3, 4.6, -hz + 1.5, 0, 1.1, '#5f6468')));
  out.push(prefab('steel-barrel', hx - 0.7, hz - 0.8, { id: `${id}-drum-1` }));
  out.push(prefab('steel-barrel', hx - 0.7, hz - 1.7, { id: `${id}-drum-2` }));
  // the lean-to: the gas bottles' store
  out.push(prefab('metal-shelving', -hx - LEAN + 0.4, 0, { id: `${id}-store-shelf`, yaw: 90 }));
  out.push(prefab('steel-barrel', -hx - 1, -hz + 2.8, { id: `${id}-store-drum` }));
  return out;
}

/**
 * The tire shop, an L: the main block across the back, the wing out toward the road at +x;
 * the canopy over the forecourt in the L's corner.
 */
export function tireShop({ C, id, h = 3.4 }) {
  const out = [];
  // the main block x −6..1, z −4..4; the bay x 1..6, z −4..9, taller, out toward the road
  out.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms: [
        { r: [-6, -4, 1, 4], yb: 0, yt: h },
        { r: [1, -4, 6, 9], yb: 0, yt: h + 0.8 },
      ],
      openings: [
        { axis: 'x', c: 9, at: 3.5, w: 3.4, y: 0, h: 3.2 },
        { axis: 'x', c: 4, at: -3, w: 1.2, y: 0, h: 2.1, door: doorOf(C, 'Tire shop front') },
        { axis: 'z', c: 1, at: -1.5, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Tire shop bay') },
        { axis: 'x', c: -4, at: -4.5, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Tire shop back') },
        win(C, 'x', 4, -0.4, 2),
        win(C, 'z', -6, 0, 2),
      ],
      inside: C['ship-inside'],
      outside: '#c9b48a',
    }),
  );
  out.push(ided(`${id}-roof`, box(-6.3, -4.3, 1, 4.3, h, h + 0.25, '#4f6d8a')));
  out.push(ided(`${id}-bay-roof`, box(1, -4.3, 6.3, 9.3, h + 0.8, h + 1.05, '#4f6d8a')));
  // the canopy over the forecourt on two posts, out of reach
  out.push(ided(`${id}-canopy`, box(-6.3, 4, 1, 7.4, 2.9, 3.05, '#c94a3a')));
  for (const [k, x] of [
    [1, -5.9],
    [2, -1.5],
  ])
    out.push(ided(`${id}-canopy-post-${k}`, box(x - 0.1, 7, x + 0.1, 7.2, 0, 2.9, C.fence)));
  // the office and stock
  out.push(prefab('metal-desk', -4.2, 2.8, { id: `${id}-desk` }));
  out.push(prefab('metal-shelving', -5.4, -2.5, { id: `${id}-shelf-1`, yaw: 90 }));
  out.push(prefab('metal-shelving', -1, -3.6, { id: `${id}-shelf-2` }));
  // the bay: tires along its wall (a tire stands on its edge; its origin is 0.4 m below)
  for (const [k, z] of [
    [1, -2.8],
    [2, -1],
    [3, 0.8],
  ])
    out.push(prefab('truck-tire-1', 5.2, z, { id: `${id}-tire-${k}`, yaw: 90 }, 0.4));
  return out;
}

/** A node moved by (dx, dz) in its frame. */
const shift = (n, dx, dz) => {
  const [x, y, z] = n.pos ?? [0, 0, 0];
  return { ...n, pos: [x + dx, y, z + dz] };
};

/** The scrap yard, W × D: a palisade with its gate on +z and a gap at the back. */
export function scrapYard({ C, id, W = 20, D = 14 }) {
  const out = [];
  const [hx, hz] = [W / 2, D / 2];
  const SEG = 3.1;
  const run = (side, from, to, at, alongZ, gaps) => {
    const n = Math.floor((to - from) / SEG);
    const pad = (to - from - n * SEG) / 2;
    for (let k = 0; k < n; k++) {
      if (gaps.includes(k)) continue;
      const t = from + pad + SEG * (k + 0.5);
      const [x, z] = alongZ ? [at, t] : [t, at];
      out.push(
        prefab('palisade-fence', x, z, {
          id: `${id}-fence-${side}-${k + 1}`,
          ...(alongZ ? { yaw: 90 } : {}),
        }),
      );
    }
  };
  run('front', -hx, hx, hz, false, [1, 2]); // the gate, off center
  run('back', -hx, hx, -hz, false, [4]);
  run('w', -hz + 0.3, hz - 0.3, -hx, true, []);
  run('e', -hz + 0.3, hz - 0.3, hx, true, []);
  // the yard's worn concrete, round the office (which has its own floor)
  const office = [hx - 9.1, -hz + 0.6, hx - 0.9, -hz + 5.8];
  out.push(
    ...union([[-hx, -hz, hx, hz]], [office], 0, FLOOR_TOP, '#77736b', { collide: false }).map(
      (b, k) => ided(`${id}-yard-${k + 1}`, b),
    ),
  );
  // the dealer's office in the back east corner
  out.push(
    ...hut({ C, id: `${id}-office`, name: 'Scrap office', L: 8, D: 5 }).map((n) =>
      shift(n, hx - 5, -hz + 3.2),
    ),
  );
  // wrecks and skips across the yard: cover with a reason to be here
  out.push(prefab('car-crash-through-barrier', -5, -2, { id: `${id}-wreck-1`, yaw: 75 }));
  out.push(prefab('car', 1.5, 2.6, { id: `${id}-wreck-2`, yaw: 20 }));
  out.push(prefab('skip-bin', -6.5, 4.4, { id: `${id}-skip-1` }));
  out.push(prefab('skip-bin', -1.5, -5.1, { id: `${id}-skip-2` }));
  out.push(prefab('concrete-wall-panel', 6.5, 3.6, { id: `${id}-panel`, yaw: 30 }));
  return out;
}
