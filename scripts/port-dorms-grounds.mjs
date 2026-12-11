// The Dorms' grounds (the user's call, after the blocks' outsides): the courtyard and the
// strips round the three blocks, dressed as workers' housing grounds and laid out to break
// their long lanes. Used by gen-port.mjs; map meters, placed off the blocks' faces:
//
// - The courtyard (between the blocks' courtyard faces) in three parts, west to east:
//   the laundry yard (washing on lines: concealment, not cover), the green (raised beds
//   with trees, a garden shed, benches and picnic benches) and the residents' parking.
//   Eye-height pieces alternate from the north and south faces (the bin store, the shed,
//   the lean-to and bike stores, the cars), so no line runs the courtyard's length. The east mouth is
//   a low brick wall with a gate and the estate's board; a gap beside the south block's
//   outside stair is the way in on foot.
// - Round the outside: the north apron's parked cars and lamps with trees on the verge,
//   a second bin store by the south block's back door, the residents' cars along the west
//   block's west face.
//
// Doors keep a door's width clear on both sides (level-design.md), and nothing stands
// against a window. Washing hangs as foliage: the AI can't see through it, shots pass it.
import { DORM_LOOK } from './port-dorms-exterior.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';

const L = DORM_LOOK;
const LAWN = '#5f6f42';
const SOIL = '#4b3d30';
const LINE = '#d9d4c7';
const CONCRETE = '#8d8a82';
const PAVE = 0.03; // the paving's top

