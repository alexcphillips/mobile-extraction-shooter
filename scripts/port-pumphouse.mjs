// The Fuel Depot's pump house (docs/features/maps/port.md → Fuel Depot), used by port-yard.mjs
// in the depot's own frame. Two parts:
//
// - `pumpHouse(...)`: the building. It straddles the aisle under the pipe rack, a step up off
//   the ground on its plinth. The pump hall (the pumps on the lines from the tanks, the
//   manifold trench, a crane beam and chain hoist over the pumps, the suction header) wraps
//   round the switch room, which is walled off from the pumps as a real one is: the
//   switchgear, the board, and the stair up to the control room. Doors are staggered so no
//   line runs through: the hall west, east and south, the switch room west and into the hall.
//   The flat roof is the rack walkway's landing, railed, with drop gaps north and south; the
//   glazed control room stands on it over the switch room, looking down the aisle and up at
//   the high tanks.
// - `pumpHouseOutside(...)`: its own look, dressed from the openings the walls are built
//   from, so moving one moves its trims. Engineering brick with brick piers, concrete
//   coping, sills and lintels, steel door frames, louvres; PUMP HOUSE painted on the north
//   and south faces; the control room clad in steel under a mono-pitch roof rising toward
//   its view; the ventilation stack at the north-east corner as its landmark; the rack's
//   lines flanged into the walls; the switch room's transformer across the junction from its
//   door. Solid: the piers and the stack (they look structural); the rest is drawn. Nothing
//   new is in reach: the control room's roof and the stack's top stand far over the deck.
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const r2 = (n) => Math.round(n * 100) / 100;

const FL = 0.4; // the hall's floor, on its plinth
const CEIL = 3.05;
const BRICK = '#6e4638';
const CLAD = '#aeb2ab';
const CONCRETE = '#a8a397';
const DARK = '#3f4448';
const ROOF = '#4a4f54';

/**
 * The pump house and its outside.
 * @param {{ C: Record<string, any>, PH: number[], DECK: number, WZ: number[], LZ: number[],
 *   rail: Function }} o its footprint [x0, z0, x1, z1], the roof deck's height, the walkway's
 *   z span (where it lands on the roof), the rack lines' z, and the depot's rail maker
 */
