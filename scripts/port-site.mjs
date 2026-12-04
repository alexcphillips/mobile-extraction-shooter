// The Port's building site (the user's pick for the ground the Hamlet left, inside the ring
// road's west bend between the Substation and the Dorms), used by gen-port.mjs. A new dorm
// block half built: a bare concrete frame, x along its length (east–west), z across it (+z
// south, to the long avenue), origin at the frame's middle on the ground.
//
// - The frame: five bays by two, a ground slab and two floors, the roof poured over the west
//   two bays only (out of reach). A switchback stair in the north-east bay, its flights walled
//   at their sides, each floor's hole railed round.
// - Height without a perch over the Substation or the West extraction: the top floor is walled
//   full height on its north and west sides, so it looks only south and east; the first floor's
//   north and west walls have a few windows, deliberate narrow lanes.
// - Edges railed (rails you see and shoot between), but for one gap on the first floor's south
//   side over the spoil heap: the quick way down, a short drop onto the heap.
// - The yard: the tower crane, the site huts, materials, the skip, and the storage containers
//   that break the open ground north of the frame toward the Substation. Site fencing along the
//   two roads, with gaps; the sides to the Substation and the Dorms open.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { fenceRun } from './mapkit/fence.mjs';
import { union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

/** The building site, in the frame's own frame. */
export function buildingSite({ C }) {
  const n = [];
  const add = (id, node) => n.push(ided(`site-${id}`, node));
  const concrete = '#9a968e';
  const column = '#8f8b83';
  const block = '#a8a397';
  const rail = C.crane;
  const rebar = '#7a4a2e';
  const earth = '#6b5a44';

  const XS = [-15, -9, -3, 3, 9, 15]; // the column lines along x
  const ZS = [-7, 0, 7]; // and across
  const CW = 0.2; // a column's half width
  const G = 0.3; // the ground slab's top
  const F1 = 3.5; // the first floor's top
  const F2 = 7; // the top floor's
  const T = 0.25; // a slab's thickness
  const ROOF = 10.5; // the roof slab's top (the west two bays)
  const ROOF_X = -3; // the roof's east edge, on the column line

  // The flights: lane A (ground to first) rising +z, lane B (first to top) rising −z.
  const A = [9.3, 11.3];
  const B = [12.7, 14.7];
  const FZ = [-5.4, 1.6];

  // Slabs: the ground slab, two floors with their stair holes, the part roof.
  add('slab-0', box(-15.4, -7.4, 15.4, 7.4, -0.2, G, concrete));
  const floorAt = (k, y, hole) =>
    union([[-15.2, -7.2, 15.2, 7.2]], [hole], y - T, y, concrete).forEach((b, j) =>
      add(`slab-${k}-${j + 1}`, b),
    );
  floorAt(1, F1, [A[0], FZ[0], A[1], FZ[1]]);
  floorAt(2, F2, [B[0], FZ[0], B[1], FZ[1]]);
  add('roof', box(-15.2, -7.2, ROOF_X + CW, 7.2, ROOF - T, ROOF, concrete));
  // the roof's formwork edge, timber along its open side
  add('roof-form', drawn(ROOF_X + CW, -7.2, ROOF_X + CW + 0.05, 7.2, ROOF - 0.45, ROOF, '#8a6a44'));

  // Columns between the slabs; east of the roof they stop short, rebar standing out of them.
  for (const x of XS)
    for (const z of ZS) {
      const k = `${x}-${z}`.replace(/-/g, 'm');
      const col = (lvl, y0, y1) =>
        add(`col-${k}-${lvl}`, box(x - CW, z - CW, x + CW, z + CW, y0, y1, column));
      col(0, G, F1 - T);
      col(1, F1, F2 - T);
      if (x <= ROOF_X) col(2, F2, ROOF - T);
      else {
        col(2, F2, F2 + 1);
        for (const [j, d] of [
          [1, -0.12],
          [2, 0.12],
        ])
          add(
            `rebar-${k}-${j}`,
            drawn(x + d - 0.02, z + d - 0.02, x + d + 0.02, z + d + 0.02, F2 + 1, F2 + 2, rebar),
          );
      }
    }

  // Block walls on the inside faces of the column lines. A wall along x at the north line,
  // from x0 to x1 between y0 and y1, with window holes [x0, x1] (sill 1 m, head 2 m up).
  const NZ = [-7 + CW, -7 + CW + 0.2];
  const WX = [-15 + CW, -15 + CW + 0.2];
  const northWall = (id, x0, x1, y0, y1, holes = []) => {
    let a = x0;
    holes.forEach(([h0, h1], j) => {
      add(`${id}-${j + 1}`, box(a, NZ[0], h0, NZ[1], y0, y1, block));
      add(`${id}-${j + 1}-sill`, box(h0, NZ[0], h1, NZ[1], y0, y0 + 1, block));
      add(`${id}-${j + 1}-head`, box(h0, NZ[0], h1, NZ[1], y0 + 2, y1, block));
      a = h1;
    });
    add(`${id}-end`, box(a, NZ[0], x1, NZ[1], y0, y1, block));
  };
  const westWall = (id, z0, z1, y0, y1, holes = []) => {
    let a = z0;
    holes.forEach(([h0, h1], j) => {
      add(`${id}-${j + 1}`, box(WX[0], a, WX[1], h0, y0, y1, block));
      add(`${id}-${j + 1}-sill`, box(WX[0], h0, WX[1], h1, y0, y0 + 1, block));
      add(`${id}-${j + 1}-head`, box(WX[0], h0, WX[1], h1, y0 + 2, y1, block));
      a = h1;
    });
    add(`${id}-end`, box(WX[0], a, WX[1], z1, y0, y1, block));
  };
  // ground: the north wall begun, waist high, in the west bays; a cross wall with a gap
  add('wall-0-north', box(-15 + CW, NZ[0], -6, NZ[1], G, G + 1.2, block));
  add('wall-0-cross', box(-3 + CW, -4, -3 + CW + 0.2, 7 - CW, G, F1 - T, block));
  add('wall-0-south', box(3.4, 7 - CW - 0.2, 8.6, 7 - CW, G, G + 1.2, block));
  // first floor: north and west walled with a few windows
  northWall('wall-1-north', -15 + CW, 15 - CW, F1, F2 - T, [
    [-12.5, -11],
    [0, 1.5],
  ]);
  westWall('wall-1-west', -7 + CW + 0.2, 7 - CW, F1, F2 - T, [[1.5, 3]]);
  // top floor: north and west walled full height, no windows (no perch over the Substation
  // or the West extraction)
  add('wall-2-north', box(-15 + CW, NZ[0], 15 - CW, NZ[1], F2, ROOF - T, block));
  add('wall-2-west', box(WX[0], NZ[1], WX[1], 7 - CW, F2, ROOF - T, block));

  // The flights and their side walls (so a flight's edge isn't a drop).
  n.push({
    type: 'stairs',
    id: 'site-stairs-1',
    color: concrete,
    pos: [(A[0] + A[1]) / 2, G, (FZ[0] + FZ[1]) / 2],
    size: [A[1] - A[0], F1 - G, FZ[1] - FZ[0]],
  });
  n.push({
    type: 'stairs',
    id: 'site-stairs-2',
    color: concrete,
    pos: [(B[0] + B[1]) / 2, F1, (FZ[0] + FZ[1]) / 2],
    yaw: 180,
    size: [B[1] - B[0], F2 - F1, FZ[1] - FZ[0]],
  });
  add('stairs-1-w', box(A[0] - 0.1, FZ[0], A[0], FZ[1], G, F1 - T, block));
  add('stairs-1-e', box(A[1], FZ[0], A[1] + 0.1, FZ[1], G, F1 - T, block));
  add('stairs-2-w', box(B[0] - 0.1, FZ[0], B[0], FZ[1], F1, F2 - T, block));
  add('stairs-2-e', box(B[1], FZ[0], B[1] + 0.1, FZ[1], F1, F2 - T, block));

  // Rails: a top rail, a mid rail and a toe board, post to post.
  const railX = (id, x0, x1, z, y) => {
    add(`${id}-top`, box(x0, z - 0.04, x1, z + 0.04, y + 1.02, y + 1.1, rail));
    add(`${id}-mid`, box(x0, z - 0.04, x1, z + 0.04, y + 0.52, y + 0.6, rail));
    add(`${id}-toe`, box(x0, z - 0.02, x1, z + 0.02, y, y + 0.15, rail));
  };
  const railZ = (id, x, z0, z1, y) => {
    add(`${id}-top`, box(x - 0.04, z0, x + 0.04, z1, y + 1.02, y + 1.1, rail));
    add(`${id}-mid`, box(x - 0.04, z0, x + 0.04, z1, y + 0.52, y + 0.6, rail));
    add(`${id}-toe`, box(x - 0.02, z0, x + 0.02, z1, y, y + 0.15, rail));
  };
  const bays = (lines) => lines.slice(1).map((v, i) => [lines[i] + CW, v - CW]);
  // the south edges, the first floor's gap over the heap (the bay x −9..−3)
  bays(XS).forEach(([x0, x1], i) => {
    if (!(x0 > -9 && x1 < -3)) railX(`rail-1-s-${i + 1}`, x0, x1, 7, F1);
    railX(`rail-2-s-${i + 1}`, x0, x1, 7, F2);
  });
  // the east edges, clear of the second flight's outer wall
  bays(ZS).forEach(([z0, z1], i) => {
    railZ(`rail-1-e-${i + 1}`, 15, z0, z1, F1);
    railZ(`rail-2-e-${i + 1}`, 15, z0, z1, F2);
  });
  // round the holes: the first floor's over lane A, the top floor's over lane B
  add('rail-1-hole-n', box(A[0] - 0.1, FZ[0] - 0.1, A[1] + 0.1, FZ[0], F1, F1 + 1.1, rail));
  add('rail-1-hole-w', box(A[0] - 0.1, FZ[0], A[0], FZ[1], F1, F1 + 1.1, rail));
  add('rail-1-hole-e', box(A[1], FZ[0], A[1] + 0.1, FZ[1], F1, F1 + 1.1, rail));
  add('rail-2-hole-s', box(B[0] - 0.1, FZ[1], B[1] + 0.1, FZ[1] + 0.1, F2, F2 + 1.1, rail));
  add('rail-2-hole-w', box(B[0] - 0.1, FZ[0], B[0], FZ[1], F2, F2 + 1.1, rail));
  add('rail-2-hole-e', box(B[1], FZ[0], B[1] + 0.1, FZ[1], F2, F2 + 1.1, rail));

  // The spoil heap under the first floor's gap.
  add('heap', box(-8, 7.6, -4, 10.6, 0, 1.4, earth, { top: [2.6, 1.6] }));

  // Materials on the floors.
  n.push(prefab('concrete-bag-pallet-1', -12, 3, { id: 'site-0-bags' }, G));
  n.push(prefab('concrete-bag-pallet-1', 6, -3, { id: 'site-0-bags-2', yaw: 10 }, G));
  n.push(prefab('lumber-stack', 0, 4, { id: 'site-0-lumber', yaw: 90 }, G));
  n.push(prefab('fallen-joists', -6, -3, { id: 'site-1-joists', yaw: 8 }, F1));
  n.push(prefab('concrete-bag-pallet-1', 5.5, 4, { id: 'site-1-bags' }, F1));
  n.push(prefab('cable-drum-small', -12, 4.5, { id: 'site-1-drum' }, F1));
  n.push(prefab('lumber-stack-tall', -10, 3.5, { id: 'site-2-lumber' }, F2));
  n.push(prefab('stock-crate', 4, 3, { id: 'site-2-crate' }, F2));
  n.push(prefab('concrete-bag-pallet-1', -5, -4, { id: 'site-2-bags', yaw: -6 }, F2));

  // The yard: a gravel pad, huts, the skip, materials, the containers north of the frame.
  add('pad', drawn(-20, -28, 18, 30, 0, 0.03, '#7b776e'));
  n.push(prefab('portacabin', -14, 25, { id: 'site-office', yaw: 180 }));
  n.push(prefab('portacabin', 22, 22, { id: 'site-welfare', yaw: 90 }));
  n.push(prefab('skip-bin', 9, 25, { id: 'site-skip', yaw: 10 }));
  n.push(prefab('lumber-stack-tall', -9, 14, { id: 'site-lumber-1' }));
  n.push(prefab('lumber-stack', -13, 17.5, { id: 'site-lumber-2', yaw: 15 }));
  n.push(prefab('concrete-bag-pallet-1', 4, 13, { id: 'site-bags-1' }));
  n.push(prefab('concrete-bag-pallet-1', 6.4, 13.4, { id: 'site-bags-2', yaw: 8 }));
  n.push(prefab('concrete-bag-pallet-1', 19, 12, { id: 'site-bags-3', yaw: -12 }));
  n.push(prefab('forklift', 14, 17, { id: 'site-forklift', yaw: 70 }));
  n.push(prefab('cable-drum', 24, -4, { id: 'site-drum-1' }));
  n.push(prefab('cable-drum-small', 25.6, -1.8, { id: 'site-drum-2' }));
  n.push(prefab('shipping-container-closed-doors', -8, -21, { id: 'site-store-1', yaw: 80 }));
  n.push(prefab('shipping-container-open-no-doors', 6, -25, { id: 'site-store-2', yaw: 95 }));
  // site fencing along the two roads, gaps to walk through (the gate between the blocks)
  n.push(
    ...fenceRun('site-fence-s', [-20, 32.5], [28, 32.5], {
      panel: 'site-fence',
      bay: 3.7,
      gaps: [5, 6, 7, 11],
      broken: null,
    }),
  );
  n.push(
    ...fenceRun('site-fence-w', [-21.5, -14], [-21.5, 30], {
      panel: 'site-fence',
      bay: 3.7,
      gaps: [3, 8],
      broken: null,
    }),
  );
  n.push(prefab('barrier-block', -1.5, 31, { id: 'site-gate-block-1' }));
  n.push(prefab('barrier-block', 9.5, 31.4, { id: 'site-gate-block-2' }));
  return n;
}
