// The Port's Dorms (roadmap PT-9; the image's Worker Barracks), used by gen-port.mjs: the
// image's three long blocks round a courtyard. Each block is built in its own frame (x along
// its length, z across it with +z to the courtyard, origin at its middle on the ground) and
// turned to the image's angle.
//
// Workers' housing laid out for tactical play (docs/features/maps/port.md → Dorms). The north and
// south blocks' rooms, openings and furniture are data in port-dorms-layout.mjs; the west
// block's are here:
// - West block, the mess block: the mess hall is the big open fight (columns, tables, the
//   serving line), and a collapse comes down into it from the squat upstairs. Upstairs
//   bookcases split the lounge; the north end flat is a dead end on purpose.
//
// Link types (TYPES): doors and gaps the AI walks; breaches (holes knocked through, the AI
// walks them; `big` ones dressed with the wall-breach prefab); ports and hatches are
// waist-high holes you vault, so the AI can't follow (level-design.md 7) and they also make
// peeks. Collapses are a slab fallen onto the floor below as a ramp the AI walks; the hole
// over it is only its upper part, so every edge drops onto the ramp (under 2.7 m).
//
// Loot: scripts/port-loot.mjs.
import { box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { DORM_LOOK } from './port-dorms-exterior.mjs';
import { blockPlan, WEST_NUMBERS } from './port-dorms-layout.mjs';

const ided = (id, node) => ({ id, ...node });
export const G = 3.4; // the ground floor's ceiling
export const U = 3.6; // the upper floor
export const UT = 7; // its ceiling, the roof
const RAIL = 1.1;
// The stair core prefab (content/prefabs/dorm-stair-core.json): origin on the floor at the
// middle of the flight's foot, climbing +z; walls 1.05 out either side, its head 0.15 behind
// the foot and the panel under the top step to 6.12. A floor to floor of U and a ceiling at
// UT are built into it.
export const CORE = 'dorm-stair-core';
const CORE_HALF = 1.05;
const CORE_BACK = -0.15;
const CORE_TOP = 6.12;
// The stairwell prefab (content/prefabs/dorm-stair-u.json): a U of two flights walled in on
// three sides, its origin at the middle of its front, going in +z. You enter and leave by the
// front on both floors, so it backs into a room's corner with no floor left round it.
export const STAIR_U = 'dorm-stair-u';
const U_HALF = 1.525;
const U_DEPTH = 4.22;
// The floors' finish (the user's call: not the green deck).
export const FLOOR = '#8a8478';
// The south block's outside stair: its landing's z span (against the west end wall, the
// doorway in its middle) and the flight's run, which climbs −z onto it.
const STAIR = { landing: [-1, 1.5], run: 6 };
const DORM_STEEL = '#3d4148'; // rails
// A collapse's hole starts this far up its ramp: the surface there is 0.9 m, so a head going
// up the slope clears the slab's edge (at 0.4 the capsule caught on it), and every edge of
// the hole drops under 2.7 m onto the ramp.
export const COLLAPSE_HOLE = 0.25;

/** Openings by type, sizes relative to the floor: w wide, from y up h. */
export const TYPES = {
  door: { w: 1, h: 2.1, leaf: true },
  odoor: { w: 1.4, h: 2.3, leaf: true }, // outside doors
  doorway: { w: 1.2, h: 2.2 }, // an open doorway (no door) in an outside wall
  gap: { w: 1.2, h: 2.1 }, // a doorway without its door
  arch: { w: 2.4, h: 2.4 },
  breach: { w: 1.3, h: 2 }, // knocked through: the AI walks it
  big: { w: 3.4, h: 2.9, dress: 'wall-breach' },
  port: { w: 1, y: 0.85, h: 1 }, // vault through: player only
  hatch: { w: 2, y: 0.95, h: 1 }, // a serving hatch: vault through, player only
  key: { w: 1, h: 2.1, leaf: true }, // a locked door (the plan's `keys` names its key)
  well: { w: 3.04, h: 3.4 }, // a stairwell room's whole front, floor to ceiling
};

/**
 * Each block's plan. Rooms: id → [x0, z0, x1, z1, kind, { noWin }] (kind 'stairs' gets no
 * windows). out: [room, side, at, type] (side n −z, s +z, w −x, e +x). links: [a, b, type,
 * at, w?] through their shared wall. furn: [prefab, x, z, yaw]. Stairs: a stair core with its
 * foot [x, z] (the middle of the flight's foot) and dir the way it climbs. Collapses: r
 * [x0, z0, x1, z1] the ramp's footprint and dir the way it climbs.
 */
export function plans(X, Z) {
  return {
    bn: blockPlan('bn'),
    bs: blockPlan('bs'),
    bw: {
      numbers: [{}, WEST_NUMBERS],
      stairs: [
        { k: 's', foot: [-26.505, -7.15], dir: '-x', u: true },
        { k: 'hub', foot: [9.68, 7.15], dir: '+x', u: true },
      ],
      collapses: [{ k: 'mess', r: [-20, -6.5, -14, -4.1], dir: '-x' }],
      columns: [
        [-19.5, 2.5],
        [-13, 2.5],
        [-7, -3.5],
      ],
      floors: [
        {
          rooms: {
            ss: [-X, -Z, -24.825, Z, 'stairs'],
            mess: [-24.825, -Z, -2, Z, 'mess'],
            kit: [-2, -Z, 8, -0.5, 'kitchen', { noWin: ['n'] }],
            ent: [-2, -0.5, 8, Z, 'entry'],
            hub: [8, -Z, 14, Z, 'stairs'],
            cs: [14, -Z, 22, -1, 'cold store'],
            lk: [14, -1, 22, Z, 'lockers'],
            ns: [22, -Z, X, Z, 'store'],
          },
          out: [
            ['ss', 'w', 5, 'odoor'],
            ['mess', 's', -10, 'odoor'],
            ['ent', 's', 5.5, 'odoor'],
            ['ns', 'e', -1, 'odoor'],
          ],
          links: [
            ['ss', 'mess', 'door', -3],
            ['ss', 'mess', 'gap', 4.5],
            ['mess', 'kit', 'hatch', -5],
            ['mess', 'kit', 'door', -2],
            ['mess', 'ent', 'arch', 4, 3],
            ['kit', 'ent', 'door', 3],
            ['kit', 'hub', 'door', -4],
            ['ent', 'hub', 'gap', 3],
            ['hub', 'cs', 'door', -4],
            ['hub', 'lk', 'door', -0.3],
            ['cs', 'lk', 'port', 19],
            ['cs', 'ns', 'door', -4],
            ['lk', 'ns', 'big', 4],
          ],
          furn: [
            ['food-court-table', -21.5, 5.5, 0],
            ['food-court-table', -16.5, 5.5, 0],
            ['food-court-table', -10.5, 4.2, 0],
            ['food-court-table', -6.5, 7, 0],
            ['service-hutch', -4.5, 4, 90],
            ['food-court-table', -21.5, -0.5, 0],
            ['food-court-table', -10, -0.5, 0],
            ['food-court-table', -6, 1.5, 0],
            ['prep-table', -7.5, -8.2, 0],
            ['vending-machine', -24.275, 0.5, 90],
            ['ceiling-debris', -17, -2.2, 0],
            ['kitchen-run', 0, -8.355, 0],
            ['kitchen-run', 2.5, -8.355, 0],
            ['kitchen-run', 5, -8.355, 0],
            ['fridge-v2', 7.2, -7.4, -90],
            ['prep-table', 1.2, -4.8, 0],
            ['vending-machine', 7.45, 6.5, -90],
            ['water-cooler', -1.5, 0, 0],
            ['table-and-chairs', 2.5, 3.5, 0],
            ['mall-bench', 1, 8.2, 180],
            ['locker-bank', 9.5, -8.375, 0],
            ['refrigerator', 15.5, -7.975, 0],
            ['refrigerator', 16.4, -7.975, 0],
            ['metal-shelving', 17.5, -5, 90],
            ['metal-shelving', 17.5, -3.8, 90],
            ['metal-shelving', 19.8, -7.1, 90],
            ['metal-shelving', 21.62, -6.5, -90],
            ['locker-bank', 17, 2, 90],
            ['locker-bank', 17, 6.4, 90],
            ['locker-bank', 19.3, 4.2, 90],
            [],
            ['workbench', 24.2, -8.275, 0],
            ['tool-chest', 28.3, -8.4, 0],
            ['metal-shelving', 30.445, 1.8, -90],
            ['metal-shelving', 30.445, 6.5, -90],
            ['wood-pallet-boxes', 26.5, 2, 10],
            ['stock-crate', 27, -4.5, 0],
            ['prep-table', 3.6, -4.8, 0],
            ['prep-table', -5.2, -8.2, 0],
          ],
        },
        {
          rooms: {
            ss: [-X, -Z, -24.825, Z, 'stairs'],
            sq: [-24.825, -Z, -12, -1, 'squat'],
            c1: [-24.825, -1, -12, 1.5, 'corridor'],
            r1: [-24.825, 1.5, -19, Z, 'bedroom'],
            r2: [-19, 1.5, -12, Z, 'twin'],
            lounge: [-12, -Z, -2, Z, 'lounge'],
            c2: [-2, -1, 8, 1.5, 'corridor'],
            b1: [-2, -Z, 3, -1, 'bath'],
            b3: [3, -Z, 8, -1, 'bedroom'],
            b2: [-2, 1.5, 4, Z, 'study'],
            b4: [4, 1.5, 8, Z, 'bedroom'],
            hub: [8, -Z, 14, Z, 'stairs'],
            lobby: [14, 1.5, 21, Z, 'lobby'],
            c3: [14, -1, 24, 1.5, 'corridor'],
            n1: [14, -Z, 19, -1, 'bedroom'],
            n2: [19, -Z, 24, -1, 'bedroom'],
            s5: [21, 1.5, 24, Z, 'bath'],
            endA: [24, -Z, X, -1, 'flat'],
            endB: [24, -1, X, Z, 'flat'],
          },
          out: [],
          links: [
            ['ss', 'c1', 'gap', 0.25],
            ['ss', 'r1', 'door', 5],
            ['ss', 'sq', 'door', -5],
            ['c1', 'sq', 'door', -22.5],
            ['c1', 'sq', 'breach', -13.5],
            ['c1', 'r1', 'door', -20],
            ['c1', 'r2', 'door', -15],
            ['c1', 'lounge', 'arch', 0.25, 2],
            ['sq', 'lounge', 'door', -5],
            ['r1', 'r2', 'port', 5],
            ['r2', 'lounge', 'breach', 5],
            ['lounge', 'c2', 'gap', 0.25],
            ['lounge', 'b2', 'door', 5],
            ['c2', 'b1', 'door', 1],
            ['c2', 'b3', 'door', 6.5],
            ['c2', 'b2', 'door', 3],
            ['b3', 'hub', 'door', -2.6],
            ['b2', 'b4', 'breach', 5],
            ['b4', 'hub', 'door', 5],
            ['c2', 'hub', 'gap', 0.25],
            ['hub', 'n1', 'door', -5],
            ['hub', 'c3', 'gap', 0.25],
            ['c3', 'lobby', 'arch', 18, 2],
            ['c3', 'n1', 'door', 16.5],
            ['c3', 'n2', 'door', 20],
            ['c3', 's5', 'door', 22.5],
            ['c3', 'endB', 'door', 0.25],
            ['n1', 'n2', 'breach', -5],
            ['endA', 'endB', 'door', 28],
          ],
          furn: [
            ['mattress-bed', -23.5, -7.625, 0],
            ['mattress-bed', -14, -7.625, 0],
            ['couch-fallen', -18, -2.4, 0],
            ['duffle-bag', -21.5, -2.2, 0],
            ['burn-barrel', -22.5, -4.5, 0],
            ['bed-double', -22, 7.555, 180],
            ['wardrobe', -24.375, 2.55, 90],
            ['mattress-bed', -17.5, 7.625, 180],
            ['mattress-bed', -15, 7.625, 180],
            ['wooden-table', -16, 3.5, 0],
            // the lounge: bookcases back to back across its middle (off the corridors' line),
            // the television and its couches north of them, the games south
            ['bookcase-tall', -7.24, 0.3, -90],
            ['bookcase-tall', -6.76, 0.3, 90],
            ['tv-unit', -11.64, -7.2, 90],
            ['couch', -8, -7.2, -90],
            ['pool-table', -7, 5, 90],
            ['toilet', -1, -8.32, 0],
            ['bathtub', 2.47, -7.785, 0],
            ['bathroom-sink-counter', -1.58, -4.5, 90],
            ['bed-double', 5, -7.555, 0],
            ['wardrobe', 7.55, -6.2, -90],
            ['desk', 1, 8.275, 180],
            ['office-chair', 1, 7.5, 0],
            ['mattress-bed', -0.85, 2.6, 90],
            ['wardrobe', 6, 1.95, 0],
            ['mattress-bed', 6, 7.625, 180],
            ['vending-machine', 20.45, 5, -90],
            ['mall-bench', 19, 8.2, 180],
            ['mattress-bed', 16.5, -7.625, 0],
            ['footlocker', 16.5, -6.2, 0],
            ['wardrobe', 18.55, -2, -90],
            ['bed-double', 21.5, -7.555, 0],
            ['desk', 23.5, -4.5, -90],
            ['toilet', 22.5, 8.315, 180],
            ['bathroom-sink-counter', 21.42, 4.5, 90],
            ['bed-double', 27.5, -7.555, 0],
            ['wardrobe', 24.55, -5, 90],
            null, // the safe, taken out (the user: one safe a place)
            ['tv-unit', 27.5, 8.415, 180],
            ['couch', 27.5, 6, 0],
            ['table-and-chairs', 29.2, 1.5, 0],
            ['couch', -9.8, -8.2, 0],
            ['coffee-table', -9.8, -7, 0],
            ['table-and-chairs', -4.4, -5.6, 90],
            ['floor-lamp', -2.5, -8.2, 0],
            ['water-cooler', -2.5, -2.6, -90],
            ['foosball-table', -10.6, 7.4, 0],
            ['couch', -11.45, 2.5, 90],
            ['arcade-cabinet', -2.55, 7.5, -90],
            ['arcade-cabinet', -2.55, 6.6, -90],
            ['potted-plant', -2.5, 2.2, 0],
          ],
        },
      ],
    },
  };
}

export const YAW = { '+z': 0, '-z': 180, '+x': 90, '-x': -90 };

/**
 * Furniture retinted for workers' housing: worn wood and dull paint, as the stair cores.
 */
const DORM_TINTS = {
  'locker-bench': { slat: '#6e5038', steel: '#4e4a44' },
};

/**
 * The stair halls: the rooms the walled cores stand in, dressed as the block's entrance hall
 * (ground) or a lived-in landing (upper), never an empty room round a stair (the user's rule).
 * By block, then floor: [prefab, x, z, yaw] in the block's frame, clear of every door's swing
 * and of the core's way in and out.
 */
const STAIR_HALLS = {
  bw: [
    [
      // the south entrance hall
      ['mail-pigeonholes', -28, 8.495, 180],
      ['coat-rack', -30.72, 7.3, 90],
      ['locker-bench', -25.255, 1, -90],
      ['notice-board', -24.955, 7, -90],
      ['wheelie-bin', -30.1, -5.1, 90],
      // the hub
      ['mail-pigeonholes', 12, -8.495, 0],
      ['notice-board', 8.13, 0.5, 90],
      ['locker-bench', 12, 5.38, 180],
      ['coat-rack', 13.82, 3.6, -90],
    ],
    [
      [],
      ['couch-fallen', -28.4, 6.6, 160],
      ['stock-cartons', -25.7, 7.9, 0],
      ['wooden-table', -30.3, 1.6, 90],
      ['wooden-chair', -29.5, 1.6, -90],
      [],
      ['mattress-bed', 10.5, -6.9, 90],
      ['wooden-chair', 12.5, -7.8, 200],
      ['couch', 12.2, 5.15, 180],
      ['stock-cartons', 13.3, 3.2, 0],
    ],
  ],
};
export const alongX = (dir) => dir === '+x' || dir === '-x';

/** The rooms a door number is read from. */
const PUBLIC = new Set(['corridor', 'hall', 'stairs', 'lounge', 'lobby', 'wrecked']);

/** A room's number on a plate on a wall's face, at `at` along it, its foot at y (drawn). */
function doorNumber({ axis, c, side, num }, at, y) {
  const f = c + side * 0.1;
  const face = [f, f + side * 0.02].sort((p, q) => p - q);
  const [w, h] = [0.27, 0.2];
  const rect =
    axis === 'x' ? [at - w, face[0], at + w, face[1]] : [face[0], at - w, face[1], at + w];
  return [
    drawn(...rect, y, y + h, DORM_LOOK.accent),
    ...paint(num, {
      at: axis === 'x' ? [at, y + 0.04, f] : [f, y + 0.04, at],
      out: axis === 'x' ? [0, side] : [side, 0],
      cell: 0.024,
      color: DORM_LOOK.number,
      depth: 0.008,
      fine: true,
    }),
  ];
}

/** A run's footprint split along its climb: the part from fraction f to its top. */
export function topPart([x0, z0, x1, z1], dir, f) {
  if (dir === '+z') return [x0, z0 + f * (z1 - z0), x1, z1];
  if (dir === '-z') return [x0, z0, x1, z1 - f * (z1 - z0)];
  if (dir === '+x') return [x0 + f * (x1 - x0), z0, x1, z1];
  return [x0, z0, x1 - f * (x1 - x0), z1];
}

/** A stair's footprint ([x0, z0, x1, z1]) from its foot and the way it climbs. */
export function coreRect({ foot: [fx, fz], dir, u }) {
  const t = (YAW[dir] * Math.PI) / 180;
  const [half, back, top] = u ? [U_HALF, 0, U_DEPTH] : [CORE_HALF, CORE_BACK, CORE_TOP];
  const pts = [
    [-half, back],
    [half, back],
    [-half, top],
    [half, top],
  ].map(([x, z]) => [
    fx + x * Math.cos(t) + z * Math.sin(t),
    fz - x * Math.sin(t) + z * Math.cos(t),
  ]);
  const xs = pts.map((q) => q[0]);
  const zs = pts.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}

/** The part below fraction f. */
export function bottomPart([x0, z0, x1, z1], dir, f) {
  if (dir === '+z') return [x0, z0, x1, z0 + f * (z1 - z0)];
  if (dir === '-z') return [x0, z1 - f * (z1 - z0), x1, z1];
  if (dir === '+x') return [x0, z0, x0 + f * (x1 - x0), z1];
  return [x1 - f * (x1 - x0), z0, x1, z1];
}

/** The shared wall of two rooms: { axis, c, a, b } (a..b its span along the wall). */
export function shared(p, q) {
  const [px0, pz0, px1, pz1] = p;
  const [qx0, qz0, qx1, qz1] = q;
  const ov = (a0, a1, b0, b1) => [Math.max(a0, b0), Math.min(a1, b1)];
  for (const [c, o] of [
    [px1, qx0],
    [px0, qx1],
  ])
    if (Math.abs(c - o) < 1e-6) {
      const [a, b] = ov(pz0, pz1, qz0, qz1);
      if (b - a > 0.5) return { axis: 'z', c, a, b };
    }
  for (const [c, o] of [
    [pz1, qz0],
    [pz0, qz1],
  ])
    if (Math.abs(c - o) < 1e-6) {
      const [a, b] = ov(px0, px1, qx0, qx1);
      if (b - a > 0.5) return { axis: 'x', c, a, b };
    }
  return null;
}

/**
 * One dorm block, L × D, its plan by id ('bn', 'bs', 'bw'); `extra` openings (the
 * skybridge's) go in with the rest.
 * @param {{ C: Record<string, any>, id: string, L: number, D: number,
 *   extra?: Record<string, any>[] }} o
 */
export function barracksBlock({ C, id, L, D, extra = [] }) {
  const n = [];
  const steel = C.fence;
  const wood = '#7a6048';
  const glass = C['ship-glass'];
  const [X, Z] = [L / 2, D / 2];
  const plan = plans(X, Z)[id];
  const rooms = [];
  const openings = [...extra];
  let breaches = 0;

  plan.floors.forEach((fl, f) => {
    const [yb, yt] = f ? [U, UT] : [0, G];
    const tag = f ? 'upper' : 'ground';
    const R = fl.rooms;
    for (const [k, r] of Object.entries(R)) {
      if (r[0] >= r[2] || r[1] >= r[3]) throw new Error(`${id} ${tag} ${k}: bad rect`);
      rooms.push({ r: r.slice(0, 4), yb, yt });
    }
    const open = (axis, c, at, type, w, name, key) => {
      const t = TYPES[type];
      if (!t) throw new Error(`${id}: no opening type ${type}`);
      const o = { axis, c, at, w: w ?? t.w, y: yb + (t.y ?? 0), h: t.h };
      if (t.leaf)
        o.door = {
          color: ['door', 'key'].includes(type) ? wood : steel,
          name,
          ...(key && { key }),
        };
      openings.push(o);
      if (t.dress) {
        const [x, z] = axis === 'x' ? [at, c] : [c, at];
        n.push(
          prefab(
            t.dress,
            x,
            z,
            { id: `${id}-${f ? 'u' : 'g'}-breach-${++breaches}`, yaw: axis === 'x' ? 0 : 90 },
            yb,
          ),
        );
      }
    };
    const signs = [];
    for (const [a, b, type, at, w] of fl.links) {
      if (!R[a] || !R[b]) throw new Error(`${id} ${tag}: no room ${R[a] ? b : a}`);
      const s = shared(R[a], R[b]);
      if (!s) throw new Error(`${id} ${tag}: ${a} and ${b} share no wall`);
      const half = (w ?? TYPES[type].w) / 2;
      if (at - half < s.a + 0.1 || at + half > s.b - 0.1)
        throw new Error(
          `${id} ${tag}: ${a}–${b} ${type} at ${at} is off their wall ${s.a}..${s.b}`,
        );
      open(
        s.axis,
        s.c,
        at,
        type,
        w,
        `Dorms ${id} ${tag} ${a}-${b}`,
        type === 'key' ? plan.keys[f] : undefined,
      );
      // a number by the door, on the corridor's or hall's side of it
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        const num = plan.numbers?.[f][to];
        if (num && num !== plan.numbers[f][from] && PUBLIC.has(R[from][4])) {
          const [x0, z0, x1, z1] = R[from];
          const mid = s.axis === 'x' ? (z0 + z1) / 2 : (x0 + x1) / 2;
          signs.push({ ...s, num, at, half: TYPES[type].w / 2, side: Math.sign(mid - s.c) });
        }
      }
    }
    for (const [k, side, at, type] of fl.out) {
      const [x0, z0, x1, z1] = R[k];
      const [axis, c] = { n: ['x', z0], s: ['x', z1], w: ['z', x0], e: ['z', x1] }[side];
      open(axis, c, at, type, undefined, `Dorms ${id} ${tag} ${k} outside`);
      const num = plan.numbers?.[f][k];
      if (num) {
        const [a, b] = axis === 'x' ? [x0, x1] : [z0, z1];
        signs.push({ axis, c, a, b, num, at, half: TYPES[type].w / 2, side: Math.sign(c) });
      }
    }
    // Windows: each room's outside walls, in the widest stretches its openings leave
    for (const [x0, z0, x1, z1, kind, o = {}] of Object.values(R)) {
      if (kind === 'stairs') continue;
      const sides = [
        ['n', 'x', z0, x0, x1, z0 === -Z],
        ['s', 'x', z1, x0, x1, z1 === Z],
        ['w', 'z', x0, z0, z1, x0 === -X],
        ['e', 'z', x1, z0, z1, x1 === X],
      ];
      for (const [side, axis, c, a, b, outside] of sides) {
        if (!outside || o.noWin?.includes(side)) continue;
        let free = [[a + 0.5, b - 0.5]];
        for (const p of openings)
          if (p.axis === axis && Math.abs(p.c - c) < 1e-6 && p.y >= yb && p.y < yt) {
            const [s0, s1] = [p.at - p.w / 2 - 0.4, p.at + p.w / 2 + 0.4];
            free = free.flatMap(([u, v]) =>
              [
                [u, Math.min(v, s0)],
                [Math.max(u, s1), v],
              ].filter(([p0, p1]) => p1 - p0 > 0),
            );
          }
        if (plan.outsideStair && axis === 'z' && c === -X) {
          // the outside stair and its landing stand against the west end wall
          const [s0, s1] = [STAIR.landing[0] - 0.4, Z];
          free = free.flatMap(([u, v]) =>
            [
              [u, Math.min(v, s0)],
              [Math.max(u, s1), v],
            ].filter(([p0, p1]) => p1 - p0 > 0),
          );
        }
        free.sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
        const bath = kind === 'bath' || kind === 'washroom';
        const count = b - a > 9 && !bath ? 2 : 1;
        const spots = [];
        for (const at of o.win?.[side] ?? []) spots.push([at, 2]);
        for (const [u, v] of o.win?.[side] ? [] : free.slice(0, count)) {
          if (v - u < 1.2) continue;
          if (count === 2 && free.length === 1)
            // one long stretch: two windows a third and two thirds along it
            for (const t of [1 / 3, 2 / 3])
              spots.push([u + t * (v - u), Math.min(2, (v - u) / 3 - 0.3)]);
          else spots.push([(u + v) / 2, Math.min(2, v - u - 0.2)]);
        }
        // a bathroom's is one small high light, over anyone's head
        for (const [at, w] of spots)
          openings.push(
            bath
              ? { axis, c, at, w: Math.min(w, 0.8), y: yb + 1.8, h: 0.5, glass }
              : { axis, c, at, w, y: yb + 0.9, h: 1.3, glass },
          );
      }
    }
    // The door numbers, on the side of the door the wall leaves room
    for (const g of signs) {
      const clear = (at) =>
        at - 0.3 > g.a + 0.1 &&
        at + 0.3 < g.b - 0.1 &&
        openings.every(
          (p) =>
            p.axis !== g.axis ||
            Math.abs(p.c - g.c) > 1e-6 ||
            p.y < yb ||
            p.y >= yt ||
            Math.abs(p.at - at) > p.w / 2 + 0.32,
        );
      const at = [g.at + g.half + 0.4, g.at - g.half - 0.4].find(clear);
      // no wall either side (a corridor's end): over the door
      n.push(...(at === undefined ? doorNumber(g, g.at, yb + 2.3) : doorNumber(g, at, yb + 1.5)));
    }
    // Furnishings (no loot), then the stair halls' dressing
    // An empty entry is a piece taken out: the ids count places, and the loot pass names them.
    [...fl.furn, ...(STAIR_HALLS[id]?.[f] ?? [])].forEach((piece, k) => {
      if (!piece) return; // a piece taken out, its place kept so the ids after it don't move
      const [pf, x, z, yaw, named] = piece;
      if (!pf) return;
      n.push(
        prefab(
          pf,
          x,
          z,
          {
            id: named ?? `${id}-${f ? 'u' : 'g'}-${k + 1}-${pf}`,
            ...(yaw ? { yaw } : {}),
            ...(DORM_TINTS[pf] ? { colors: DORM_TINTS[pf] } : {}),
          },
          yb,
        ),
      );
    });
  });
  n.push(
    ...roomWalls({
      rooms,
      openings,
      inside: C['ship-inside'],
      outside: DORM_LOOK.wall,
      floor: FLOOR,
    }),
  );

  // The upper floor, holed over the stairs and over the collapses' upper part; the roof.
  const holes = [
    ...plan.stairs.map(coreRect),
    ...(plan.collapses ?? []).map((c) => topPart(c.r, c.dir, COLLAPSE_HOLE)),
  ];
  n.push(
    ...union([[-X, -Z, X, Z]], holes, G, U, FLOOR).map((b, k) => ided(`${id}-floor-${k + 1}`, b)),
  );
  n.push(
    ided(`${id}-roof`, box(-X - 0.3, -Z - 0.3, X + 0.3, Z + 0.3, UT, UT + 0.3, DORM_LOOK.band)),
  );

  // The stairs: each walled (a U in a room's corner, dorm-stair-u; the north hall's straight
  // core, dorm-stair-core), its well cut to fit, so no floor or rail stands round a hole
  // upstairs (the user's call: they read as natural stairwells).
  for (const st of plan.stairs)
    n.push(
      prefab(st.u ? STAIR_U : CORE, st.foot[0], st.foot[1], {
        id: `${id}-stairs-${st.k}`,
        ...(YAW[st.dir] ? { yaw: YAW[st.dir] } : {}),
      }),
    );

  // The collapses: a slab of the upper floor fallen in, from the floor up to the hole's far
  // edge (floor-collapse-narrow carries its own walking, a slab open underneath; the user's
  // call: never a smooth wedge, which reads as a ramp).
  for (const c of plan.collapses ?? []) {
    const [x0, z0, x1, z1] = c.r;
    const [along, across] = alongX(c.dir) ? [x1 - x0, z1 - z0] : [z1 - z0, x1 - x0];
    if (Math.abs(along - 6) > 1e-6 || Math.abs(across - 2.4) > 1e-6)
      throw new Error(`${id}: collapse ${c.k} must be 2.4 × 6 m for floor-collapse-narrow`);
    const [fx, fz] = {
      '+z': [(x0 + x1) / 2, z0],
      '-z': [(x0 + x1) / 2, z1],
      '+x': [x0, (z0 + z1) / 2],
      '-x': [x1, (z0 + z1) / 2],
    }[c.dir];
    n.push(
      prefab('floor-collapse-narrow', fx, fz, {
        id: `${id}-collapse-${c.k}`,
        ...(YAW[c.dir] ? { yaw: YAW[c.dir] } : {}),
      }),
    );
  }

  // The locked flat's key, loose, at one of three places now and then (as the other key rooms').
  for (const [spot, x, y, z] of plan.keySpots ?? []) {
    const key = plan.keys.find(Boolean);
    n.push({
      type: 'lootSpawn',
      id: `${key}-${spot}`,
      pos: [r2(x), r2(y), r2(z)],
      lootTable: key,
      oneOf: key,
      chance: 0.5,
    });
  }

  // The mess hall's columns (eye-height cover in the big room).
  (plan.columns ?? []).forEach(([x, z], k) =>
    n.push(
      ided(`${id}-column-${k + 1}`, box(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, G, C.barracks)),
    ),
  );

  // The south block's outside stair (the user's call: on its west end, a short face, up to
  // an open doorway upstairs; no gallery along the long face). A steel stair, open under,
  // rising toward the building's middle along the end wall onto a landing at the doorway;
  // a railing on its open side, the landing railed, on two posts.
  if (plan.outsideStair) {
    const [l0, l1] = [-X - 2.4, -X - 0.1]; // the lane, off the end wall's face
    const [la, lb] = STAIR.landing; // the landing along z
    const [f0, f1] = [lb, lb + STAIR.run]; // the flight, its top at the landing
    const steel = C.fence;
    n.push({
      type: 'stairs',
      id: `${id}-outside-stairs`,
      color: steel,
      pos: [(l0 + 0.1 + l1) / 2, 0, (f0 + f1) / 2],
      yaw: 180,
      size: [l1 - l0 - 0.1, U, STAIR.run],
      thickness: 0.25,
    });
    n.push(
      ...railing(`${id}-outside-stairs-rail`, [l0 + 0.05, f1], [l0 + 0.05, f0], 0, DORM_STEEL, U),
    );
    n.push(ided(`${id}-landing`, box(l0, la, l1, lb, U - 0.2, U, steel)));
    n.push(ided(`${id}-landing-rail-o`, box(l0, la, l0 + 0.1, lb, U, U + RAIL, DORM_STEEL)));
    n.push(ided(`${id}-landing-rail-n`, box(l0 + 0.1, la, l1, la + 0.1, U, U + RAIL, DORM_STEEL)));
    for (const [k, z] of [
      [1, la + 0.1],
      [2, lb - 0.1],
    ])
      n.push(
        ided(`${id}-landing-post-${k}`, box(l0, z - 0.1, l0 + 0.2, z + 0.1, 0, U - 0.2, steel)),
      );
  }
  return n;
}