export function pumpHouse({ C, PH, DECK, WZ, LZ, rail }) {
  const n = [];
  const steel = C.fence;
  const glass = C['ship-glass'];
  const [X0, Z0, X1, Z1] = PH;
  const SW = [X0, 104.5, 330.5, Z1]; // the switch room, under the control room
  const CR = [323.4, 104.4, 330.4, 108.8]; // the control room
  const trench = [331.5, 98.4, 335.5, 100.6];
  const hole = [326, 107.5, 330.1, 108.7]; // the stair's way up through the roof

  // the plinth, cut for the manifold trench
  n.push(
    ...union([[X0 - 0.2, Z0 - 0.2, X1 + 0.2, Z1 + 0.2]], [trench], 0, FL, C.concrete).map(
      (b, k) => ({ ...b, id: `pump-plinth-${k + 1}` }),
    ),
  );
  n.push(
    ided('pump-trench-floor', drawn(...trench.slice(0, 2), ...trench.slice(2), 0.035, 0.05, steel)),
  );
  for (const [k, x] of [
    [1, 332.6],
    [2, 334.4],
  ]) {
    n.push(
      ided(`pump-trench-valve-${k}`, box(x - 0.25, 99.25, x + 0.25, 99.75, 0.05, 1.0, C.crane)),
    );
    n.push(
      ided(`pump-trench-header-${k}`, drawn(x - 0.12, 98.5, x + 0.12, 100.5, 0.25, 0.5, steel)),
    );
  }

  // The walls: the hall round the switch room (two rooms overlapping make its partitions).
  const door = (name) => ({ color: steel, name });
  const openings = [
    { axis: 'z', c: X0, at: 100, w: 1.2, y: FL, h: 2.2, door: door('Pump house') },
    { axis: 'z', c: X0, at: 106.6, w: 1.0, y: FL, h: 2.2, door: door('Switch room') },
    { axis: 'z', c: X1, at: 106.6, w: 1.2, y: FL, h: 2.2, door: door('Pump house') },
    { axis: 'x', c: Z1, at: 334, w: 1.2, y: FL, h: 2.2, door: door('Pump house') },
    { axis: 'x', c: SW[1], at: 324.4, w: 1.0, y: FL, h: 2.1, door: door('Switch room') },
    { axis: 'x', c: Z0, at: 327.5, w: 2, y: 1.6, h: 0.9, glass },
    { axis: 'z', c: X1, at: 99.6, w: 1.4, y: 1.6, h: 0.9, glass },
    { axis: 'x', c: Z1, at: 331.5, w: 1.6, y: 1.6, h: 0.9, glass },
  ];
  n.push(
    ...roomWalls({
      rooms: [
        { r: PH, yb: FL, yt: CEIL },
        { r: SW, yb: FL, yt: CEIL },
      ],
      openings,
      inside: C.offices,
      outside: BRICK,
    }),
  );
  n.push(
    ...union([[X0 - 0.1, Z0 - 0.1, X1 + 0.1, Z1 + 0.1]], [hole], CEIL, DECK, '#6d7074').map(
      (b, k) => ({ ...b, id: `pump-roof-${k + 1}` }),
    ),
  );

  // The switch room: the stair along its south wall, open under, the switchgear along the
  // partition facing it, the board by the hall door. The hole up is railed.
  n.push({
    type: 'stairs',
    id: 'pump-stair',
    color: steel,
    pos: [328.05, FL, 108.1],
    yaw: -90,
    size: [1.0, DECK - FL, 3.9],
    thickness: 0.25,
  });
  n.push(
    ...rail(
      'pump-stair-hole-rail',
      [326.6, hole[1] - 0.03],
      [hole[2], hole[1] - 0.03],
      DECK,
      steel,
    ),
  );
  n.push(prefab('switchgear-cabinet', 327.6, 105.05, { id: 'pump-mcc' }, FL));
  n.push(prefab('electrical-panel', 330.38, 106, { id: 'pump-board', yaw: -90 }, FL));

  // The hall: two pumps on the lines from the tanks, the suction header along the north wall
  // to them, the crane beam and its hoist over them, a bench against the
  // switch room's wall (clear of the window) and the drums by the east end.
  n.push(prefab('pump-set', 327.6, 100.3, { id: 'pump-1' }, FL));
  n.push(prefab('pump-set', 327.6, 102.7, { id: 'pump-2' }, FL));
  n.push({
    type: 'cylinder',
    id: 'pump-suction-header',
    pos: [324.5, r2(FL + 0.85 - 1.3), 98.45],
    roll: 90,
    radius: 0.16,
    height: 2.6,
    sides: 8,
    color: steel,
  });
  n.push(ided('pump-suction-drop', drawn(325.65, 98.3, 325.95, 98.6, FL + 0.3, FL + 0.7, steel)));
  n.push(ided('pump-crane-beam', drawn(X0 + 0.15, 101.4, X1 - 0.15, 101.6, 2.78, 2.98, C.crane)));
  n.push(ided('pump-hoist-trolley', drawn(327.3, 101.3, 327.9, 101.7, 2.6, 2.78, DARK)));
  n.push(ided('pump-hoist-block', drawn(327.45, 101.35, 327.75, 101.65, 2.2, 2.6, C.crane)));
  n.push(ided('pump-hoist-chain', drawn(327.58, 101.48, 327.62, 101.52, 1.75, 2.2, DARK)));
  n.push(ided('pump-hoist-hook', drawn(327.52, 101.46, 327.68, 101.54, 1.62, 1.75, DARK)));
  n.push(prefab('workbench', 331.05, 106.6, { id: 'pump-bench', yaw: 90 }, FL));
  n.push(prefab('spill-pallet-drums', 335.6, 103.6, { id: 'pump-drums', yaw: 90 }, FL));
  n.push(prefab('notice-board', 330.2, 98.12, { id: 'pump-notices' }, FL));
  for (const [k, x, z] of [
    [1, 326, 101.5],
    [2, 333.5, 102],
    [3, 333.5, 107],
    [4, 326.5, 106.5],
  ])
    n.push(
      ided(
        `pump-lamp-${k}`,
        drawn(x - 0.6, z - 0.08, x + 0.6, z + 0.08, CEIL - 0.08, CEIL - 0.01, '#e8e2c8'),
      ),
    );

  // The control room on the roof, glazed west down the aisle and south to the high tanks.
  const crOpenings = [
    { axis: 'x', c: CR[1], at: 328.9, w: 1, y: DECK, h: 2.1, door: door('Control room') },
    { axis: 'z', c: CR[0], at: 106.6, w: 2.8, y: 4.1, h: 1, glass },
    { axis: 'x', c: CR[3], at: 325.2, w: 2, y: 4.1, h: 1, glass },
    { axis: 'z', c: CR[2], at: 106, w: 1.6, y: 4.1, h: 1, glass },
  ];
  n.push(
    ...roomWalls({
      rooms: [{ r: CR, yb: DECK, yt: 5.6 }],
      openings: crOpenings,
      inside: C.offices,
      outside: CLAD,
    }),
  );
  n.push(
    ided(
      'control-room-ceiling',
      box(CR[0] - 0.25, CR[1] - 0.25, CR[2] + 0.25, CR[3] + 0.25, 5.6, 5.8, ROOF),
    ),
  );
  n.push(prefab('console-bank', 324.15, 106.4, { id: 'control-console', yaw: 90 }, DECK));
  n.push(prefab('office-chair', 325.3, 106.2, { id: 'control-chair', yaw: -80 }, DECK));

  // The roof's rails, gaps where the walkway lands and to drop north and south.
  const [x0, z0, x1, z1] = [X0 - 0.07, Z0 - 0.07, X1 + 0.07, Z1 + 0.07];
  for (const [id, a, b] of [
    ['n-1', [x0, z0], [333.8, z0]],
    ['n-2', [335.4, z0], [x1, z0]],
    ['w-1', [x0, z0], [x0, WZ[0] - 0.01]],
    ['w-2', [x0, WZ[1] + 0.01], [x0, z1]],
    ['e-1', [x1, z0], [x1, WZ[0] - 0.01]],
    ['e-2', [x1, WZ[1] + 0.01], [x1, z1]],
    ['s-1', [CR[2] + 0.15, z1], [333.2, z1]],
    ['s-2', [334.8, z1], [x1, z1]],
  ])
    n.push(...rail(`pump-roof-rail-${id}`, a, b, DECK, C.crane));
  // corner posts where they meet the walkway's rails
  for (const [s, x] of [
    ['w', x0 + 0.01],
    ['e', x1 - 0.01],
  ])
    for (const [t, z] of [
      ['n', WZ[0] + 0.03],
      ['s', WZ[1] - 0.03],
    ])
      n.push(
        ided(
          `pump-roof-post-${s}${t}`,
          box(x - 0.04, z - 0.04, x + 0.04, z + 0.04, DECK, DECK + 1.03, C.crane),
        ),
      );

  return [...n, ...pumpHouseOutside({ C, PH, CR, DECK, LZ, openings, crOpenings })];
}

