// The Port's back lane (the user's call: the image's small buildings between the Maintenance
// Facility and the Ferry Terminal), used by gen-port.mjs. Three unlike neighbors along the
// road, each its own shape, height, roof and setback (the user's rule: asymmetry and unique
// buildings, never a row of equal units):
//
// - The welding shop: a tall hall under a pitched roof, its big door to the road, a low
//   lean-to store along its west end; a door at the back, so it's a way through.
// - The tire shop: an L, its wing out toward the road, a canopy over the forecourt in the
//   L's corner; the tire bay in the wing, the office and stock in the main block.
// - The fish smokehouse (scripts/port-smokehouse.mjs; it was a scrap yard, which the lockup
//   court's compound already is).
//
// Each is built in its own frame (x along the road, z across it, origin at its middle on the
// ground; the road on +z) and placed in gen-port. Outsides: port-backlane-exterior.mjs. Loot: scripts/port-loot.mjs.
import { buildingKit } from './mapkit/building.mjs';
import { box, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { TIRE_LOOK, WELD_LOOK, tireOutside, weldingOutside } from './port-backlane-exterior.mjs';

const ided = (id, node) => ({ id, ...node });
const doorOf = (C, name) => ({ color: C.fence, name });
const win = (C, axis, c, at, w, y = 1.2) => ({ axis, c, at, w, y, h: 1.2, glass: C['ship-glass'] });

/** The welding shop, L × D, its hall H tall under a pitched roof; the lean-to on −x. */
export function weldingShop({ C, id, L = 16, D = 11, H = 5.5 }) {
  const out = [];
  const [hx, hz] = [L / 2, D / 2];
  const LEAN = 4; // the lean-to's depth out from the hall's west wall
  const rooms = [
    { r: [-hx, -hz, hx, hz], yb: 0, yt: H },
    { r: [-hx - LEAN, -hz + 2, -hx, hz - 3], yb: 0, yt: 2.8 },
  ];
  out.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms,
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
      outside: WELD_LOOK.wall,
    }),
  );
  const { roof } = buildingKit({ C: {} });
  const top = roof(`${id}-roof`, -hx, hx, -hz, hz, H, 22, {
    roof: WELD_LOOK.roof,
    gable: WELD_LOOK.sheet,
  });
  out.push(...top.nodes);
  out.push(...weldingOutside({ id, nodes: out, rooms, half: [hx, hz], H, LEAN, ridge: top.ridge }));
  // the hall: a car in for work, driven in at the door; the tools and the plate rack down
  // the back; the welding bay in the front corner by the gas, screened off from the car
  out.push(prefab('car', 2.5, 0.8, { id: `${id}-car` }));
  out.push(prefab('tool-chest', -hx + 0.6, -hz + 0.6, { id: `${id}-tools-1` }));
  out.push(prefab('tool-chest-open', -hx + 1.6, -hz + 0.6, { id: `${id}-tools-2` }));
  out.push(prefab('metal-shelving', -2, -hz + 0.4, { id: `${id}-shelf` }));
  out.push(prefab('plate-rack-a-frame', 1.8, -hz + 1.2, { id: `${id}-plates` }));
  out.push(prefab('gas-cylinder-cage', -hx + 0.7, 2.6, { id: `${id}-gas`, yaw: 90 }));
  out.push(prefab('fab-table', -4.4, 2.2, { id: `${id}-table`, yaw: 90 }));
  for (const [k, z] of [
    [1, 0.6],
    [2, 3.1],
  ])
    out.push(
      prefab('frosted-screen', -2.1, z, {
        id: `${id}-screen-${k}`,
        yaw: 90,
        colors: { frost: '#7a3b2c', accent: '#5f2c22' },
      }),
    );
  out.push(prefab('workbench', -1.5, hz - 0.65, { id: `${id}-bench`, yaw: 180 }));
  out.push(prefab('engine-stand', -5.4, hz - 0.8, { id: `${id}-engine` }));
  out.push(prefab('hydraulic-press', hx - 0.7, -1.2, { id: `${id}-press`, yaw: -90 }));
  out.push(prefab('steel-barrel', hx - 0.7, hz - 0.8, { id: `${id}-drum-1` }));
  out.push(prefab('steel-barrel', hx - 0.7, hz - 1.7, { id: `${id}-drum-2` }));
  // the lean-to: the gas bottles' store
  out.push(prefab('metal-shelving', -hx - LEAN + 0.4, 1.75, { id: `${id}-store-shelf`, yaw: 90 }));
  out.push(prefab('steel-barrel', -hx - 0.5, -hz + 2.55, { id: `${id}-store-drum` }));
  out.push(prefab('electrical-cabinet', -hx - 2.8, -hz + 2.35, { id: `${id}-store-electrics` }));
  return out;
}