/**
 * The skybridge between the west block's upstairs lobby and the north block's stairwell, in
 * the map, enclosed and glazed, on columns (the courtyard is scripts/port-dorms-grounds.mjs).
 * @param {{ C: Record<string, any>, x0: number, x1: number, z: number }} o the bridge's
 *   ends (x) and middle (z)
 */
export function dormsYard({ C, x0, x1, z }) {
  const n = [];
  const glass = C['ship-glass'];
  const [z0, z1] = [z - 1.5, z + 1.5];
  const [b0, b1] = [x0 + 0.1, x1 - 0.1];
  // its floor runs in to the west block's edge, under its end wall: from the wall, it left a
  // slit at the doorway onto the drop (map-voids.mjs)
  n.push(ided('sky-floor', box(x0, z0, b1, z1, U - 0.2, U, FLOOR)));
  n.push(
    ...roomWalls({
      rooms: [{ r: [b0, z0, b1, z1], yb: U, yt: U + 2.6 }],
      openings: [
        { axis: 'z', c: b0, at: z, w: 2.6, y: U, h: 2.4 },
        { axis: 'z', c: b1, at: z, w: 2.6, y: U, h: 2.4 },
        { axis: 'x', c: z0, at: (b0 + b1) / 2, w: b1 - b0 - 3, y: U + 0.9, h: 1.3, glass },
        { axis: 'x', c: z1, at: (b0 + b1) / 2, w: b1 - b0 - 3, y: U + 0.9, h: 1.3, glass },
      ],
      inside: C['ship-inside'],
      outside: DORM_LOOK.wall,
    }).map((w, k) => ({ ...w, id: `sky-wall-${k + 1}` })),
  );
  n.push(ided('sky-roof', box(b0, z0 - 0.2, b1, z1 + 0.2, U + 2.6, U + 2.85, DORM_LOOK.trim)));
  const mid = (b0 + b1) / 2;
  for (const [k, zz] of [
    ['n', z0 + 0.35],
    ['s', z1 - 0.35],
  ])
    n.push(
      ided(
        `sky-column-${k}`,
        box(mid - 0.25, zz - 0.25, mid + 0.25, zz + 0.25, 0, U - 0.2, C.fence),
      ),
    );

  return n;
}