/** The pump house's own look (see the header). */
function pumpHouseOutside({ C, PH, CR, DECK, LZ, openings, crOpenings }) {
  const out = [];
  const [X0, Z0, X1, Z1] = PH;
  let k = 0;
  const put = (node) => out.push({ id: `ph-ext-${++k}`, ...node });
  /** The outer face of the wall on line c ('x': along x at z = c; 'z': along z at x = c). */
  const face = (axis, c, mid, t = 0.1) => c + Math.sign(c - mid) * t;
  /** A skin on that face over [a, b] along it and [y0, y1] up, p proud. */
  const skin = (axis, c, mid, a, b, y0, y1, p, color, extra = {}) => {
    const f = face(axis, c, mid);
    const s = Math.sign(c - mid);
    const [n0, n1] = s > 0 ? [f, f + p] : [f - p, f];
    put(
      axis === 'z'
        ? drawn(n0, a, n1, b, y0, y1, color, extra)
        : drawn(a, n0, b, n1, y0, y1, color, extra),
    );
  };
  const midX = (X0 + X1) / 2;
  const midZ = (Z0 + Z1) / 2;
  const midOf = (axis) => (axis === 'z' ? midX : midZ);
  const outer = openings.filter((o) => o.c === X0 || o.c === X1 || o.c === Z0 || o.c === Z1);

  // concrete coping along the top of every wall, broken by nothing
  for (const [axis, c, a, b] of [
    ['x', Z0, X0 - 0.1, X1 + 0.1],
    ['x', Z1, X0 - 0.1, X1 + 0.1],
    ['z', X0, Z0 + 0.1, Z1 - 0.1],
    ['z', X1, Z0 + 0.1, Z1 - 0.1],
  ])
    skin(axis, c, midOf(axis), a, b, CEIL - 0.25, CEIL, 0.06, CONCRETE);

  // sills and lintels on the windows; steel frames, lintels and a hood on the doors
  for (const o of outer) {
    const m = midOf(o.axis);
    const [a, b] = [o.at - o.w / 2, o.at + o.w / 2];
    const top = o.y + o.h;
    if (o.glass) {
      skin(o.axis, o.c, m, a - 0.1, b + 0.1, o.y - 0.08, o.y, 0.1, CONCRETE);
      skin(o.axis, o.c, m, a - 0.12, b + 0.12, top, top + 0.15, 0.03, CONCRETE);
    } else {
      skin(o.axis, o.c, m, a - 0.08, a, o.y, top, 0.04, DARK);
      skin(o.axis, o.c, m, b, b + 0.08, o.y, top, 0.04, DARK);
      skin(o.axis, o.c, m, a - 0.15, b + 0.15, top, top + 0.15, 0.03, CONCRETE);
    }
  }

  // PUMP HOUSE is painted on the south and north faces (below), centered on these
  const NAME = { [Z1]: 326.3, [Z0]: 332.2 };
  const half = textLength('PUMP HOUSE', 0.1) / 2 + 0.3;
  // brick piers at the corners and between the openings (solid: they look structural)
  const piers = [];
  for (const [axis, c, a, b] of [
    ['x', Z0, X0, X1],
    ['x', Z1, X0, X1],
    ['z', X0, Z0, Z1],
    ['z', X1, Z0, Z1],
  ]) {
    const ops = outer.filter((o) => o.axis === axis && o.c === c);
    // and the rack's lines into the end walls
    const busy = [...ops.map((o) => [o.at - o.w / 2 - 0.5, o.at + o.w / 2 + 0.5])];
    if (axis === 'z') busy.push([LZ[0] - 0.6, LZ[2] + 0.6]);
    if (axis === 'x') busy.push([NAME[c] - half, NAME[c] + half]);
    const count = Math.ceil((b - a) / 4.5);
    for (let j = 1; j < count; j++) {
      const at = a + ((b - a) * j) / count;
      if (busy.some(([p, q]) => at > p - 0.3 && at < q + 0.3)) continue;
      piers.push([axis, c, at]);
    }
  }
  for (const [axis, c, at] of piers)
    skin(axis, c, midOf(axis), at - 0.25, at + 0.25, FL, CEIL - 0.25, 0.12, BRICK, {
      collide: true,
    });

  // louvres high on the north and east walls, the hall's air
  for (const [axis, c, at] of [
    ['x', Z0, 324.2],
    ['z', X1, 103.6],
  ]) {
    const m = midOf(axis);
    skin(axis, c, m, at - 0.45, at + 0.45, 2.0, 2.7, 0.03, DARK);
    for (let i = 0; i < 4; i++)
      skin(axis, c, m, at - 0.42, at + 0.42, 2.07 + i * 0.16, 2.12 + i * 0.16, 0.07, '#5c6166');
  }

  // downpipes at the two corners away from the walkway's landings
  for (const [x, z] of [
    [X0 - 0.22, Z1 + 0.22],
    [X1 + 0.22, Z1 + 0.22],
  ])
    put(drawn(x - 0.07, z - 0.07, x + 0.07, z + 0.07, FL, CEIL, DARK));

  // PUMP HOUSE on the faces the high tanks and the fuel office see
  const cell = 0.1;
  out.push(
    ...paint('PUMP HOUSE', {
      at: [NAME[Z1], 1.95, face('x', Z1, midZ)],
      out: [0, 1],
      cell,
      color: '#e4dfd2',
      off: 0.02,
    }).map((p, i) => ({ ...p, id: `ph-ext-name-s-${i + 1}` })),
  );
  out.push(
    ...paint('PUMP HOUSE', {
      at: [NAME[Z0], 1.95, face('x', Z0, midZ)],
      out: [0, -1],
      cell,
      color: '#e4dfd2',
      off: 0.02,
    }).map((p, i) => ({ ...p, id: `ph-ext-name-n-${i + 1}` })),
  );

  // the rack's lines flanged into the end walls, under where they turn down
  for (const [s, x] of [
    ['w', X0],
    ['e', X1],
  ])
    for (const zc of LZ) {
      const f = face('z', x, midX);
      const [a, b] = s === 'w' ? [f - 0.38, f] : [f, f + 0.38];
      put(drawn(a, zc - 0.15, b, zc + 0.15, 1.25, 1.55, C.fence));
      put(
        drawn(
          s === 'w' ? f - 0.1 : f,
          zc - 0.24,
          s === 'w' ? f : f + 0.1,
          zc + 0.24,
          1.16,
          1.64,
          DARK,
        ),
      );
    }

  // the ventilation stack at the north-east corner: a duct out of the wall up to it
  const [sx, sz] = [336.2, Z0 - 0.75];
  put(box(sx - 0.45, sz - 0.45, sx + 0.45, sz + 0.45, 0, 0.3, CONCRETE));
  put({
    type: 'cylinder',
    pos: [sx, 0.3, sz],
    radius: 0.32,
    height: 8.4,
    sides: 10,
    color: '#7b8086',
  });
  put({
    type: 'cylinder',
    pos: [sx, 8.7, sz],
    radius: 0.5,
    radiusTop: 0.05,
    height: 0.4,
    sides: 10,
    color: DARK,
    collide: false,
  });
  put({
    type: 'cylinder',
    pos: [sx, 3.4, sz],
    radius: 0.36,
    height: 0.08,
    sides: 10,
    color: DARK,
    collide: false,
  });
  put({
    type: 'cylinder',
    pos: [sx, 6.2, sz],
    radius: 0.36,
    height: 0.08,
    sides: 10,
    color: DARK,
    collide: false,
  });
  put(box(sx - 0.22, sz + 0.3, sx + 0.22, face('x', Z0, midZ), 2.2, 2.62, '#7b8086'));
  put(drawn(sx - 0.3, sz + 0.38, sx + 0.3, sz + 0.58, 2.1, 2.72, DARK)); // the fan

  // The control room: steel cladding with its sheets' ribs, a dark skirt, corner trims,
  // framed windows; a mono-pitch roof rising south toward its view, an aerial on it.
  const cmx = (CR[0] + CR[2]) / 2;
  const cmz = (CR[1] + CR[3]) / 2;
  const cm = (axis) => (axis === 'z' ? cmx : cmz);
  for (const [axis, c, a, b] of [
    ['x', CR[1], CR[0] - 0.1, CR[2] + 0.1],
    ['x', CR[3], CR[0] - 0.1, CR[2] + 0.1],
    ['z', CR[0], CR[1] + 0.1, CR[3] - 0.1],
    ['z', CR[2], CR[1] + 0.1, CR[3] - 0.1],
  ]) {
    skin(axis, c, cm(axis), a, b, DECK, DECK + 0.3, 0.04, DARK);
    const ops = crOpenings.filter((o) => o.axis === axis && o.c === c);
    for (let t = a + 0.5; t < b - 0.3; t += 0.6) {
      const hit = ops.filter((o) => t > o.at - o.w / 2 - 0.08 && t < o.at + o.w / 2 + 0.08);
      if (!hit.length)
        skin(axis, c, cm(axis), t - 0.03, t + 0.03, DECK + 0.3, 5.6, 0.03, '#9da29b');
      else
        for (const o of hit) {
          if (o.y > DECK + 0.4)
            skin(axis, c, cm(axis), t - 0.03, t + 0.03, DECK + 0.3, o.y - 0.08, 0.03, '#9da29b');
          if (o.y + o.h < 5.4)
            skin(axis, c, cm(axis), t - 0.03, t + 0.03, o.y + o.h + 0.08, 5.6, 0.03, '#9da29b');
        }
    }
    for (const o of ops) {
      const [p, q] = [o.at - o.w / 2, o.at + o.w / 2];
      if (o.glass) {
        skin(axis, c, cm(axis), p - 0.08, q + 0.08, o.y - 0.08, o.y, 0.07, DARK);
        skin(axis, c, cm(axis), p - 0.08, q + 0.08, o.y + o.h, o.y + o.h + 0.08, 0.05, DARK);
      } else
        skin(axis, c, cm(axis), p - 0.3, q + 0.3, o.y + o.h + 0.2, o.y + o.h + 0.28, 0.7, DARK);
    }
  }
  for (const [x, z] of [
    [CR[0], CR[1]],
    [CR[2], CR[1]],
    [CR[0], CR[3]],
    [CR[2], CR[3]],
  ])
    put(drawn(x - 0.16, z - 0.16, x + 0.16, z + 0.16, DECK, 5.6, DARK));
  // the mono-pitch roof on the flat ceiling, its sheet overhanging, a fascia along the high eave
  const rise = 0.55;
  const [rz0, rz1] = [CR[1] - 0.25, CR[3] + 0.25];
  put({
    type: 'ramp',
    pos: [cmx, 5.8, r2((rz0 + rz1) / 2)],
    size: [r2(CR[2] - CR[0] + 0.5), rise, r2(rz1 - rz0)],
    color: CLAD,
  });
  put(
    along(
      [cmx, 5.84, rz0 - 0.3],
      [cmx, 5.8 + rise + 0.1, rz1 + 0.35],
      r2(CR[2] - CR[0] + 0.9),
      0.06,
      ROOF,
    ),
  );
  put(drawn(CR[0] - 0.45, rz1 + 0.3, CR[2] + 0.45, rz1 + 0.42, 5.95, 6.47, DARK));
  put(drawn(cmx + 2.6, cmz - 0.05, cmx + 2.7, cmz + 0.05, 6.1, 8.2, DARK)); // the aerial
  put(drawn(cmx + 2.3, cmz - 0.03, cmx + 3.0, cmz + 0.03, 7.6, 7.66, DARK));
  // the air conditioner on brackets on its east wall, out of reach
  const ex = face('z', CR[2], cmx);
  put(drawn(ex, 107.3, ex + 0.45, 108.2, 4.5, 5.1, '#c9c6bd'));
  put(drawn(ex + 0.44, 107.45, ex + 0.46, 108.05, 4.6, 5.0, DARK));

  // the switch room's supply: a transformer across the junction from its door, its sign
  out.push(prefab('transformer-enclosure', 319.4, 107.6, { id: 'pump-transformer', yaw: 90 }));
  out.push(
    prefab(
      'high-voltage-sign',
      face('z', X0, midX) - 0.01,
      105.6,
      { id: 'pump-switch-sign', yaw: -90 },
      2.4,
    ),
  );
  return out;
}