/**
 * The tire shop, an L: the main block across the back, the wing out toward the road at +x;
 * the canopy over the forecourt in the L's corner.
 */
export function tireShop({ C, id, h = 3.4 }) {
  const out = [];
  // the main block x −6..1, z −4..4; the bay x 1..6, z −4..9, taller, out toward the road
  const rooms = [
    { r: [-6, -4, 1, 4], yb: 0, yt: h },
    { r: [1, -4, 6, 9], yb: 0, yt: h + 0.8 },
  ];
  out.push(
    ...roomWalls({
      floor: '#8a8780',
      rooms,
      openings: [
        { axis: 'x', c: 9, at: 3.5, w: 3.4, y: 0, h: 3.2 },
        { axis: 'x', c: 4, at: -3, w: 1.2, y: 0, h: 2.1, door: doorOf(C, 'Tire shop front') },
        { axis: 'z', c: 1, at: -1.5, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Tire shop bay') },
        { axis: 'x', c: -4, at: -4.5, w: 1, y: 0, h: 2.1, door: doorOf(C, 'Tire shop back') },
        win(C, 'x', 4, -0.4, 2),
        win(C, 'z', -6, 0, 2),
      ],
      inside: C['ship-inside'],
      outside: TIRE_LOOK.wall,
    }),
  );
  out.push(ided(`${id}-roof`, box(-6.3, -4.3, 1, 4.3, h, h + 0.25, TIRE_LOOK.roof)));
  out.push(ided(`${id}-bay-roof`, box(1, -4.3, 6.3, 9.3, h + 0.8, h + 1.05, TIRE_LOOK.roof)));
  // the canopy over the forecourt on two posts, out of reach
  out.push(ided(`${id}-canopy`, box(-6.3, 4, 1, 7.4, 2.9, 3.05, TIRE_LOOK.white)));
  for (const [k, x] of [
    [1, -5.9],
    [2, -1.5],
  ])
    out.push(ided(`${id}-canopy-post-${k}`, box(x - 0.1, 7, x + 0.1, 7.2, 0, 2.9, C.fence)));
  out.push(...tireOutside({ id, nodes: out, rooms, h }));
  // the shop: the counter facing the door, its register and price board on the clerk's side,
  // the tires on show along the bay's wall, two chairs to wait on; a lane from the front door
  // past the counter to the back one
  out.push(prefab('tire-counter', -1.5, -0.6, { id: `${id}-counter` }));
  out.push(prefab('cash-register', -1.9, -0.65, { id: `${id}-till`, yaw: 180 }, 0.99));
  out.push(prefab('tire-display-rack', 0.5, 1.9, { id: `${id}-display`, yaw: -90 }));
  out.push(prefab('tire-price-board', -2.6, -3.88, { id: `${id}-prices` }, 1.4));
  for (const [k, z] of [1.5, 2.3].entries())
    out.push(prefab('folding-chair', -5.45, z, { id: `${id}-wait-${k + 1}`, yaw: 90 }));
  out.push(prefab('metal-shelving', -5.4, -2.5, { id: `${id}-shelf-1`, yaw: 90 }));
  out.push(prefab('metal-shelving', -1, -3.6, { id: `${id}-shelf-2` }));
  // the bay: a car up on the lift, set toward the far wall so a lane runs in past it
  out.push(prefab('car-lift', 4, 3.6, { id: `${id}-lift` }));
  return out;
}
