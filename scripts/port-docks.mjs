// The Port's cargo docks buildings (roadmap PT-3), used by gen-port.mjs. Each is built in
// its own frame (x along its length, z across it, origin at its middle on the ground) and
// turned to the angle the reference image shows it at:
//
// - The docks warehouse: a hollow shed with two big openings to the quay (north), a door
//   on each other side, rack rows with a lane through them, a forklift, a walled office in
//   the south-east corner.
// - The long shed: an open-sided transit shed, its roof on solid columns, cargo under it.
// - The terminal: a one-storey office block, a corridor down its length with doors at both
//   ends, offices off both sides.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

/** The docks warehouse: w × d m (x × z), walls to h. */
export function docksWarehouse({ C, w, d, h = 9 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  n.push(
    ...roomWalls({
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [
        { axis: 'x', c: -hz, at: -7, w: 5, y: 0, h: 4.5 },
        { axis: 'x', c: -hz, at: 6, w: 5, y: 0, h: 4.5 },
        {
          axis: 'x',
          c: hz,
          at: -10,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: C.fence, name: 'Docks warehouse south' },
        },
        {
          axis: 'z',
          c: -hx,
          at: 4,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: C.fence, name: 'Docks warehouse west' },
        },
        {
          axis: 'z',
          c: hx,
          at: -8,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: C.fence, name: 'Docks warehouse east' },
        },
      ],
      inside: C['ship-inside'],
      outside: C['shed-dark'],
    }),
  );
  n.push(
    ided('dw-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.3, C['shed-dark'])),
  );
  // Rack rows along x, a lane down the middle (x −2..2) and one along each long wall.
  const rows = [-9, -4.5, 0.5, 5];
  rows.forEach((z, r) => {
    for (const x of [-13.5, -10.6, -7.7, 5.2, 8.1, 11])
      n.push(
        prefab(`warehouse-rack-stocked-${1 + ((r + Math.round(x)) & 3)}`, x, z, {
          id: `dw-rack-${r + 1}-${Math.round(x + 20)}`,
        }),
      );
  });
  n.push(prefab('forklift', 0, -6, { id: 'dw-forklift', yaw: 20 }));
  n.push(prefab('wood-pallet-large', -1, 9, { id: 'dw-pallet-1' }));
  n.push(prefab('wood-pallet-large', 1.4, 9.4, { id: 'dw-pallet-2', yaw: 8 }));
  // The office in the south-east corner, standing clear of the shed's walls.
  const of = [hx - 9, hz - 7, hx - 1, hz - 1];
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
          door: { color: C.fence, name: 'Warehouse office' },
        },
        { axis: 'x', c: of[1], at: of[0] + 4.5, w: 3, y: 1, h: 1.1, glass: C['ship-glass'] },
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  n.push(
    ided(
      'dw-office-roof',
      box(of[0] - 0.1, of[1] - 0.1, of[2] + 0.1, of[3] + 0.1, 3, 3.15, C.offices),
    ),
  );
  n.push(prefab('metal-desk', of[0] + 3, of[3] - 1.2, { id: 'dw-office-desk', yaw: 180 }));
  n.push(prefab('metal-shelving', of[2] - 0.5, of[1] + 3, { id: 'dw-office-shelf', yaw: -90 }));
  return n;
}

/** The long shed: an open transit shed w × d, roof at h on columns, cargo under it. */
export function longShed({ C, w, d, h = 7 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  const cols = Math.round(w / 7);
  for (let k = 0; k <= cols; k++) {
    const x = -hx + 0.3 + (k * (w - 0.6)) / cols;
    for (const z of [-hz + 0.3, hz - 0.3])
      n.push(
        ided(
          `ls-column-${k}-${z < 0 ? 'n' : 's'}`,
          box(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, h, C.fence),
        ),
      );
  }
  n.push(ided('ls-roof', box(-hx, -hz, hx, hz, h, h + 0.3, C.shed)));
  // A back wall along the south side, half height, so it isn't a single open hall.
  n.push(ided('ls-back-wall-1', box(-hx + 0.6, hz - 1.2, -4, hz - 0.9, 0, 2.4, C['shed-dark'])));
  n.push(ided('ls-back-wall-2', box(4, hz - 1.2, hx - 0.6, hz - 0.9, 0, 2.4, C['shed-dark'])));
  const cargo = [
    ['shipping-container-sealed', -18, -2, 90],
    ['shipping-container-closed-doors', -6, 3, 90],
    ['concrete-bag-pallet-1', 6, -3, 0],
    ['concrete-bag-pallet-1', 8.4, -2.6, 10],
    ['wood-pallet-boxes', 14, 2, 0],
    ['shipping-container-open-no-doors', 20, -1, 90],
  ];
  cargo.forEach(([name, x, z, yaw], k) =>
    n.push(prefab(name, x, z, { id: `ls-cargo-${k + 1}`, yaw })),
  );
  return n;
}

/** The terminal: a one-storey office block w × d, a corridor along x, offices off it. */
export function terminal({ C, w, d, h = 3.4 }) {
  const [hx, hz] = [w / 2, d / 2];
  const n = [];
  const north = 4;
  const south = 3;
  const rooms = [{ r: [-hx, -1.5, hx, 1.5], yb: 0, yt: h }];
  const openings = [
    {
      axis: 'z',
      c: -hx,
      at: 0,
      w: 1.4,
      y: 0,
      h: 2.2,
      door: { color: C.fence, name: 'Terminal west' },
    },
    {
      axis: 'z',
      c: hx,
      at: 0,
      w: 1.4,
      y: 0,
      h: 2.2,
      door: { color: C.fence, name: 'Terminal east' },
    },
  ];
  const furnish = [];
  const row = (count, z0, z1, side) => {
    for (let k = 0; k < count; k++) {
      const x0 = -hx + (k * w) / count;
      const x1 = -hx + ((k + 1) * w) / count;
      const mid = r2((x0 + x1) / 2);
      rooms.push({ r: [x0, z0, x1, z1], yb: 0, yt: h });
      openings.push({
        axis: 'x',
        c: side < 0 ? z1 : z0,
        at: mid - 2,
        w: 1,
        y: 0,
        h: 2.1,
        door: { color: C.fence, name: `Terminal office ${side < 0 ? 'N' : 'S'}${k + 1}` },
      });
      openings.push({
        axis: 'x',
        c: side < 0 ? z0 : z1,
        at: mid + 1,
        w: 3,
        y: 1,
        h: 1.2,
        glass: C['ship-glass'],
      });
      const back = side < 0 ? z0 + 1.2 : z1 - 1.2;
      furnish.push(
        prefab('metal-desk', mid + 1, back, {
          id: `tm-desk-${side < 0 ? 'n' : 's'}${k + 1}`,
          ...(side < 0 ? {} : { yaw: 180 }),
        }),
      );
      furnish.push(
        prefab('locker-bank', x0 + 1.4, side < 0 ? z1 - 0.6 : z0 + 0.6, {
          id: `tm-locker-${side < 0 ? 'n' : 's'}${k + 1}`,
          ...(side < 0 ? { yaw: 180 } : {}),
        }),
      );
    }
  };
  row(north, -hz, -1.5, -1);
  row(south, 1.5, hz, 1);
  n.push(...roomWalls({ rooms, openings, inside: C.offices, outside: C.offices }));
  n.push(ided('tm-roof', box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, h, h + 0.25, C.offices)));
  n.push(ided('tm-sign', drawn(-6, -hz - 0.35, 6, -hz - 0.31, h - 1.2, h - 0.3, C.crane)));
  n.push(...furnish);
  return n;
}
