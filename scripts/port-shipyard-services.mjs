// The Shipyard Workshop's services lean-to and pipe bridge (the user's call: the bay's east
// side by the ship was a blank wall and bare open ground), used by gen-port.mjs, in the
// workshop's frame (scripts/port-shipyard.mjs: the bay's east wall on x 66.1, its door at
// z 0; the slip's head about x 93, z 2 to 17).
//
// - The lean-to along the bay's east wall, either side of its door: the compressor house to
//   the north (the yard's air: two compressors, the receiver, the switchgear) and the gas
//   manifold room to the south (cylinder cages on the manifold, drums). Each has a door off the
//   porch and one out to the apron, so neither is a dead end. The door between them is under a
//   canopy. Nothing on it is in reach: the canopy and roofs are past a jump.
// - The pipe bridge from the compressor house out to the slip's head: air, gas and a cable
//   tray on cross-beams over head height, its posts solid, ending in a valve stand where the
//   welders' hoses go to the ship.
// - Under it, cover between the door and the slip, staggered so no line runs from the door to
//   the ship: a welding generator across the door's line, a gas cage at the slip's head, a
//   cable drum, a pallet stack, and the slip's genset north of the head, eye-height pieces on
//   the lines poi-review found down the slip's head and across the yard to her bow.
// - The wall south of the gas room: steel stock racked against it, so no stretch stays blank.
//
// Loot: scripts/port-loot.mjs.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const place = (id, name, x, z, yaw = 0, y = 0) => prefab(name, x, z, { id, yaw }, y);

/** Where the lean-to's two rooms stand, and their heights. */
const AIR = { r: [66.3, -14, 72.3, -2], yb: 0, yt: 4.2 };
const GAS = { r: [66.3, 2, 71.3, 10], yb: 0, yt: 3.6 };