/** The grounds' nodes, ids prefixed `dg-`. */
export function dormsGrounds() {
  const n = [];
  let k = 0;
  const put = (name, node) => n.push({ id: `dg-${name}-${++k}`, ...node });

  // A brick bin store, walls to eye height with a coping, open on `open` ('n','s','e','w')
  // by a gap in that wall's middle; wheelie bins inside along its back.
  const binStore = (name, x0, z0, x1, z1, open, bins) => {
    const t = 0.25;
    const H = 1.75;
    const gap = 1.8;
    const sides = {
      n: [x0, z0, x1, z0 + t],
      s: [x0, z1 - t, x1, z1],
      w: [x0, z0 + t, x0 + t, z1 - t],
      e: [x1 - t, z0 + t, x1, z1 - t],
    };
    for (const [s, [a0, b0, a1, b1]] of Object.entries(sides)) {
      const parts = [[a0, b0, a1, b1]];
      if (s === open) {
        const alongX = s === 'n' || s === 's';
        const mid = alongX ? (a0 + a1) / 2 : (b0 + b1) / 2;
        parts.length = 0;
        if (alongX) parts.push([a0, b0, mid - gap / 2, b1], [mid + gap / 2, b0, a1, b1]);
        else parts.push([a0, b0, a1, mid - gap / 2], [a0, mid + gap / 2, a1, b1]);
      }
      for (const [p0, q0, p1, q1] of parts) {
        put(`${name}-wall`, box(p0, q0, p1, q1, 0, H, L.base));
        put(`${name}-coping`, box(p0 - 0.04, q0 - 0.04, p1 + 0.04, q1 + 0.04, H, H + 0.1, L.band));
      }
    }
    put(`${name}-pad`, drawn(x0 + t, z0 + t, x1 - t, z1 - t, PAVE, PAVE + 0.02, CONCRETE));
    for (const [x, z, yaw] of bins) put(`${name}-bin`, prefab('wheelie-bin', x, z, { yaw }));
  };

  // A washing line along z from z0 to z1: posts, the line, and what's hung on it (foliage).
  const washing = (name, x, z0, z1, hung) => {
    for (const z of [z0, z1])
      put(`${name}-post`, box(x - 0.05, z - 0.05, x + 0.05, z + 0.05, 0, 1.95, '#6e6a62'));
    put(`${name}-line`, drawn(x - 0.01, z0, x + 0.01, z1, 1.88, 1.9, '#6e6a62'));
    for (const [at, w, h, col] of hung)
      put(
        `${name}-hung`,
        drawn(x - 0.015, at - w / 2, x + 0.015, at + w / 2, 1.88 - h, 1.88, col, { foliage: true }),
      );
  };

  // A raised bed: brick to a walk-up step, soil on top, and a tree pit (a hole down to the
  // ground, its trunk standing in it) at [tx, tz].
  const bed = (name, x0, z0, x1, z1, [tx, tz]) => {
    const r = 0.45;
    for (const [a0, b0, a1, b1] of [
      [x0, z0, tx - r, z1],
      [tx + r, z0, x1, z1],
      [tx - r, z0, tx + r, tz - r],
      [tx - r, tz + r, tx + r, z1],
    ]) {
      put(`${name}-kerb`, box(a0, b0, a1, b1, 0, 0.42, L.base));
      put(
        `${name}-soil`,
        drawn(
          Math.max(a0, x0 + 0.2),
          Math.max(b0, z0 + 0.2),
          Math.min(a1, x1 - 0.2),
          Math.min(b1, z1 - 0.2),
          0.42,
          0.44,
          SOIL,
        ),
      );
    }
    put(`${name}-pit`, drawn(tx - r, tz - r, tx + r, tz + r, 0.42, 0.44, SOIL));
    put('tree', prefab('broadleaf-tree', tx, tz, { yaw: (tx * 37) % 360 }));
  };

  // Parking bays: lines between the cars, square to a face, `along` 'x' or 'z' for the row.
  const bays = (name, along, from, to, at0, at1, w = 2.8) => {
    for (let s = from; s <= to + 0.01; s += w)
      put(
        `${name}-bay`,
        along === 'x'
          ? drawn(s - 0.05, at0, s + 0.05, at1, PAVE, PAVE + 0.01, LINE)
          : drawn(at0, s - 0.05, at1, s + 0.05, PAVE, PAVE + 0.01, LINE),
      );
  };

  // A brick store (bikes, prams, tools): eye height, a band and a flat roof's lip, its door
  // drawn on the `door` side ('n','s','e','w').
  const store = (name, x0, z0, x1, z1, door, roof) => {
    put(name, box(x0, z0, x1, z1, 0, 2.4, L.base));
    put(`${name}-band`, box(x0 - 0.04, z0 - 0.04, x1 + 0.04, z1 + 0.04, 2.4, 2.5, L.band));
    put(`${name}-roof`, drawn(x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, 2.5, 2.6, roof));
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const leaf = {
      n: [cx - 0.55, z0 - 0.04, cx + 0.55, z0],
      s: [cx - 0.55, z1, cx + 0.55, z1 + 0.04],
      w: [x0 - 0.04, cz - 0.55, x0, cz + 0.55],
      e: [x1, cz - 0.55, x1 + 0.04, cz + 0.55],
    }[door];
    put(`${name}-door`, drawn(...leaf, 0, 2, L.trim));
  };

  // --- The courtyard: north face z 162.4, south face z 183.8, west face x 141.6 -------------

  // The bin store against the north block's west end, open to the courtyard.
  binStore('court-bins', 149.6, 162.8, 155.6, 166.4, 's', [
    [150.4, 163.6, 180],
    [151.3, 163.6, 180],
    [153.9, 163.6, 180],
    [154.8, 163.6, 180],
  ]);

  // The laundry yard: a lawn and three lines staggered along it, washing hung unevenly.
  put('laundry-lawn', drawn(144.5, 173.5, 158.5, 181.6, PAVE, PAVE + 0.03, LAWN));
  washing('wash-a', 146.6, 174.4, 179.4, [
    [175.4, 1.3, 0.95, '#d6d0c2'],
    [177.0, 0.9, 0.8, '#9fb0b8'],
    [178.5, 1.1, 1.0, '#d6d0c2'],
  ]);
  washing('wash-b', 150.6, 176.2, 181.2, [
    [177.1, 1.2, 1.0, '#c9b9a0'],
    [178.6, 0.6, 0.55, '#8a4a3a'],
    [180.1, 1.3, 0.95, '#d6d0c2'],
  ]);
  washing('wash-c', 154.6, 174.8, 179.8, [
    [175.7, 1.0, 0.9, '#9fb0b8'],
    [177.6, 1.4, 1.0, '#d6d0c2'],
  ]);

  // The green: two raised beds staggered across the middle, each with a tree; the garden
  // shed between the north one and the north face.
  bed('bed-n', 160.5, 167.4, 169.6, 171.6, [163.6, 169.4]);
  put('bush', prefab('bush', 167.6, 169.6, { yaw: 70 }, 0.44));
  put('bench', prefab('mall-bench', 165.0, 172.4, { yaw: 0 }));
  put('shed', prefab('shed-small', 173.0, 166.6, { yaw: 0 }));
  bed('bed-s', 175.2, 175.0, 185.6, 179.4, [182.4, 177.2]);
  put('bush', prefab('bush-tall', 177.6, 177.1, { yaw: 10 }, 0.44));
  put('bench', prefab('mall-bench', 179.4, 174.2, { yaw: 0 }));
  put('picnic', prefab('picnic-bench', 164.8, 177.4, { yaw: 90 }));
  put('picnic', prefab('picnic-bench', 189.2, 175.6, { yaw: 15 }));

  // The lean-to store against the south block, between a window and the flats' door.
  store('lean-to', 188.6, 180.6, 191.8, 183.6, 'w', L.roofs.bs);
  store('pram-store', 165.6, 181.2, 168.6, 183.6, 'e', L.roofs.bs);
  // The bike store against the north block, between two windows, clear of the door's swing.
  store('bike-store', 179.1, 162.8, 182.0, 165.3, 's', L.roofs.bn);

  // The residents' parking along the north block's east end, nose to the wall, filled
  // unevenly, clear of the door at x 196.6.
  bays('court-park', 'x', 187.5, 193.1, 162.9, 167.7);
  bays('court-park', 'x', 200.0, 202.8, 162.9, 167.7);
  put('car', prefab('car', 188.9, 165.2, { yaw: 2 }));
  put('car', prefab('car', 191.7, 165.3, { yaw: -3, colors: { paint: '#4f6a7a' } }));
  put('car', prefab('car', 201.4, 165.2, { yaw: 180, colors: { paint: '#8b8f86' } }));

  // Lamps
  for (const [x, z] of [
    [158.8, 172.6],
    [186.4, 172.2],
    [204.6, 179.6],
  ])
    put('lamp', prefab('street-lamp', x, z));

  // The east mouth: a low brick wall you vault, a gate between piers, a return to the north
  // block's corner; the gap beside the south block's stair is left open, the way in on foot.
  const wall = (z0, z1, x0 = 209.0, x1 = 209.4) => {
    put('mouth-wall', box(x0, z0, x1, z1, 0, 1, L.base));
    put('mouth-coping', box(x0 - 0.05, z0, x1 + 0.05, z1, 1, 1.08, L.band));
  };
  wall(162.1, 169.3);
  wall(176.9, 183.1);
  wall(161.6, 162.0, 207.7, 208.9);
  for (const z of [161.8, 169.6, 176.6, 183.4])
    put('mouth-pier', box(208.9, z - 0.3, 209.5, z + 0.3, 0, 1.4, L.base));
  // the estate's board on the north pier's side, facing the road
  for (const z of [163.6, 166.0])
    put('board-post', box(209.9, z - 0.05, 210.0, z + 0.05, 0, 2.5, L.trim));
  put('board', box(210.0, 163.3, 210.06, 166.3, 1.6, 2.45, L.accent));
  for (const [y, w] of [
    [2.15, 2.4],
    [1.9, 1.6],
  ])
    put('board-text', drawn(210.06, 164.8 - w / 2, 210.08, 164.8 + w / 2, y, y + 0.14, L.number));

  // --- Outside --------------------------------------------------------------------------

  // North: the apron's cars facing the road, its lamps and a bike store between windows;
  // the bus stop by the parked bus and trees on the verge.
  bays('north-park', 'x', 161.6, 167.2, 138.7, 143.4);
  put('car', prefab('car', 163.0, 141.0, { yaw: 180, colors: { paint: '#7a3a32' } }));
  put('car', prefab('car', 165.8, 141.1, { yaw: 177 }));
  put('car', prefab('car', 174.2, 141.2, { yaw: 184, colors: { paint: '#3d4a3e' } }));
  put('car', prefab('car', 196.0, 141.0, { yaw: 180, colors: { paint: '#b9b2a2' } }));
  for (const x of [156.0, 183.4]) put('lamp', prefab('street-lamp', x, 139.0));
  // a car pulled up along the apron's edge (a delivery left running), across its line
  put('car', prefab('car', 188.4, 139.4, { yaw: 88, colors: { paint: '#c9c4b4' } }));
  store('apron-store', 175.6, 143.6, 181.0, 146.3, 'n', L.roofs.bn);
  put('bus-stop', prefab('ad-shelter', 150.6, 128.6, { yaw: 180 }));
  for (const [t, x, z, yaw] of [
    ['broadleaf-tree', 145.6, 131.6, 20],
    ['pine-tree', 158.2, 130.0, 0],
    ['broadleaf-tree', 171.5, 132.4, 200],
    ['pine-tree', 183.2, 130.4, 90],
    ['broadleaf-tree', 194.6, 132.0, 120],
    ['pine-tree', 203.2, 130.6, 45],
  ])
    put('tree', prefab(t, x, z, { yaw }));

  // South: a bin store against the wall between two windows west of the back door, open
  // toward it; the bus stop by the parked bus; the estate's transformer kiosk at the corner; a bench by the
  // door; trees on the verge.
  binStore('back-bins', 170.6, 199.8, 175.6, 202.8, 'e', [
    [171.4, 200.6, 90],
    [171.4, 201.6, 90],
    [172.6, 202.0, 0],
  ]);
  put('bench', prefab('mall-bench', 186.6, 200.9, { yaw: 0 }));
  put('bus-stop', prefab('ad-shelter', 160.4, 206.8, { yaw: 0 }));
  put('kiosk', prefab('transformer-enclosure', 144.0, 201.6, { yaw: 0 }));
  put('lamp', prefab('street-lamp', 168.0, 201.6));
  for (const [t, x, z, yaw] of [
    ['broadleaf-tree', 153.4, 205.6, 60],
    ['pine-tree', 167.0, 205.8, 0],
    ['broadleaf-tree', 191.0, 205.4, 250],
  ])
    put('tree', prefab(t, x, z, { yaw }));

  // West: the residents' cars nose to the west block's west face, in two clusters.
  bays('west-park', 'z', 143.8, 149.4, 119.3, 124.0);
  bays('west-park', 'z', 187.6, 193.2, 119.3, 124.0);
  put('car', prefab('car', 121.7, 145.2, { yaw: 90, colors: { paint: '#5a5f66' } }));
  put('car', prefab('car', 121.6, 148.0, { yaw: 92 }));
  put('car', prefab('car', 121.7, 160.6, { yaw: 87, colors: { paint: '#6b4f3a' } }));
  put('car', prefab('car', 121.7, 189.0, { yaw: 90, colors: { paint: '#2f3e52' } }));
  for (const z of [154.0, 182.0]) put('lamp', prefab('street-lamp', 118.4, z));

  return n;
}