/** The lean-to, the pipe bridge and the cover under it, in the workshop's frame. */
export function shipyardServices({ C }) {
  const n = [];
  const clad = C.workshop;
  const steel = C.fence;
  const dark = '#3b4044';
  const door = (name) => ({ color: steel, name });

  // ---- the lean-to: its walls (its back flush on the bay's), roofs, the canopy between
  n.push(
    ...roomWalls({
      rooms: [AIR, GAS],
      openings: [
        { axis: 'x', c: -2, at: 70.5, w: 1.2, y: 0, h: 2.2, door: door('Compressor house') },
        { axis: 'z', c: 72.3, at: -5, w: 1.2, y: 0, h: 2.2, door: door('Compressor house east') },
        { axis: 'x', c: 2, at: 70, w: 1.2, y: 0, h: 2.2, door: door('Gas manifold room') },
        { axis: 'z', c: 71.3, at: 7, w: 1.2, y: 0, h: 2.2, door: door('Gas manifold room east') },
      ],
      inside: '#b9b8b0',
      outside: clad,
      floor: '#8a8780',
    }).map((node, k) => ({ id: node.id ?? `ss-wall-${k + 1}`, ...node })),
  );
  n.push(ided('ss-roof-air', box(66.2, -14.1, 72.4, -1.9, 4.2, 4.4, dark)));
  n.push(ided('ss-roof-gas', box(66.2, 1.9, 71.4, 10.1, 3.6, 3.8, dark)));
  n.push(ided('ss-canopy', box(66.2, -1.9, 72.3, 1.9, 3.2, 3.35, dark)));
  n.push(ided('ss-canopy-light', drawn(68.8, -0.3, 69.6, 0.3, 3.1, 3.2, '#e8d9a0')));
  // the outside: a dark base band, the gas room's louvres and hazard diamond, the air main
  // coming out through the compressor house's wall into the bridge
  for (const [k, x0, z0, x1, z1] of [
    ['air-e', 72.4, -14.1, 72.45, -1.9],
    ['gas-e', 71.4, 1.9, 71.45, 10.1],
  ])
    n.push(ided(`ss-base-${k}`, drawn(x0, z0, x1, z1, 0, 0.6, dark)));
  for (let y = 1.4, k = 1; y < 3.0; y += 0.3, k++)
    n.push(ided(`ss-louvre-${k}`, drawn(71.45, 2.8, 71.5, 5.6, y, y + 0.12, dark)));
  n.push({
    id: 'ss-gas-sign',
    type: 'box',
    pos: [71.47, 2.2, 8.6],
    size: [0.03, 0.6, 0.6],
    pitch: 45,
    color: '#d9b23a',
    collide: false,
  });

  // the workshop's red-oxide band under their eaves, and ribbed sheet, clear of the doors
  for (const [k, x1, z0, z1, top, door, louvre] of [
    ['air', 72.4, -14.1, -1.9, 4.2, -5, null],
    ['gas', 71.4, 1.9, 10.1, 3.6, 7, [2.6, 5.8]],
  ]) {
    n.push(ided(`ss-band-${k}-e`, drawn(x1, z0, x1 + 0.05, z1, top - 0.3, top, '#7d4636')));
    for (let z = z0 + 0.6, j = 1; z < z1 - 0.3; z += 1, j++) {
      if (Math.abs(z - door) < 0.9 || (louvre && z > louvre[0] && z < louvre[1])) continue;
      n.push(
        ided(
          `ss-rib-${k}-${j}`,
          drawn(x1, z - 0.04, x1 + 0.04, z + 0.04, 0.6, top - 0.3, '#66757c'),
        ),
      );
    }
  }
  n.push(ided('ss-band-air-n', drawn(66.3, -14.15, 72.4, -14.1, 3.9, 4.2, '#7d4636')));
  n.push(ided('ss-base-air-n', drawn(66.3, -14.15, 72.4, -14.1, 0, 0.6, dark)));
  for (let x = 67, j = 1; x < 72; x += 1, j++)
    n.push(
      ided(`ss-rib-air-n-${j}`, drawn(x - 0.04, -14.14, x + 0.04, -14.1, 0.6, 3.9, '#66757c')),
    );

  // ---- inside the compressor house: two compressors, the receiver, the switchgear
  n.push(place('ss-compressor-1', 'refrigeration-compressor', 68.2, -11));
  n.push(place('ss-compressor-2', 'refrigeration-compressor', 68.2, -7));
  n.push(place('ss-switchgear', 'switchgear-cabinet', 68, -13.4));
  n.push({
    type: 'cylinder',
    id: 'ss-receiver',
    pos: [71.2, 0.04, -12.6],
    radius: 0.55,
    height: 2.4,
    color: '#2f5f8a',
    sides: 12,
  });
  // ---- inside the gas room: cages on the manifold along the back wall, a drum pallet
  n.push(place('ss-gas-cage-1', 'gas-cylinder-cage', 67, 4, 90));
  n.push(place('ss-gas-cage-2', 'gas-cylinder-cage', 67, 7.6, 90));
  n.push(ided('ss-manifold', drawn(66.4, 2.5, 66.48, 9.5, 2.1, 2.2, '#c99a2e')));
  n.push(place('ss-gas-drums', 'spill-pallet-drums', 70.3, 9.1));

  // ---- the pipe bridge, along x at z −4.5 from the compressor house to the slip's head
  const [B0, B1, BZ] = [72.4, 91.5, -4.5];
  const posts = [75, 81, 87, 91.2];
  for (const [j, x] of posts.entries()) {
    for (const [s, z] of [
      ['n', BZ - 0.7],
      ['s', BZ + 0.7],
    ])
      n.push(
        ided(
          `ss-bridge-post-${j + 1}-${s}`,
          box(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 4.5, steel),
        ),
      );
    n.push(
      ided(
        `ss-bridge-beam-${j + 1}`,
        drawn(x - 0.12, BZ - 0.95, x + 0.12, BZ + 0.95, 4.5, 4.7, steel),
      ),
    );
  }
  for (const [k, z, y, w, color] of [
    ['air', BZ - 0.45, 4.7, 0.2, '#2f5f8a'],
    ['gas', BZ, 4.7, 0.14, '#c99a2e'],
    ['tray', BZ + 0.5, 4.7, 0.12, '#8c8f92'],
  ])
    n.push(
      ided(
        `ss-pipe-${k}`,
        drawn(
          B0,
          z - (k === 'tray' ? 0.3 : w / 2),
          B1,
          z + (k === 'tray' ? 0.3 : w / 2),
          y,
          y + w,
          color,
        ),
      ),
    );
  // the drops at the slip's head: down the last posts to the valve stand
  n.push(ided('ss-drop-air', drawn(91.6, BZ - 0.55, 91.8, BZ - 0.35, 1.2, 4.7, '#2f5f8a')));
  n.push(ided('ss-drop-gas', drawn(91.6, BZ - 0.07, 91.74, BZ + 0.07, 1.2, 4.7, '#c99a2e')));
  n.push(ided('ss-valve-stand', box(91.8, BZ - 0.6, 92.6, BZ + 0.6, 0, 1.2, '#c99a2e')));
  n.push(ided('ss-valve-panel', drawn(92.6, BZ - 0.5, 92.63, BZ + 0.5, 0.5, 1.1, dark)));
  // the slip's power past the valve stand: a genset, standing on the line down the slip's head
  // in front of her bow (poi-review: it ran 52 m end to end over the mast on its trestles)
  n.push(place('ss-slip-genset', 'container-genset', 94, -12.5));

  // ---- the bay's wall south of the gas room: steel stock racked against it, gaps between
  for (const [k, z] of [
    [1, 13.5],
    [2, 18],
    [3, 23.5],
  ])
    n.push(place(`ss-wall-rack-${k}`, 'steel-stock-rack', 67.1, z, 90));

  // ---- cover under it, staggered between the door and the slip
  n.push(place('ss-welder', 'bunker-generator', 79, -1.5)); // across the door's line
  n.push(place('ss-yard-gas', 'gas-cylinder-cage', 91.5, 3));
  n.push(place('ss-yard-drum', 'cable-drum', 77, 6.5));
  n.push(place('ss-yard-stock', 'pallet-stack-double', 84, -7.5));
  n.push(place('ss-yard-chest', 'tool-chest', 89.5, -2.6, 180));
  return n;
}
