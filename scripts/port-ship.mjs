// The Port's cargo ship (roadmap PT-3), used by gen-port.mjs: the richest place on the map
// and the boss's ground (the user's call), a geared general-cargo ship working her own cargo.
// Built in its own frame and turned onto the cargo docks' quay by the generator:
//
// - Frame: x across (470..500, the quay on +x, the sea on −x), z along (the stem at 10, the
//   stern at 186), main deck at 6, hold and engine room floors at −1, the sea bed at −6.
//   The generator places her by SHIP_ANCHOR_Z, so her size can change without moving her.
// - The bow tapers from z 34 to the stem under a raised forecastle (8.6): the windlasses,
//   the foremast, two stairs down and a drop to the deck; the bosun's store under it.
// - Three holds, each its own kind of fight:
//   - Hold 1 is closed: containers stacked one to three high on its covers make a maze at
//     8 m, reached by the lashing bridge aft of it, whose upper tier walks onto the one-high
//     tops (a perch with drops). Below the covers, a dark hold of coils and cargo.
//   - Hold 2 is open, cargo in lanes on its floor (one high under the hatch, so nothing
//     there is a perch you can only leave by a long fall), the aft crane's hook hanging a
//     container over it.
//   - Hold 3 is half covered: project cargo (a van, a boat, crates), light forward, dark aft.
//   Each has railed stairs down from the deck, except hold 1, which is in from hold 2
//   through a door at the floor.
// - The wing passage: a corridor under the deck along the sea side, from a companionway
//   behind the forecastle to the engine room, with a door onto a landing in each hold and
//   watertight doors between them. The covered flank to the deck's open run.
// - Two deck cranes on pedestals, each a ladder up to a railed platform (player only, a
//   3.3 m drop through its gap), the forward one working hold 1, the aft one hold 2.
// - The engine room under the aft deck: the main engine in a pit, flats round it at 2.6 on
//   three sides, the engine control room, generators and the workshop under the flats.
//   In from hold 3, the wing passage, the stairwell and a companionway from the aft deck.
// - The citadel (the better locked room): the crew's armored safe room and armory, at the
//   floor in the stern under the steering gear. One way in, by its key.
// - The superstructure aft: four decks and the bridge, a stairwell inside, and outside a
//   walkway round three sides of each deck with stairs zigzagging up its aft face. So two
//   ways up to every deck, and the AI follows both. Mess, office, galley and hospital; crew
//   cabins, a lounge and the bond store; the officers' cabins and the captain's cabin (the
//   lesser locked room); the bridge with railed wings over the water and the quay, and the
//   radio room. Above, the monkey island: a ladder from the bridge deck's walkway, the radar
//   mast, an exposed perch over the port with a drop back to the wing.
// - The aft deck: the funnel, the freefall lifeboat on its ramp, mooring winches.
// - Three gangways from the quay (stairs and a railed bridge onto the deck), where the berth
//   ashore expects them.
//
// Loot is the user's ask here (high tier, two locked rooms): the captain's key is in one of a
// few officers' places, and the captain's safe may hold the citadel's key.
import { along, box, drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

/** The cargo ship's name and port of registry, painted on its bows and stern. */
export const CARGO_SHIP = { name: 'CORAL MERIDIAN', port: 'VALLETTA' };

export const SHIP = { x0: 470, x1: 500, z0: 18, len: 168, deck: 6, z1: 186 };
/** The quay's edge in the ship's frame (x): the gangways' stairs stand past it. */
export const SHIP_QUAY_X = 503;
/** The point of the ship (z, on the quay's edge) laid on the quay's anchor point. */
export const SHIP_ANCHOR_Z = 90;
/** A spot on the deck by the lashing bridge (for the map's label). */
export const SHIP_DECK_SPOT = [486, 76];
/** The keys to the two locked rooms (content/items). */
export const CAPTAIN_KEY = 'captains-cabin-key';
export const CITADEL_KEY = 'citadel-key';

const ided = (id, node) => ({ id, ...node });

// ---------------------------------------------------------------- the frame's numbers
const X0 = 470;
const X1 = 500;
const IX0 = 470.6; // the hull's plating inside
const IX1 = 499.4;
const ZS = 18; // the stem, 3 m inside the map's play edge (its wall's top is a step off a bulwark)
const ZF = 36; // full width from here aft
const FCB = 33; // the forecastle's break
const Z1 = 186;
const ZA = 185.4; // inside the stern plate
const DECK = 6;
const BUL = 7.1; // the bulwark's top
const FC = 8.6; // the forecastle deck
const FLOOR = -1;
const FLAT = 2.6; // the wing passage and the engine room's flats
const COAM = 7.75; // the hatch coamings' top: over a standing eye on deck
const COVER = 8.0; // the hatch covers' top
const TIER = 10.8; // the lashing bridge's upper tier (one container over the covers)
/** The hull's half-width at z, forward of ZF. */
const half = (z) => (z >= ZF ? 15 : 1 + (14 * (z - ZS)) / (ZF - ZS));
// The wing passage along the sea side, its inboard wall, its doors' landings in each hold.
const PX = [IX0, 473.6];
const PW = 473.8;
const HOLDS = [
  { id: 'h1', z0: 42, z1: 72, hatch: [477, 44, 496, 70], land: 48 },
  { id: 'h2', z0: 77, z1: 107, hatch: [477, 79, 496, 105], land: 83 },
  { id: 'h3', z0: 112, z1: 138, hatch: [477, 114, 496, 136], land: 117 },
];
const GANGWAYS = [55, 87, 119].map((z, k) => ({ id: `cm-gangway-${k + 1}`, z }));
// The superstructure, its decks, and the stairwell (two lanes, a switchback per deck).
const SS = { x0: 474, z0: 141, x1: 496, z1: 161 };
const LV = [6, 9.2, 12.4, 15.6];
const ROOF = 18.6;
const SLAB = 0.2;
const CORE = { x0: 489, z0: 152.4, x1: 496, z1: 161 };
const LANE1 = [489.2, 492.5];
const LANE2 = [492.7, 495.8];
const CORE_HOLE = [489.2, 154, 495.8, 160.8];
// The outside: walkways round three sides of each upper deck, the aft terrace's stairs.
const WALK = { w0: 471.6, w1: 473.9, e0: 496.1, e1: 498.4, aft0: 161.1, aft1: 164.5 };
const AFT_STAIR = { z0: 161.2, z1: 162.9 };
// The engine room's flats and the citadel under the steering gear.
const ER = { z0: 140, pit: [476.6, 488.6], aftFlat: 172 };
const CITADEL = [478, 178, 492, 185];

/** A rail along a slope (stairs), 1.1 m over the line, short of each end; solid. */
function slopeRail(id, [ax, ay, az], [bx, by, bz], color) {
  const t = 0.4 / Math.hypot(bx - ax, by - ay, bz - az);
  const a = [ax + (bx - ax) * t, ay + (by - ay) * t + 0.75, az + (bz - az) * t];
  const b = [bx - (bx - ax) * t, by - (by - ay) * t + 0.75, bz - (bz - az) * t];
  return { id, ...along(a, b, 0.1, 1.1, color, { collide: true }) };
}
/** Straight stairs over [x0, x1] climbing from z `from` (y) toward z `to` (y + rise). */
function flight(id, [x0, x1], from, to, y, rise, color) {
  const up = to > from;
  return {
    type: 'stairs',
    id,
    color,
    pos: [r2((x0 + x1) / 2), y, r2((from + to) / 2)],
    ...(up ? {} : { yaw: 180 }),
    size: [r2(x1 - x0), rise, r2(Math.abs(to - from))],
  };
}
/** Straight stairs over [z0, z1] climbing from x `from` (y) toward x `to` (y + rise). */
function flightX(id, [z0, z1], from, to, y, rise, color) {
  return {
    type: 'stairs',
    id,
    color,
    pos: [r2((from + to) / 2), y, r2((z0 + z1) / 2)],
    yaw: to > from ? 90 : -90,
    size: [r2(z1 - z0), rise, r2(Math.abs(to - from))],
  };
}
/**
 * A light rail from a to b ([x, z]) on a floor at y: the top rail solid (bodies don't pass),
 * the mid rail and posts drawn.
 */
function rail(id, [ax, az], [bx, bz], y, color) {
  const out = [
    {
      id: `${id}-top`,
      ...along([ax, y + 1.05, az], [bx, y + 1.05, bz], 0.06, 0.06, color, { collide: true }),
    },
    { id: `${id}-mid`, ...along([ax, y + 0.55, az], [bx, y + 0.55, bz], 0.04, 0.04, color) },
  ];
  const k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
  for (let i = 0; i <= k; i++) {
    const [x, z] = [ax + ((bx - ax) * i) / k, az + ((bz - az) * i) / k];
    out.push({
      id: `${id}-post-${i + 1}`,
      ...drawn(x - 0.03, z - 0.03, x + 0.03, z + 0.03, y, y + 1.02, color),
    });
  }
  return out;
}
/** A wall along z at x (yaw 90), its openings [{ at (z), w, y0, y1, door? }], doors placed. */
function wallZ(id, x, z0, z1, y0, y1, color, ops = [], thick = 0.2) {
  const mid = (z0 + z1) / 2;
  const out = [
    {
      type: 'wall',
      id,
      pos: [r2(x), r2(y0), r2(mid)],
      yaw: 90,
      size: [r2(z1 - z0), r2(y1 - y0), thick],
      color,
      openings: ops.map((o) => ({
        along: r2(mid - o.at),
        width: o.w,
        bottom: r2(o.y0 - y0),
        top: r2(o.y1 - y0),
      })),
    },
  ];
  ops.forEach((o, k) => {
    if (o.door)
      out.push({
        type: 'door',
        id: `${id}-door-${k + 1}`,
        pos: [r2(x), r2(o.y0), r2(o.at)],
        yaw: 90,
        size: [r2(o.w - 0.04), r2(o.y1 - o.y0 - 0.02)],
        name: o.door.name,
        color: o.door.color,
      });
  });
  return out;
}
/** A wall along x at z. */
function wallX(id, z, x0, x1, y0, y1, color, ops = [], thick = 0.2) {
  const mid = (x0 + x1) / 2;
  const out = [
    {
      type: 'wall',
      id,
      pos: [r2(mid), r2(y0), r2(z)],
      size: [r2(x1 - x0), r2(y1 - y0), thick],
      color,
      openings: ops.map((o) => ({
        along: r2(o.at - mid),
        width: o.w,
        bottom: r2(o.y0 - y0),
        top: r2(o.y1 - y0),
      })),
    },
  ];
  ops.forEach((o, k) => {
    if (o.door)
      out.push({
        type: 'door',
        id: `${id}-door-${k + 1}`,
        pos: [r2(o.at), r2(o.y0), r2(z)],
        yaw: 0,
        size: [r2(o.w - 0.04), r2(o.y1 - o.y0 - 0.02)],
        name: o.door.name,
        color: o.door.color,
      });
  });
  return out;
}
/** roomWalls' nodes with ids (it leaves them off), so the generator can track them. */
const named = (prefix, nodes) => nodes.map((n, k) => ({ id: `${prefix}-${k + 1}`, ...n }));

/**
 * The generator's shared random stream: the ship before this one drew from it, and every
 * place built after the ship draws what follows. Draw what the old ship drew, so those
 * places come out the same; the ship takes its own picks from its own stream.
 */
function keepSharedStream(rand) {
  for (let h = 0; h < 3; h++) {
    const a = Math.round(rand());
    const b = Math.round(rand());
    const picks = 1 + a + 1 + 1 + 2 + 1 + b;
    for (let i = 0; i < picks; i++) rand();
  }
}
function stream(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** @param {{ C: Record<string, any>, BED: number, rand: () => number }} h */
export function shipNodes({ C, BED, rand }) {
  keepSharedStream(rand);
  const rnd = stream(911);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const n = [];
  const col = {
    hull: C.hull,
    boot: '#2a2b2d',
    deck: C.deck,
    cover: '#56614a',
    house: C.superstructure,
    inside: C['ship-inside'],
    steel: C.fence,
    engine: C['ship-engine'],
    glass: C['ship-glass'],
    rail: C.crane,
    pass: '#61655f',
    tank: '#596064',
    door: '#6a6e72',
    band: '#e07856', // the line's coral, on the funnel only
    black: '#232325',
    rope: '#2f6fa0',
  };
  const put = (name, x, z, id, yaw = 0, y = DECK, extra = {}) =>
    n.push(prefab(name, x, z, { id: `cm-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y));
  const B = (id, x0, z0, x1, z1, y0, y1, color, extra) =>
    n.push(ided(`cm-${id}`, box(x0, z0, x1, z1, y0, y1, color, extra)));
  const Dr = (id, x0, z0, x1, z1, y0, y1, color, extra) =>
    n.push(ided(`cm-${id}`, drawn(x0, z0, x1, z1, y0, y1, color, extra)));
  const push = (list) => n.push(...list);
  /** A loose item's spot. */
  const loose = (id, x, y, z, o) =>
    n.push({ type: 'lootSpawn', id: `cm-${id}`, pos: [r2(x), r2(y), r2(z)], ...o });

  // ---------------------------------------------------------------- the hull
  // Sides (the quay side open above the deck at each gangway), the stern, the bow's plates.
  B('side-w', X0, ZF, IX0, Z1, BED, BUL, col.hull);
  let z = ZF;
  for (const g of GANGWAYS) {
    B(`side-e-${g.id}`, IX1, z, X1, g.z, BED, BUL, col.hull);
    B(`side-e-${g.id}-low`, IX1, g.z, X1, g.z + 2.5, BED, DECK - 0.3, col.hull);
    z = g.z + 2.5;
  }
  B('side-e-aft', IX1, z, X1, Z1, BED, BUL, col.hull);
  B('stern', IX0, ZA, IX1, Z1, BED, BUL, col.hull);
  // The bow: plates from full width to the stem, up to the forecastle's bulwark, then lower
  // where the main deck starts. Each laid 0.3 m in from the hull's line.
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'w' : 'e';
    const pt = (zz) => [485 + s * half(zz), zz];
    // each plate's line moved 0.3 m toward the ship's middle, so its outer face is the hull's
    const inset = (p, q) => {
      const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
      const L = Math.hypot(dx, dz);
      let [nx, nz] = [-dz / L, dx / L];
      if (Math.sign(nx) === s) [nx, nz] = [-nx, -nz];
      return [p, q].map(([x, zz]) => [x + nx * 0.3, zz + nz * 0.3]);
    };
    const plate = (id, za, zb, top) => {
      const [a, b] = inset(pt(za), pt(zb));
      const mid = (BED + top) / 2;
      n.push(
        ided(
          `cm-bow-${side}-${id}`,
          along([a[0], mid, a[1]], [b[0], mid, b[1]], 0.6, top - BED, col.hull, { collide: true }),
        ),
      );
    };
    plate('high', ZS, FCB, FC + 1.1);
    plate('low', FCB, ZF - 0.45, BUL);
    // the waterway along each plate's inner face, over the deck's half-meter steps
    const strip = (id, za, zb, y) => {
      const [a, b] = inset(pt(za), pt(zb)).map(([x, zz]) => [x - s * 0.55, zz]);
      n.push(
        ided(
          `cm-bow-${side}-${id}`,
          along([a[0], y + 0.03, a[1]], [b[0], y + 0.03, b[1]], 0.5, 0.03, col.deck),
        ),
      );
    };
    strip('waterway-fc', ZS + 0.8, FCB, FC);
    strip('waterway', FCB, ZF - 0.45, DECK);
    const xf = 485 + s * 15;
    Dr(
      `bow-${side}-joint`,
      Math.min(xf, xf - s * 0.6),
      ZF - 0.47,
      Math.max(xf, xf - s * 0.6),
      ZF,
      BED,
      BUL,
      col.hull,
    );
  }
  B('stem', 484.3, ZS, 485.7, ZS + 0.6, BED, FC + 1.6, col.hull);
  // the boot top at the waterline and a white line at the deck's edge, both sides
  for (const [s, x, o] of [
    ['w', X0, -1],
    ['e', X1, 1],
  ]) {
    const f = o < 0 ? [x - 0.03, x - 0.01] : [x + 0.01, x + 0.03];
    Dr(`boot-${s}`, f[0], ZF + 0.5, f[1], Z1 - 0.5, -1.8, -0.8, col.boot);
    if (s === 'w') Dr(`sheer-${s}`, f[0], ZF + 0.5, f[1], Z1 - 0.5, 5.55, 5.75, col.house);
  }
  // her name on both bows and on the stern, with her port
  const lettered = (id, text, o) =>
    n.push(...paint(text, { color: '#f0ede4', ...o }).map((b, k) => ided(`cm-${id}-${k + 1}`, b)));
  const nameZ = ZF + 2 + textLength(CARGO_SHIP.name, 0.45) / 2;
  lettered('name-w', CARGO_SHIP.name, { at: [X0, 3.2, nameZ], out: [-1, 0], cell: 0.45 });
  lettered('name-e', CARGO_SHIP.name, { at: [X1, 3.2, nameZ], out: [1, 0], cell: 0.45 });
  lettered('name-stern', CARGO_SHIP.name, { at: [485, 3.0, Z1], out: [0, 1], cell: 0.38 });
  lettered('port-stern', CARGO_SHIP.port, { at: [485, 1.3, Z1], out: [0, 1], cell: 0.24 });
  // the hawse pipes on both bows, the anchors' chains run in through them (drawn)
  for (const s of [-1, 1]) {
    const at = (zz) => [485 + s * (half(zz) + 0.04), 6.2, zz];
    n.push(ided(`cm-hawse-${s < 0 ? 'w' : 'e'}`, along(at(22.1), at(23.5), 0.04, 1.0, col.boot)));
  }

  // ---------------------------------------------------------------- decks and fills
  // The forecastle deck and the taper's main deck in half-meter steps, each as wide as the
  // narrower end allows (inside the plates).
  const steps = [];
  for (let k = 0; k < 39; k++)
    steps.push([
      ZS + 0.6 + (k * (FCB - ZS - 0.6)) / 39,
      ZS + 0.6 + ((k + 1) * (FCB - ZS - 0.6)) / 39,
      FC,
    ]);
  for (let k = 0; k < 6; k++) steps.push([FCB + k * 0.5, FCB + 0.5 + k * 0.5, DECK]);
  steps.forEach(([za, zb, top], k) => {
    const hw = half(za) - 0.75;
    B(`fore-deck-${k + 1}`, 485 - hw, za, 485 + hw, zb, top - 0.3, top, col.deck);
  });
  // The main deck over everything aft of the taper, open over the hatches, the passage's
  // stairs and the stairwell.
  const hatches = HOLDS.map((h) => h.hatch);
  const COMP_F = [IX0, 37.6, PX[1], 43.2]; // the forward companionway's shaft
  const COMP_A = [471, 176.4, 473.4, 182]; // the aft one, down to the engine room's flat
  n.push(
    ...union(
      [[IX0, ZF, IX1, ZA]],
      [...hatches, COMP_F, COMP_A, CORE_HOLE],
      DECK - 0.3,
      DECK,
      col.deck,
    ).map((b, k) => ided(`cm-deck-${k + 1}`, b)),
  );
  // Under the deck: the wing tank (the passage's floor), the solid between holds, the fills.
  B('wing-tank', IX0, ZF, PW, ER.z0, BED, FLAT, col.pass);
  B('fill-fore', PW, ZF, IX1, HOLDS[0].z0, BED, DECK - 0.3, col.hull);
  B('fill-shaft', IX0, ZF, PX[1], 37.6, FLAT, DECK - 0.3, col.hull);
  B('fill-shaft-in', PX[1], ZF, PW, 43.2, FLAT, DECK - 0.3, col.hull);
  // between the holds, the hold-to-hold door (1 to 2) and the engine room's door (3)
  const tunnel = (id, z0, z1, name) => {
    B(`${id}-w`, PW, z0, 482, z1, BED, DECK - 0.3, col.hull);
    B(`${id}-e`, 484, z0, IX1, z1, BED, DECK - 0.3, col.hull);
    B(`${id}-over`, 482, z0, 484, z1, 1.3, DECK - 0.3, col.hull);
    B(`${id}-under`, 482, z0, 484, z1, BED, FLOOR, col.hull);
    n.push({
      type: 'door',
      id: `cm-${id}-door`,
      pos: [483, FLOOR, r2((z0 + z1) / 2)],
      yaw: 0,
      size: [1.96, 2.28],
      thickness: 0.1,
      name,
      color: col.door,
    });
  };
  tunnel('bulkhead-12', HOLDS[0].z1, HOLDS[1].z0, 'Hold 2');
  B('bulkhead-23', PW, HOLDS[1].z1, IX1, HOLDS[2].z0, BED, DECK - 0.3, col.hull);
  tunnel('bulkhead-3e', HOLDS[2].z1, ER.z0, 'Engine room');

  // ---------------------------------------------------------------- the forecastle
  // The bosun's store under it, doors aft onto the deck; the break's bulkhead either side.
  const STORE = [479, 27.5, 491, FCB];
  // solid to the bed, split at the holds' floor height (the overlap check's bare-floor test
  // measures the ship's floors against its lowest walls, the citadel's)
  B('store-under', STORE[0], STORE[1], STORE[2], STORE[3], BED, FLOOR, col.hull);
  B('store-floor', STORE[0], STORE[1], STORE[2], STORE[3], FLOOR, DECK, col.deck);
  // the solid under the forecastle, forward of the store and either side of it
  for (const [k, za, zb, top] of [
    [1, ZS + 0.6, 22, FC - 0.3],
    [2, 22, STORE[1] - 0.1, FC - 0.3],
    [3, STORE[1], FCB, DECK - 0.3],
    [4, FCB, ZF, DECK - 0.3],
  ]) {
    const hw = half(za) - 0.75;
    if (k === 3) {
      B(`fill-fc-${k}-w`, 485 - hw, za, STORE[0] - 0.1, zb, BED, top, col.hull);
      B(`fill-fc-${k}-e`, STORE[2] + 0.1, za, 485 + hw, zb, BED, top, col.hull);
    } else B(`fill-fc-${k}`, 485 - hw, za, 485 + hw, zb, BED, top, col.hull);
  }
  push(
    named(
      'cm-store',
      roomWalls({
        rooms: [{ r: STORE, yb: DECK, yt: FC - 0.3 }],
        openings: [
          {
            axis: 'x',
            c: FCB,
            at: 481.4,
            w: 1.2,
            y: DECK,
            h: 2.1,
            door: { color: col.door, name: "Bosun's store" },
          },
          {
            axis: 'x',
            c: FCB,
            at: 488.6,
            w: 1.2,
            y: DECK,
            h: 2.1,
            door: { color: col.door, name: "Bosun's store" },
          },
        ],
        inside: col.inside,
        outside: col.hull,
      }),
    ),
  );
  B(
    'break-w',
    485 - half(FCB - 0.2) + 0.75,
    FCB - 0.2,
    STORE[0] - 0.1,
    FCB,
    DECK,
    FC - 0.3,
    col.hull,
  );
  B(
    'break-e',
    STORE[2] + 0.1,
    FCB - 0.2,
    485 + half(FCB - 0.2) - 0.75,
    FCB,
    DECK,
    FC - 0.3,
    col.hull,
  );
  // its fittings: rope, paint, the bosun's bench and his locker
  put('rope-coil-pallet', 480.2, 29, 'store-rope-1', 90);
  put('rope-coil-pallet', 480.2, 30.4, 'store-rope-2', 90);
  put('drum-rack', 490, 29.3, 'store-drums', -90);
  put('workbench', 485, 28.2, 'store-bench', 0);
  put('locker-bank', 489.9, 31.6, 'store-locker', -90);
  put('tool-chest', 482.6, 28.0, 'store-chest', 0, DECK, {
    loot: {
      container: 'tool-cabinet',
      mix: { tables: { industrial: 1, hydraulics: 0.5 }, empty: 0.2 },
    },
  });
  // on the forecastle: the windlasses and their chains, bitts, the foremast
  put('mooring-winch', 482.2, 26, 'windlass-w', 180, FC);
  put('mooring-winch', 487.8, 26, 'windlass-e', 180, FC);
  for (const [s, x] of [
    ['w', 481.6],
    ['e', 488.4],
  ]) {
    Dr(`chain-${s}`, x - 0.15, 22.8, x + 0.15, 25.2, FC, FC + 0.08, '#2b2b2d');
  }
  put('ship-anchor', 485, 30, 'spare-anchor', 0, FC);
  put('h-bitt', 478.4, 31.2, 'bitt-fc-w', 90, FC);
  put('h-bitt', 491.6, 31.2, 'bitt-fc-e', 90, FC);
  B('foremast', 484.75, 21.2, 485.25, 21.7, FC, FC + 7.5, col.house);
  Dr('foremast-yard', 483.6, 21.35, 486.4, 21.55, FC + 6.2, FC + 6.32, col.house);
  Dr('foremast-light', 484.88, 21.32, 485.12, 21.58, FC + 7.5, FC + 7.8, col.rail);
  // stairs down to the deck either side, a rail along the break between them
  const fcStair = [
    [476.6, 478.4],
    [491.6, 493.4],
  ];
  fcStair.forEach(([a, b], k) => {
    n.push(flight(`cm-fc-stairs-${k + 1}`, [a, b], ZF + 1.4, FCB, DECK, FC - DECK, col.steel));
    n.push(
      slopeRail(
        `cm-fc-stairs-${k + 1}-rail-w`,
        [a - 0.06, DECK, ZF + 1.4],
        [a - 0.06, FC, FCB],
        col.rail,
      ),
    );
    n.push(
      slopeRail(
        `cm-fc-stairs-${k + 1}-rail-e`,
        [b + 0.06, DECK, ZF + 1.4],
        [b + 0.06, FC, FCB],
        col.rail,
      ),
    );
  });
  // the break's rail: over the store's doors, a gap (a 2.6 m drop) in the middle
  push(
    rail('cm-fc-rail-w', [485 - half(FCB) + 0.9, FCB - 0.05], [476.5, FCB - 0.05], FC, col.rail),
  );
  push(rail('cm-fc-rail-mw', [478.5, FCB - 0.05], [483.4, FCB - 0.05], FC, col.rail));
  push(rail('cm-fc-rail-me', [487.2, FCB - 0.05], [491.5, FCB - 0.05], FC, col.rail));
  push(
    rail('cm-fc-rail-e', [493.5, FCB - 0.05], [485 + half(FCB) - 0.9, FCB - 0.05], FC, col.rail),
  );

  // ---------------------------------------------------------------- the foredeck
  // The wing passage's companionway: a booth on deck over a stair down to the passage.
  // its roof over 1.7 m above the bulwark's top, so it isn't a climb
  const BOOTH = BUL + 1.8;
  const booth = (id, [bx0, bz0, bx1, bz1], doorZ) => {
    push(wallX(`cm-${id}-n`, bz0 + 0.1, bx0, bx1 - 0.2, DECK, BOOTH, col.house));
    push(wallX(`cm-${id}-s`, bz1 - 0.1, bx0, bx1 - 0.2, DECK, BOOTH, col.house));
    push(
      wallZ(`cm-${id}-in`, bx1 - 0.1, bz0, bz1, DECK, BOOTH, col.house, [
        {
          at: doorZ,
          w: 1.2,
          y0: DECK,
          y1: DECK + 2.1,
          door: { name: 'Companionway', color: col.door },
        },
      ]),
    );
    B(`${id}-top-w`, X0, bz0, IX0, bz1, BUL, BOOTH, col.house);
    B(`${id}-roof`, X0, bz0 - 0.05, bx1 + 0.05, bz1 + 0.05, BOOTH, BOOTH + 0.15, col.house);
  };
  booth('comp-f', [IX0, ZF, 474.4, 43.4], 36.95);
  n.push(
    flight(
      'cm-comp-f-stairs',
      [IX0 + 0.05, PX[1] - 0.05],
      43.2,
      37.6,
      FLAT,
      DECK - FLAT,
      col.steel,
    ),
  );
  push(rail('cm-comp-f-rail', [PX[1] + 0.05, 37.6], [PX[1] + 0.05, 43.2], DECK, col.rail));
  // the forward crane, working hold 1; its ladder up the platform's back
  put('ship-deck-crane', 488, 39, 'crane-f', 0);
  n.push({
    type: 'ladder',
    id: 'cm-crane-f-ladder',
    pos: [485.31, DECK, 38.28],
    yaw: -90,
    height: 3.3,
    color: col.steel,
  });
  put('hold-vent', 479.6, 36.4, 'vent-f-1', 0);
  put('ship-ventilator', 495.4, 36.2, 'vent-f-2');
  put('ship-ventilator', 496.6, 40.4, 'vent-f-3');

  // ---------------------------------------------------------------- the holds
  for (const h of HOLDS) {
    const [hx0, hz0, hx1, hz1] = h.hatch;
    B(`${h.id}-floor`, PW, h.z0, IX1, h.z1, BED, FLOOR, col.deck);
    const stairGap = h.id === 'h2' ? 's' : h.id === 'h3' ? 'n' : null;
    const coaming = (k, a, b, c, d) => B(`${h.id}-coaming-${k}`, a, b, c, d, DECK, COAM, col.hull);
    coaming('w', hx0 - 0.4, hz0 - 0.4, hx0, hz1 + 0.4);
    coaming('e', hx1, hz0 - 0.4, hx1 + 0.4, hz1 + 0.4);
    if (stairGap === 'n') coaming('n', hx0 + 2.8, hz0 - 0.4, hx1, hz0);
    else coaming('n', hx0, hz0 - 0.4, hx1, hz0);
    if (stairGap === 's') coaming('s', hx0 + 2.8, hz1, hx1, hz1 + 0.4);
    else coaming('s', hx0, hz1, hx1, hz1 + 0.4);
    // the wing passage's door onto a landing, stairs down to the floor
    const L = h.land;
    B(`${h.id}-landing`, PW, L - 2, 476.8, L + 2, FLOOR, FLAT, col.steel);
    n.push(
      flight(
        `cm-${h.id}-landing-stairs`,
        [PW + 0.1, 476.6],
        L + 8,
        L + 2,
        FLOOR,
        FLAT - FLOOR,
        col.steel,
      ),
    );
    n.push(
      slopeRail(
        `cm-${h.id}-landing-stairs-rail`,
        [476.66, FLOOR, L + 8],
        [476.66, FLAT, L + 2],
        col.rail,
      ),
    );
    push(
      rail(`cm-${h.id}-landing-rail-n`, [PW + 0.1, L - 1.95], [476.75, L - 1.95], FLAT, col.rail),
    );
    push(rail(`cm-${h.id}-landing-rail-e`, [476.75, L - 1.95], [476.75, L + 1.9], FLAT, col.rail));
  }
  // The deck stairs into holds 2 and 3, up through the gaps in their coamings.
  {
    const [hx0, , , hz1] = HOLDS[1].hatch;
    n.push(
      flight(
        'cm-h2-stairs',
        [hx0 + 0.15, hx0 + 2.65],
        hz1 - 10.6,
        hz1,
        FLOOR,
        DECK - FLOOR,
        col.steel,
      ),
    );
    n.push(
      slopeRail(
        'cm-h2-stairs-rail',
        [hx0 + 2.71, FLOOR, hz1 - 10.6],
        [hx0 + 2.71, DECK, hz1],
        col.rail,
      ),
    );
  }
  for (const [k, h, a] of [
    ['h2', HOLDS[1], -10.6, 0],
    ['h3', HOLDS[2], 10.4, 0],
  ]) {
    // the open side of each deck stair, over the hold's floor
    const zEnd = k === 'h2' ? h.hatch[3] : h.hatch[1];
    const zFoot = zEnd + (k === 'h2' ? a : a);
    n.push(
      slopeRail(
        `cm-${k}-stairs-rail-w`,
        [h.hatch[0] + 0.09, FLOOR, zFoot],
        [h.hatch[0] + 0.09, DECK, zEnd],
        col.rail,
      ),
    );
  }
  {
    const [hx0, hz0] = HOLDS[2].hatch;
    n.push(
      flight(
        'cm-h3-stairs',
        [hx0 + 0.15, hx0 + 2.65],
        hz0 + 10.4,
        hz0,
        FLOOR,
        DECK - FLOOR,
        col.steel,
      ),
    );
    n.push(
      slopeRail(
        'cm-h3-stairs-rail',
        [hx0 + 2.71, FLOOR, hz0 + 10.4],
        [hx0 + 2.71, DECK, hz0],
        col.rail,
      ),
    );
  }

  // Hold 1: closed, its covers in six panels, containers stacked on them. Five stacks across
  // (lanes at 482.6..484.6 and 487.6..489.4), two rows (aft against the lashing bridge, and
  // forward of a cross lane), deck cargo forward. Heights 1..3; 0 is no stack.
  {
    const [hx0, hz0, hx1, hz1] = HOLDS[0].hatch;
    const cz0 = hz0 - 0.4;
    const cz1 = hz1 + 0.4;
    const pz = (cz1 - cz0) / 6;
    // one slab (a seam a player could see through would read as a drop), its panels' seams drawn
    B('h1-cover', hx0 - 0.4, cz0, hx1 + 0.4, cz1, COAM, COVER, col.cover);
    for (let k = 1; k < 6; k++)
      Dr(
        `h1-cover-seam-${k}`,
        hx0 - 0.4,
        cz0 + k * pz - 0.03,
        hx1 + 0.4,
        cz0 + k * pz + 0.03,
        COVER,
        COVER + 0.01,
        col.steel,
      );
    const cols = [478.1, 481.1, 486.1, 490.9, 493.9];
    const rows = [
      { z: cz1 - 4, high: [2, 1, 1, 3, 2] }, // aft: flush with the lashing bridge; the outer two high
      { z: cz1 - 14, high: [2, 1, 0, 1, 2] },
    ];
    rows.forEach((row, ri) =>
      row.high.forEach((high, ci) => {
        for (let l = 0; l < high; l++)
          n.push(
            prefab(
              'shipping-container-stacked',
              cols[ci],
              row.z,
              {
                id: `cm-h1-can-${ri + 1}-${ci + 1}-${l + 1}`,
                colors: { paint: pick(C.container), 'paint-dark': '#2b2b2d' },
              },
              COVER + l * 2.8,
            ),
          );
      }),
    );
    // forward: deck cargo on the covers
    put('project-crate', 480.3, 47.6, 'h1-deck-crate', 90, COVER);
    put('cable-drum', 487.6, 46.6, 'h1-deck-drum-1', 0, COVER);
    put('cable-drum', 490.6, 49.2, 'h1-deck-drum-2', 90, COVER);
    put('steel-coil-row', 493.6, 46.4, 'h1-deck-coils', 0, COVER);
    // the stair up from the cover to the lashing bridge's upper tier, in the first lane
    n.push(
      flight('cm-h1-tier-stairs', [482.7, 484.5], cz1 - 4.4, cz1, COVER, TIER - COVER, col.steel),
    );
  }
  // The lashing bridge between holds 1 and 2: a solid base up to the covers' height, posts,
  // the upper tier at one container high. Stairs up its aft face from the deck.
  {
    const [hx0, , hx1, hz1] = HOLDS[0].hatch;
    const [bz0, bz1] = [hz1 + 0.4, hz1 + 3.6];
    const [bx0, bx1] = [hx0 - 0.4, hx1 + 0.4];
    B('lash-base', bx0, bz0, bx1, bz1, DECK, COVER, col.house);
    for (let k = 0; k < 4; k++) {
      const x = bx0 + 0.3 + (k * (bx1 - bx0 - 0.6)) / 3;
      B(
        `lash-post-${k + 1}`,
        x - 0.15,
        bz1 - 0.35,
        x + 0.15,
        bz1 - 0.05,
        COVER,
        TIER - 0.2,
        col.house,
      );
    }
    B('lash-tier', bx0, bz0, bx1, bz1, TIER - 0.2, TIER, col.steel);
    // the base's panel seams and its lashing gear racks (drawn)
    for (let k = 1; k < 6; k++) {
      const x = bx0 + (k * (bx1 - bx0)) / 6;
      Dr(`lash-seam-${k}`, x - 0.03, bz1, x + 0.03, bz1 + 0.02, DECK + 0.1, COVER - 0.1, col.steel);
    }
    push(
      rail('cm-lash-rail-aft', [bx0 + 0.05, bz1 - 0.05], [bx1 - 0.05, bz1 - 0.05], TIER, col.rail),
    );
    push(
      rail('cm-lash-rail-w', [bx0 + 0.05, bz0 + 0.05], [bx0 + 0.05, bz1 - 0.05], TIER, col.rail),
    );
    push(
      rail('cm-lash-rail-e', [bx1 - 0.05, bz0 + 0.05], [bx1 - 0.05, bz1 - 0.05], TIER, col.rail),
    );
    for (const [k, [a, b]] of [
      [1, [477.0, 478.8]],
      [2, [494.2, 496.0]],
    ]) {
      n.push(flight(`cm-lash-stairs-${k}`, [a, b], bz1 + 4, bz1, DECK, COVER - DECK, col.steel));
      n.push(
        slopeRail(
          `cm-lash-stairs-${k}-rail`,
          [k === 1 ? b + 0.06 : a - 0.06, DECK, bz1 + 4],
          [k === 1 ? b + 0.06 : a - 0.06, COVER, bz1],
          col.rail,
        ),
      );
    }
  }
  // Hold 1 below its covers: coils, containers, crates in lanes; dark.
  {
    const z0 = HOLDS[0].z0;
    put('shipping-container-closed-doors', 479.6, z0 + 18, 'h1-can-low-1', 180, FLOOR);
    put('shipping-container-sealed', 497.6, z0 + 7, 'h1-can-low-2', 0, FLOOR);
    put('shipping-container-sealed', 497.6, z0 + 7, 'h1-can-low-3', 0, FLOOR + 2.8);
    put('shipping-container-open-no-doors', 489.4, z0 + 13, 'h1-can-low-4', 0, FLOOR);
    put('steel-coil-row', 484.4, z0 + 4.5, 'h1-coils-1', 0, FLOOR);
    put('steel-coil-row', 484.4, z0 + 7, 'h1-coils-2', 0, FLOOR);
    put('steel-coil-row', 493.4, z0 + 24, 'h1-coils-3', 90, FLOOR);
    put('project-crate', 485.6, z0 + 23.5, 'h1-crate', 0, FLOOR);
    put('freight-crate', 481.2, z0 + 3.6, 'h1-freight-1', 0, FLOOR, {
      loot: { container: 'freight-crate', mix: CARGO_MIX },
    });
    put('freight-crate', 494.2, z0 + 15.5, 'h1-freight-2', 90, FLOOR, {
      loot: { container: 'freight-crate', mix: CARGO_MIX },
    });
  }
  // Hold 2: open, cargo in lanes; the aft crane's hook holds a container over it.
  {
    const z0 = HOLDS[1].z0;
    put('shipping-container-sealed', 497.9, z0 + 6, 'h2-can-1', 0, FLOOR);
    put('shipping-container-closed-doors', 497.9, z0 + 6, 'h2-can-2', 0, FLOOR + 2.8);
    put('shipping-container-closed-doors', 497.9, z0 + 16, 'h2-can-3', 180, FLOOR);
    put('shipping-container-sealed', 497.9, z0 + 25.5, 'h2-can-4', 0, FLOOR);
    put('shipping-container-sealed', 497.9, z0 + 25.5, 'h2-can-5', 0, FLOOR + 2.8);
    put('shipping-container-sealed', 481.6, z0 + 18, 'h2-can-6', 0, FLOOR);
    put('shipping-container-open-no-doors', 487.8, z0 + 8, 'h2-can-7', 0, FLOOR);
    put('shipping-container-closed-doors', 487.8, z0 + 21, 'h2-can-8', 0, FLOOR);
    put('shipping-container-sealed', 492.8, z0 + 14, 'h2-can-9', 0, FLOOR);
    put('crate-pallet', 480.2, z0 + 3.4, 'h2-crates-1', 0, FLOOR);
    put('steel-coil', 483.6, z0 + 6.6, 'h2-coil-1', 90, FLOOR);
    put('freight-crate', 484.2, z0 + 27, 'h2-freight-1', 0, FLOOR, {
      loot: { container: 'freight-crate', mix: CARGO_MIX },
    });
    put('freight-crate', 493.2, z0 + 3.2, 'h2-freight-2', 90, FLOOR, {
      loot: { container: 'freight-crate', mix: CARGO_MIX },
    });
  }
  // Hold 3: the aft half covered; project cargo.
  {
    const [hx0, , hx1, hz1] = HOLDS[2].hatch;
    const cz0 = 124.6;
    const pz = (hz1 + 0.4 - cz0) / 3;
    B('h3-cover', hx0 - 0.4, cz0, hx1 + 0.4, hz1 + 0.4, COAM, COVER, col.cover);
    for (let k = 1; k < 3; k++)
      Dr(
        `h3-cover-seam-${k}`,
        hx0 - 0.4,
        cz0 + k * pz - 0.03,
        hx1 + 0.4,
        cz0 + k * pz + 0.03,
        COVER,
        COVER + 0.01,
        col.steel,
      );
    const z0 = HOLDS[2].z0;
    put('box-van', 488, z0 + 17.5, 'h3-van', 180, FLOOR);
    put('boat-on-trailer', 493.4, z0 + 8, 'h3-boat', 0, FLOOR);
    put('project-crate', 481.8, z0 + 20.5, 'h3-crate-1', 0, FLOOR);
    put('project-crate', 496.6, z0 + 21.5, 'h3-crate-2', 90, FLOOR);
    put('contraband-pallet', 484.4, z0 + 23.6, 'h3-contraband-1', 0, FLOOR);
    put('contraband-pallet', 485.8, z0 + 23.6, 'h3-contraband-2', 0, FLOOR);
    put('steel-coil-row', 486.4, z0 + 5.2, 'h3-coils', 0, FLOOR);
    put('freight-crate', 491.8, z0 + 23.8, 'h3-freight-1', 0, FLOOR, {
      loot: { container: 'freight-crate', mix: CARGO_MIX },
    });
    loose('h3-contraband-loot-1', 484.4, FLOOR + 1.5, z0 + 23.6, {
      lootTable: 'weapons',
      chance: 0.35,
    });
    loose('h3-contraband-loot-2', 485.8, FLOOR + 1.5, z0 + 23.6, {
      lootTable: 'military-tech',
      chance: 0.3,
    });
  }
  // Between holds 2 and 3: the aft crane, its jib over hold 2, a container on the hook.
  {
    put('ship-deck-crane', 485, 109.5, 'crane-a', 180);
    n.push({
      type: 'ladder',
      id: 'cm-crane-a-ladder',
      pos: [487.69, DECK, 110.22],
      yaw: 90,
      height: 3.3,
      color: col.steel,
    });
    // the hook (from the prefab's numbers) at (485.25, 14.0, 90.67)
    const [hx, hy, hz] = [485.25, DECK + 8.0, 109.5 - 18.83];
    n.push(
      prefab(
        'shipping-container-stacked',
        hx,
        hz,
        {
          id: 'cm-crane-a-load',
          yaw: 90,
          colors: { paint: C.container[1], 'paint-dark': '#2b2b2d' },
        },
        hy - 3.6,
      ),
    );
    Dr('crane-a-spreader', hx - 4.1, hz - 1.6, hx + 4.1, hz + 1.6, hy - 0.8, hy - 0.6, col.rail);
    for (const [k, [dx, dz]] of [
      [1, [-3.8, -1.3]],
      [2, [3.8, -1.3]],
      [3, [-3.8, 1.3]],
      [4, [3.8, 1.3]],
    ])
      n.push(
        ided(
          `cm-crane-a-sling-${k}`,
          along([hx, hy - 0.35, hz], [hx + dx, hy - 0.6, hz + dz], 0.03, 0.03, '#2b2b2d'),
        ),
      );
    put('hold-vent', 479.4, 110.2, 'vent-23-1', 90);
    put('ship-ventilator', 494.6, 108.2, 'vent-23-2');
  }

  // ---------------------------------------------------------------- the side decks
  // Both run the ship's length, so their lines are broken by what stands on a side deck,
  // staggered from the bulwark and from the coamings so every line along them meets one:
  // deck stores on the wide sea side, the holds' vent houses on the narrow quay side (clear
  // of the gangways' landings).
  const store = (id, name, x0, x1, zc, color) => {
    // against the bulwark, tall enough that its roof isn't a climb from the bulwark's top
    const h = x0 < 471 ? BUL - DECK + 1.85 : 2.2;
    B(`store-${id}`, x0, zc - 0.8, x1, zc + 0.8, DECK, DECK + h, color);
    Dr(
      `store-${id}-roof`,
      x0 - 0.08,
      zc - 0.88,
      x1 + 0.08,
      zc + 0.88,
      DECK + 2.2,
      DECK + 2.3,
      col.steel,
    );
    const xc = (x0 + x1) / 2;
    Dr(
      `store-${id}-door`,
      xc - 0.45,
      zc + 0.8,
      xc + 0.45,
      zc + 0.83,
      DECK + 0.05,
      DECK + 1.95,
      col.door,
    );
    n.push(
      ...paint(name, {
        at: [xc, DECK + h - 0.22, zc - 0.8],
        out: [0, -1],
        cell: 0.05,
        color: '#f0ede4',
      }).map((b, k) => ided(`cm-store-${id}-sign-${k + 1}`, b)),
    );
  };
  store('paint', 'PAINT', 470.65, 474.0, 50, col.house);
  store('lashing-1', 'LASHING', 473.4, 476.5, 63, col.steel);
  store('foam', 'FOAM', 470.65, 474.0, 76, '#8e2e28');
  store('lashing-2', 'LASHING', 473.4, 476.5, 89, col.steel);
  store('chem', 'CHEM', 470.65, 474.0, 102, col.house);
  store('lashing-3', 'LASHING', 473.4, 476.5, 115, col.steel);
  store('co2', 'CO2', 470.65, 474.0, 128, '#8e2e28');
  // fire stations along the superstructure's sides, under the walkways
  B('fire-station-w', 470.65, 144.5, 472.4, 145.5, DECK, DECK + 2.0, '#8e2e28');
  B('fire-station-e', 497.85, 147.5, 499.35, 148.5, DECK, DECK + 2.0, '#8e2e28');
  B('hose-box-w', 472.3, 157.5, 473.85, 158.5, DECK, DECK + 1.8, '#8e2e28');
  // quay side: B against the bulwark, C against the coamings
  const QB = 498.6;
  const QC = 497.2;
  for (const [k, x, zz] of [
    [1, QB, 46],
    [2, QC, 50],
    [3, QB, 64],
    [4, QC, 68],
    [5, QB, 78],
    [6, QC, 82],
    [7, QB, 96],
    [8, QC, 100],
    [9, QB, 110],
    [10, QC, 115],
    [11, QB, 128],
    [12, QC, 135],
  ]) {
    if (k % 3 === 0) {
      // every third a bosun's deck locker instead of a vent house
      B(`quay-locker-${k}`, x - 0.72, zz - 0.7, x + 0.72, zz + 0.7, DECK, DECK + 2.1, col.house);
      Dr(
        `quay-locker-${k}-door`,
        x - 0.4,
        zz + 0.7,
        x + 0.4,
        zz + 0.73,
        DECK + 0.05,
        DECK + 1.9,
        col.door,
      );
    } else put('hold-vent', x, zz, `side-vent-${k}`);
  }
  B('hose-box-e', 496.2, 155, 497.8, 156, DECK, DECK + 1.8, '#8e2e28');

  // ---------------------------------------------------------------- the wing passage
  // Its inboard wall, a door to each hold's landing; watertight doors across it at the
  // bulkheads and once more in each hold's length, so no run is longer than about 18 m.
  push(
    wallZ(
      'cm-passage-wall',
      PW - 0.1,
      43.2,
      ER.z0,
      FLAT,
      DECK - 0.3,
      col.inside,
      HOLDS.map((h) => ({
        at: h.land,
        w: 1.2,
        y0: FLAT,
        y1: FLAT + 2.1,
        door: { name: `Hold ${h.id.slice(1)}`, color: col.door },
      })),
    ),
  );
  for (const [k, zz] of [
    [1, 58],
    [2, 74.5],
    [3, 95],
    [4, 109.5],
    [5, 126],
    [6, 139],
  ])
    push(
      wallX(`cm-passage-bulkhead-${k}`, zz, IX0, PX[1], FLAT, DECK - 0.3, col.inside, [
        {
          at: 472.1,
          w: 1.2,
          y0: FLAT,
          y1: FLAT + 2.1,
          door: { name: 'Watertight door', color: col.door },
        },
      ]),
    );
  // its fittings: fire lockers and pipe runs (drawn), a hose box
  for (const [k, zz, x] of [
    [1, 66, 472.9],
    [2, 86, 471.3],
    [3, 103, 472.9],
    [4, 118.5, 471.3],
    [5, 133, 472.9],
  ])
    B(
      `passage-locker-${k}`,
      x - 0.7,
      zz - 0.3,
      x + 0.7,
      zz + 0.3,
      FLAT,
      FLAT + 2.0,
      k % 2 ? '#8e2e28' : col.steel,
    );
  Dr('passage-pipe-1', IX0 + 0.05, 43.4, IX0 + 0.25, ER.z0, 4.75, 4.95, col.steel);
  Dr('passage-pipe-2', IX0 + 0.05, 43.4, IX0 + 0.25, ER.z0, 5.05, 5.25, '#8e2e28');

  // ---------------------------------------------------------------- the engine room
  const [pit0, pit1] = ER.pit;
  B('er-floor', IX0, ER.z0, IX1, ZA, BED, FLOOR, col.engine);
  // the flats round the pit (port, aft, starboard) at FLAT
  B('er-flat-w', IX0, ER.z0, pit0, ER.aftFlat, FLAT - 0.2, FLAT, col.steel);
  B('er-flat-e', pit1, ER.z0, IX1, ER.aftFlat, FLAT - 0.2, FLAT, col.steel);
  B('er-flat-aft', IX0, ER.aftFlat, IX1, ZA, FLAT - 0.2, FLAT, col.steel);
  // landings and stairs between the floor and the flats
  B('er-landing-w', pit0, 144, 478.6, 146, FLOOR, FLAT, col.steel);
  n.push(flight('cm-er-stairs-w', [pit0 + 0.2, 478.6], 152, 146, FLOOR, FLAT - FLOOR, col.steel));
  B('er-landing-e', 486.6, 166, pit1, 168, FLOOR, FLAT, col.steel);
  n.push(slopeRail('cm-er-stairs-w-rail', [478.66, FLOOR, 152], [478.66, FLAT, 146], col.rail));
  n.push(slopeRail('cm-er-stairs-e-rail', [486.54, FLOOR, 160], [486.54, FLAT, 166], col.rail));
  push(rail('cm-er-landing-w-rail-n', [pit0 + 0.05, 144.05], [478.55, 144.05], FLAT, col.rail));
  push(rail('cm-er-landing-w-rail-e', [478.55, 144.05], [478.55, 145.95], FLAT, col.rail));
  push(rail('cm-er-landing-e-rail-w', [486.65, 166.05], [486.65, 167.95], FLAT, col.rail));
  push(rail('cm-er-landing-e-rail-s', [486.65, 167.95], [pit1 - 0.05, 167.95], FLAT, col.rail));
  n.push(flight('cm-er-stairs-e', [486.6, pit1 - 0.2], 160, 166, FLOOR, FLAT - FLOOR, col.steel));
  // rails along the flats' edges over the pit, open at the landings
  push(rail('cm-er-rail-w1', [pit0 - 0.05, ER.z0 + 0.3], [pit0 - 0.05, 144], FLAT, col.rail));
  push(rail('cm-er-rail-w2', [pit0 - 0.05, 146], [pit0 - 0.05, ER.aftFlat + 0.05], FLAT, col.rail));
  push(
    rail(
      'cm-er-rail-aft',
      [pit0 - 0.05, ER.aftFlat + 0.05],
      [pit1 + 0.05, ER.aftFlat + 0.05],
      FLAT,
      col.rail,
    ),
  );
  push(rail('cm-er-rail-e1', [pit1 + 0.05, ER.z0 + 0.3], [pit1 + 0.05, 166], FLAT, col.rail));
  push(rail('cm-er-rail-e2', [pit1 + 0.05, 168], [pit1 + 0.05, ER.aftFlat + 0.05], FLAT, col.rail));
  // the flats' columns down to the floor
  for (const [k, x, zz] of [
    [1, pit0 - 0.3, 156],
    [2, pit0 - 0.3, 166],
    [3, pit1 + 0.3, 150],
    [4, pit1 + 0.3, 158],
    [5, 482.6, ER.aftFlat + 0.3],
  ])
    B(`er-column-${k}`, x - 0.15, zz - 0.15, x + 0.15, zz + 0.15, FLOOR, FLAT - 0.2, col.steel);
  // The main engine in the pit: its block, the cylinder heads along its top, the turbo aft.
  B('er-engine', 479, 144, 486, 168, FLOOR, 4.4, col.engine);
  for (let c = 0; c < 7; c++)
    Dr(
      `er-engine-head-${c + 1}`,
      480.6,
      145 + c * 3.2,
      484.4,
      147.2 + c * 3.2,
      4.4,
      4.75,
      col.steel,
    );
  Dr('er-engine-manifold', 486.02, 145, 486.32, 167, 3.2, 3.8, col.steel);
  // the crankcase doors along both sides of the block
  for (let c = 0; c < 7; c++)
    for (const [side, x0, x1] of [
      ['w', 478.97, 479],
      ['e', 486, 486.03],
    ])
      Dr(
        `er-crankcase-${side}-${c + 1}`,
        x0,
        145.2 + c * 3.2,
        x1,
        146.8 + c * 3.2,
        0.1,
        1.3,
        col.steel,
      );
  // the engine room's ceiling (the deck's underside is the deck's color), pipe runs under it
  n.push(
    ...union([[IX0, ER.z0, IX1, ZA]], [CORE_HOLE, COMP_A], DECK - 0.33, DECK - 0.31, '#7d8185', {
      collide: false,
    }).map((b, k) => ided(`cm-er-ceiling-${k + 1}`, b)),
  );
  for (const [k, x, color] of [
    [1, 475.2, '#8e2e28'],
    [2, 475.7, col.steel],
    [3, 490.4, '#2f6b5a'],
    [4, 491.0, col.steel],
  ])
    Dr(`er-pipe-${k}`, x - 0.15, ER.z0 + 0.3, x + 0.15, ZA - 0.4, DECK - 0.95, DECK - 0.65, color);
  Dr('er-pipe-cross-1', 475.2, 150.2, 491.0, 150.5, DECK - 1.2, DECK - 1.0, col.steel);
  Dr('er-pipe-cross-2', 475.2, 163.2, 491.0, 163.5, DECK - 1.2, DECK - 1.0, '#8e2e28');
  // the passage's ceiling too
  Dr('passage-ceiling', IX0, 43.2, PX[1], ER.z0, DECK - 0.33, DECK - 0.31, '#7d8185');
  n.push({
    type: 'cylinder',
    id: 'cm-er-turbo',
    pos: [482.5, FLOOR, 169.6],
    radius: 1.1,
    height: 3.6,
    color: col.engine,
    sides: 10,
  });
  // under the port flat: the generators; under the starboard flat: the workshop
  put('bunker-generator', 473.6, 150, 'er-gen-1', 90, FLOOR);
  put('bunker-generator', 473.6, 158, 'er-gen-2', 90, FLOOR);
  B('er-purifier-1', 471.2, 164, 473.4, 166.2, FLOOR, 1.6, col.engine);
  B('er-purifier-2', 471.2, 168, 473.4, 170.2, FLOOR, 1.6, col.engine);
  put('lathe', 494.4, 168.6, 'er-lathe', 0, FLOOR);
  put('workbench', 498.4, 162, 'er-bench', -90, FLOOR);
  put('tool-chest', 498.6, 165.6, 'er-chest', -90, FLOOR, {
    loot: {
      container: 'tool-cabinet',
      mix: { tables: { industrial: 1, hydraulics: 0.6, 'legendary-industrial': 0.08 } },
    },
  });
  put('drum-rack', 490.6, 152, 'er-drums', 90, FLOOR);
  put('steel-barrel', 491, 146.2, 'er-barrel-1', 0, FLOOR);
  put('steel-barrel', 491.7, 146.6, 'er-barrel-2', 0, FLOOR);
  put('toolbox', 489.8, 170.6, 'er-toolbox', 0, FLOOR);
  // Machinery and stores that break the engine room's length: pumps, the compressor and the
  // boiler on the floor, the switchboard and filter unit on the port flat, spares racks on
  // the starboard flat, and two pipe risers in the pit beside the engine, floor to ceiling.
  B('er-pump-1', 474.6, 154.5, 476.4, 156, FLOOR, 0.8, col.engine);
  B('er-pump-2', 474.6, 168.6, 476.4, 170.1, FLOOR, 0.8, col.engine);
  B('er-compressor', 493, 156, 495.5, 157.5, FLOOR, 0.8, '#2f6b5a');
  B('er-boiler', 496, 150, 499.2, 152.5, FLOOR, FLAT - 0.4, col.house);
  B('er-switchboard', 470.65, 158.5, 472.6, 161.5, FLAT, FLAT + 2.1, col.engine);
  for (let k = 0; k < 5; k++)
    Dr(
      `er-switchboard-panel-${k + 1}`,
      472.6,
      158.7 + k * 0.56,
      472.62,
      159.15 + k * 0.56,
      FLAT + 0.6,
      FLAT + 1.9,
      col.steel,
    );
  B('er-filter', 474.0, 166, 476.2, 167.4, FLAT, FLAT + 1.9, '#2f6b5a');
  put('locker-bank', 473.4, 150, 'er-lockers', 0, FLAT);
  B('er-purifier-skid', 489.2, 160.5, 492.4, 162, FLOOR, 0.9, col.engine);
  put('store-shelf', 494.5, 170.5, 'er-spares-1', 0, FLAT);
  put('store-shelf', 491.2, 163.4, 'er-spares-2', 0, FLAT);
  B('er-riser-1', 486.2, 153.7, 487.3, 154.3, FLOOR, DECK - 0.33, col.steel);
  B('er-riser-2', 476.9, 161.7, 477.9, 162.3, FLOOR, DECK - 0.33, '#8e2e28');
  // The engine control room on the starboard flat, glazed toward the engine.
  push(
    named(
      'cm-ecr',
      roomWalls({
        rooms: [{ r: [491, 141, 499.2, 149], yb: FLAT, yt: DECK - 0.3 }],
        openings: [
          {
            axis: 'x',
            c: 149,
            at: 493,
            w: 1.2,
            y: FLAT,
            h: 2.1,
            door: { color: col.door, name: 'Engine control' },
          },
          { axis: 'z', c: 491, at: 145, w: 4.5, y: FLAT + 1.0, h: 1.2, glass: col.glass },
        ],
        inside: col.inside,
        outside: col.steel,
      }),
    ),
  );
  put('console-bank', 495, 142, 'ecr-console', 180, FLAT);
  put('office-chair', 495.2, 143.4, 'ecr-chair', 0, FLAT);
  put('electrical-cabinet', 498.6, 146, 'ecr-cabinet', -90, FLAT, {
    loot: {
      container: 'electrical-cabinet',
      mix: { tables: { 'switch-room': 1, electrical: 0.4 } },
    },
  });
  // The steering gear on the aft flat: the rudder stock, its rams and the power packs.
  n.push({
    type: 'cylinder',
    id: 'cm-steering-stock',
    pos: [485, FLAT, 182.2],
    radius: 0.7,
    height: DECK - 0.3 - FLAT,
    color: col.engine,
    sides: 10,
  });
  B('steering-ram-w', 481.4, 181.8, 484.2, 182.6, FLAT, FLAT + 1.0, col.steel);
  B('steering-ram-e', 485.8, 181.8, 488.6, 182.6, FLAT, FLAT + 1.0, col.steel);
  B('steering-pack-1', 477.5, 180.5, 479.5, 183.5, FLAT, FLAT + 1.6, col.engine);
  B('steering-pack-2', 490.5, 180.5, 492.5, 183.5, FLAT, FLAT + 1.6, col.engine);
  // The aft companionway from the deck to the aft flat.
  booth('comp-a', [IX0, 175, 474.2, 182.4], 175.85);
  n.push(
    flight(
      'cm-comp-a-stairs',
      [COMP_A[0], COMP_A[2]],
      COMP_A[3],
      COMP_A[1],
      FLAT,
      DECK - FLAT,
      col.steel,
    ),
  );
  push(
    rail(
      'cm-comp-a-rail',
      [COMP_A[2] + 0.05, COMP_A[1]],
      [COMP_A[2] + 0.05, COMP_A[3]],
      DECK,
      col.rail,
    ),
  );

  // ---------------------------------------------------------------- the citadel
  // The crew's safe room and armory in the stern, under the steering gear, armored walls,
  // the citadel key's door from the engine room's floor. Tanks fill either side of it.
  B('tank-w', IX0, CITADEL[1], CITADEL[0] - 0.2, ZA, FLOOR, FLAT - 0.2, col.tank);
  B('tank-e', CITADEL[2] + 0.2, CITADEL[1], IX1, ZA, FLOOR, FLAT - 0.2, col.tank);
  push(
    named(
      'cm-citadel',
      roomWalls({
        rooms: [{ r: CITADEL, yb: FLOOR, yt: FLAT - 0.2 }],
        openings: [
          {
            axis: 'x',
            c: CITADEL[1],
            at: 485,
            w: 1.2,
            y: FLOOR,
            h: 2.1,
            door: { color: '#3d4245', name: 'Citadel', key: CITADEL_KEY },
          },
        ],
        inside: '#6f7468',
        outside: col.steel,
        thick: 0.4,
      }),
    ),
  );
  B('citadel-sign', 485.7, 177.76, 486.6, 177.78, FLOOR + 1.6, FLOOR + 2.0, col.rail, {
    collide: false,
  });
  {
    const [cx0, cz0, cx1, cz1] = CITADEL;
    const f = FLOOR;
    put('gun-wall-rack', 482, cz1 - 0.45, 'citadel-rack-1', 180, f);
    put('gun-wall-rack', 488, cz1 - 0.45, 'citadel-rack-2', 180, f);
    put('weapon-crate', cx0 + 2.0, cz0 + 1.4, 'citadel-weapons-1', 0, f);
    put('weapon-crate', cx0 + 2.0, cz0 + 2.9, 'citadel-weapons-2', 0, f);
    put('ammo-crate', cx1 - 1.0, cz0 + 1.0, 'citadel-ammo-1', 90, f);
    put('ammo-crate', cx1 - 1.0, cz0 + 2.4, 'citadel-ammo-2', 90, f);
    put('medical-crate', cx1 - 1.1, cz0 + 4.6, 'citadel-medical', 90, f);
    put('metal-desk', cx0 + 1.4, cz1 - 2.2, 'citadel-desk', 90, f);
    put('office-computer', cx0 + 1.4, cz1 - 2.2, 'citadel-comms', 90, f + 0.76, {
      loot: {
        container: 'military-computer',
        mix: { tables: { 'military-tech': 1, 'legendary-electronics': 0.25 }, each: true },
      },
    });
    put('office-safe', cx1 - 0.7, cz1 - 1.0, 'citadel-safe', -90, f, {
      loot: {
        container: 'office-safe',
        searched: 'office-safe-open',
        mix: {
          tables: { 'cash-room-safe': 1, 'high-value': 0.35, 'safe-jewelry': 0.35 },
          each: true,
        },
      },
    });
    put('bunk-bed', cx1 - 3.2, cz1 - 1.2, 'citadel-bunk', 90, f);
    loose('citadel-intel', cx0 + 1.4, f + 0.8, cz1 - 2.5, {
      lootTable: 'mythic-intel',
      chance: 0.15,
    });
    loose('citadel-tech', 485, f, cz0 + 3.5, { lootTable: 'mythic-electronics', chance: 0.12 });
  }

  // ---------------------------------------------------------------- the superstructure
  const FH = [483, SS.z0, 486, 149.6];
  const XH = [SS.x0, 149.6, SS.x1, CORE.z0];
  const CR = [CORE.x0, CORE.z0, CORE.x1, CORE.z1];
  const door = (name, extra = {}) => ({ color: col.door, name, ...extra });
  const glassX = (c, at, w, y, h = 1.1) => ({
    axis: 'x',
    c,
    at,
    w,
    y: y + 1.0,
    h,
    glass: col.glass,
  });
  const glassZ = (c, at, w, y, h = 1.1) => ({
    axis: 'z',
    c,
    at,
    w,
    y: y + 1.0,
    h,
    glass: col.glass,
  });
  const common = (y) => [
    { axis: 'x', c: 149.6, at: 484.5, w: 2.8, y, h: 3.0 - 0.01 }, // the front hall into the cross hall
    { axis: 'z', c: SS.x0, at: 151, w: 1.2, y, h: 2.1, door: door('Side door') },
    { axis: 'z', c: SS.x1, at: 151, w: 1.2, y, h: 2.1, door: door('Side door') },
    { axis: 'x', c: CORE.z0, at: 492.5, w: 6.4, y, h: 3.0 - 0.01 }, // the stairwell
  ];
  const deckTop = (y) => y + 3.0;
  const levels = [
    {
      y: LV[0],
      rooms: [
        [474, 141, 483, 149.6],
        [486, 141, 496, 149.6],
        [474, 152.4, 482, 161],
        [482, 152.4, 489, 161],
      ],
      openings: (y) => [
        { axis: 'x', c: SS.z0, at: 484.5, w: 1.2, y, h: 2.1, door: door('Superstructure') },
        glassX(SS.z0, 478.5, 4, y),
        glassX(SS.z0, 491, 4, y),
        { axis: 'z', c: 483, at: 146.5, w: 1.2, y, h: 2.1, door: door('Mess') },
        { axis: 'z', c: 486, at: 145, w: 1.2, y, h: 2.1, door: door("Ship's office") },
        { axis: 'x', c: 149.6, at: 478, w: 1.2, y, h: 2.1, door: door('Mess') },
        { axis: 'x', c: CORE.z0, at: 478, w: 1.2, y, h: 2.1, door: door('Galley') },
        { axis: 'x', c: CORE.z0, at: 485.5, w: 1.2, y, h: 2.1, door: door('Hospital') },
        glassZ(SS.x0, 157, 2, y),
        glassX(SS.z1, 485.5, 1.6, y),
      ],
    },
    {
      y: LV[1],
      rooms: [
        [474, 141, 483, 149.6],
        [486, 141, 496, 145.3],
        [486, 145.3, 496, 149.6],
        [474, 152.4, 481.5, 161],
        [481.5, 152.4, 489, 161],
      ],
      openings: (y) => [
        glassX(SS.z0, 484.5, 2, y),
        glassX(SS.z0, 478.5, 4, y),
        glassX(SS.z0, 491, 2, y),
        glassZ(SS.x0, 145, 3, y),
        glassZ(SS.x1, 147.5, 1.6, y),
        glassZ(SS.x0, 157, 1.6, y),
        { axis: 'z', c: 483, at: 146.5, w: 1.2, y, h: 2.1, door: door('Crew lounge') },
        { axis: 'z', c: 486, at: 143.2, w: 1.2, y, h: 2.1, door: door('Cabin') },
        { axis: 'z', c: 486, at: 147.5, w: 1.2, y, h: 2.1, door: door('Cabin') },
        { axis: 'x', c: CORE.z0, at: 478, w: 1.2, y, h: 2.1, door: door('Cabin') },
        { axis: 'x', c: CORE.z0, at: 485.5, w: 1.2, y, h: 2.1, door: door('Bond store') },
      ],
    },
    {
      y: LV[2],
      rooms: [
        [474, 141, 483, 149.6],
        [486, 141, 496, 149.6],
        [474, 152.4, 481.5, 161],
        [481.5, 152.4, 489, 161],
      ],
      openings: (y) => [
        glassX(SS.z0, 484.5, 2, y),
        glassX(SS.z0, 478.5, 4, y),
        glassX(SS.z0, 491, 3, y),
        // the captain's side window is a high slot: off the walkway, too small to climb in
        { axis: 'z', c: SS.x0, at: 145, w: 2, y: y + 1.9, h: 0.55, glass: col.glass },
        glassZ(SS.x1, 145, 2, y),
        glassZ(SS.x0, 157, 1.6, y),
        glassX(SS.z1, 485, 1.6, y),
        {
          axis: 'z',
          c: 483,
          at: 147,
          w: 1.2,
          y,
          h: 2.1,
          door: door("Captain's cabin", { key: CAPTAIN_KEY, color: '#5a4a3a' }),
        },
        { axis: 'z', c: 486, at: 145, w: 1.2, y, h: 2.1, door: door("Chief engineer's cabin") },
        { axis: 'x', c: CORE.z0, at: 478, w: 1.2, y, h: 2.1, door: door("Chief officer's cabin") },
        {
          axis: 'x',
          c: CORE.z0,
          at: 485.5,
          w: 1.2,
          y,
          h: 2.1,
          door: door("Second officer's cabin"),
        },
      ],
    },
  ];
  levels.forEach((lv, li) => {
    const y = lv.y;
    push(
      named(
        `cm-ss-${li + 1}`,
        roomWalls({
          rooms: [FH, XH, CR, ...lv.rooms].map((r) => ({ r, yb: y, yt: deckTop(y) })),
          openings: [...common(y), ...lv.openings(y)],
          inside: col.inside,
          outside: col.house,
        }),
      ),
    );
  });
  // The bridge: the wheelhouse across the front, the radio room aft, the stairwell.
  {
    const y = LV[3];
    push(
      named(
        'cm-ss-4',
        roomWalls({
          rooms: [
            { r: [SS.x0, SS.z0, SS.x1, CORE.z0], yb: y, yt: ROOF },
            { r: [SS.x0, CORE.z0, CORE.x0, SS.z1], yb: y, yt: ROOF },
            { r: CR, yb: y, yt: ROOF },
          ],
          openings: [
            { axis: 'x', c: SS.z0, at: 478, w: 6, y: y + 1.3, h: 1.3, glass: col.glass },
            { axis: 'x', c: SS.z0, at: 484.5, w: 4, y: y + 1.3, h: 1.3, glass: col.glass },
            { axis: 'x', c: SS.z0, at: 491.5, w: 6, y: y + 1.3, h: 1.3, glass: col.glass },
            { axis: 'z', c: SS.x0, at: 143.2, w: 2.6, y: y + 0.9, h: 1.6, glass: col.glass },
            { axis: 'z', c: SS.x0, at: 147.5, w: 1.1, y, h: 2.1, door: door('Bridge wing') },
            { axis: 'z', c: SS.x1, at: 143.2, w: 2.6, y: y + 0.9, h: 1.6, glass: col.glass },
            { axis: 'z', c: SS.x1, at: 147.5, w: 1.1, y, h: 2.1, door: door('Bridge wing') },
            { axis: 'x', c: CORE.z0, at: 481, w: 1.2, y, h: 2.1, door: door('Radio room') },
            { axis: 'x', c: CORE.z0, at: 492.5, w: 6.4, y, h: 2.99 },
            glassZ(SS.x0, 157, 2, y),
            glassX(SS.z1, 480, 3, y),
          ],
          inside: col.inside,
          outside: col.house,
        }),
      ),
    );
  }
  // Floors of the upper decks and the roof, open over the stairwell.
  for (const [k, y] of LV.slice(1).entries())
    n.push(
      ...union([[SS.x0, SS.z0, SS.x1, SS.z1]], [CORE_HOLE], y - SLAB, y, col.deck).map((b, i) =>
        ided(`cm-ss-floor-${k + 2}-${i + 1}`, b),
      ),
    );
  B(
    'ss-roof',
    SS.x0 - 0.15,
    SS.z0 - 0.15,
    SS.x1 + 0.15,
    SS.z1 + 0.15,
    ROOF,
    ROOF + 0.2,
    col.house,
    { landmark: true },
  );
  // The stairwell: a switchback per deck from the engine room's flat to the bridge.
  {
    const steps = [FLAT, ...LV];
    for (let k = 0; k < steps.length - 1; k++) {
      const [a, b] = [steps[k], steps[k + 1]];
      const midY = (a + b) / 2;
      n.push({
        ...flight(`cm-core-${k + 1}-up`, LANE1, CORE_HOLE[1], 156.8, a, midY - a, col.steel),
        thickness: 0.25,
      });
      B(`core-${k + 1}-mid`, LANE1[0], 156.8, LANE2[1], CORE_HOLE[3], midY - 0.2, midY, col.steel);
      n.push({
        ...flight(`cm-core-${k + 1}-back`, LANE2, 156.8, CORE_HOLE[1], midY, b - midY, col.steel),
        thickness: 0.25,
      });
    }
    // the wall between its lanes, from the flat to the roof
    B('core-divider', LANE1[1], 154, LANE2[0], 156.8, FLAT, ROOF, col.inside);
  }
  // The outside: walkways along both sides and across the aft face of each upper deck,
  // the bridge's wings out over the water and the quay, stairs zigzagging up the aft face.
  for (const [k, y] of LV.slice(1).entries()) {
    const lv = k + 2;
    const hole = lv === 2 ? [476, 481.6] : lv === 3 ? [482.5, 488.1] : [489, 494.6];
    n.push(
      ided(`cm-walk-${lv}-w`, box(WALK.w0, SS.z0, WALK.w1, WALK.aft0, y - SLAB, y, col.steel)),
    );
    n.push(
      ided(`cm-walk-${lv}-e`, box(WALK.e0, SS.z0, WALK.e1, WALK.aft0, y - SLAB, y, col.steel)),
    );
    n.push(
      ...union(
        [[WALK.w0, WALK.aft0, WALK.e1, WALK.aft1]],
        [[hole[0], AFT_STAIR.z0, hole[1], AFT_STAIR.z1]],
        y - SLAB,
        y,
        col.steel,
      ).map((b, i) => ided(`cm-walk-${lv}-aft-${i + 1}`, b)),
    );
    // rails: the outer edges; on the first walkway a gap each side (a 3.2 m drop to the deck)
    const open = lv === 2;
    const W = WALK;
    push(
      rail(`cm-walk-${lv}-rail-wf`, [W.w0 + 0.05, SS.z0 + 0.05], [W.w1, SS.z0 + 0.05], y, col.rail),
    );
    push(
      rail(`cm-walk-${lv}-rail-ef`, [W.e0, SS.z0 + 0.05], [W.e1 - 0.05, SS.z0 + 0.05], y, col.rail),
    );
    if (lv === 4) {
      push(
        rail(
          `cm-walk-${lv}-rail-w1`,
          [W.w0 + 0.05, SS.z0 + 0.05],
          [W.w0 + 0.05, 143.6],
          y,
          col.rail,
        ),
      );
      push(
        rail(
          `cm-walk-${lv}-rail-w2`,
          [W.w0 + 0.05, 151.4],
          [W.w0 + 0.05, W.aft1 - 0.05],
          y,
          col.rail,
        ),
      );
      push(
        rail(
          `cm-walk-${lv}-rail-e1`,
          [W.e1 - 0.05, SS.z0 + 0.05],
          [W.e1 - 0.05, 143.6],
          y,
          col.rail,
        ),
      );
      push(
        rail(
          `cm-walk-${lv}-rail-e2`,
          [W.e1 - 0.05, 151.4],
          [W.e1 - 0.05, W.aft1 - 0.05],
          y,
          col.rail,
        ),
      );
    } else if (open) {
      push(
        rail(`cm-walk-${lv}-rail-w1`, [W.w0 + 0.05, SS.z0 + 0.05], [W.w0 + 0.05, 153], y, col.rail),
      );
      push(
        rail(
          `cm-walk-${lv}-rail-w2`,
          [W.w0 + 0.05, 155.5],
          [W.w0 + 0.05, W.aft1 - 0.05],
          y,
          col.rail,
        ),
      );
      push(
        rail(`cm-walk-${lv}-rail-e1`, [W.e1 - 0.05, SS.z0 + 0.05], [W.e1 - 0.05, 143], y, col.rail),
      );
      push(
        rail(
          `cm-walk-${lv}-rail-e2`,
          [W.e1 - 0.05, 145.5],
          [W.e1 - 0.05, W.aft1 - 0.05],
          y,
          col.rail,
        ),
      );
    } else {
      push(
        rail(
          `cm-walk-${lv}-rail-w`,
          [W.w0 + 0.05, SS.z0 + 0.05],
          [W.w0 + 0.05, W.aft1 - 0.05],
          y,
          col.rail,
        ),
      );
      push(
        rail(
          `cm-walk-${lv}-rail-e`,
          [W.e1 - 0.05, SS.z0 + 0.05],
          [W.e1 - 0.05, W.aft1 - 0.05],
          y,
          col.rail,
        ),
      );
    }
    if (open) {
      push(
        rail(
          `cm-walk-${lv}-rail-a1`,
          [W.w0 + 0.05, W.aft1 - 0.05],
          [478, W.aft1 - 0.05],
          y,
          col.rail,
        ),
      );
      push(
        rail(
          `cm-walk-${lv}-rail-a2`,
          [480.5, W.aft1 - 0.05],
          [W.e1 - 0.05, W.aft1 - 0.05],
          y,
          col.rail,
        ),
      );
    } else
      push(
        rail(
          `cm-walk-${lv}-rail-a`,
          [W.w0 + 0.05, W.aft1 - 0.05],
          [W.e1 - 0.05, W.aft1 - 0.05],
          y,
          col.rail,
        ),
      );
    // along the stair hole's aft edge and its low end
    push(
      rail(
        `cm-walk-${lv}-rail-hole`,
        [hole[0], AFT_STAIR.z1 + 0.05],
        [hole[1], AFT_STAIR.z1 + 0.05],
        y,
        col.rail,
      ),
    );
    push(
      rail(
        `cm-walk-${lv}-rail-hole-end`,
        [hole[0] - 0.05, AFT_STAIR.z0],
        [hole[0] - 0.05, AFT_STAIR.z1 + 0.05],
        y,
        col.rail,
      ),
    );
    // the flight up from the deck below, rising toward +x
    const from = LV[k];
    const x0 = hole[0] + 0.05;
    n.push(
      flightX(
        `cm-aft-stairs-${lv}`,
        [AFT_STAIR.z0, AFT_STAIR.z1],
        x0,
        x0 + 5.5,
        from,
        y - from,
        col.steel,
      ),
    );
    n.push(
      slopeRail(
        `cm-aft-stairs-${lv}-rail`,
        [x0, from, AFT_STAIR.z1 + 0.06],
        [x0 + 5.5, y, AFT_STAIR.z1 + 0.06],
        col.rail,
      ),
    );
  }
  // the bridge's wings, railed (a long fall to the deck)
  for (const [side, xa, xb] of [
    ['w', 468.2, WALK.w0],
    ['e', WALK.e1, 501.8],
  ]) {
    const y = LV[3];
    B(`wing-${side}`, xa, 143.6, xb, 151.4, y - SLAB, y, col.deck);
    const outer = side === 'w' ? xa + 0.05 : xb - 0.05;
    const inner = side === 'w' ? xb : xa;
    push(rail(`cm-wing-${side}-rail-n`, [inner, 143.65], [outer, 143.65], y, col.rail));
    push(rail(`cm-wing-${side}-rail-out`, [outer, 143.65], [outer, 151.35], y, col.rail));
    push(rail(`cm-wing-${side}-rail-s`, [outer, 151.35], [inner, 151.35], y, col.rail));
    put(
      'console-bank',
      side === 'w' ? 469.6 : 500.4,
      147.5,
      `wing-${side}-console`,
      side === 'w' ? 90 : -90,
      y,
    );
  }
  // The monkey island on the roof: the radar mast, a railed edge, a ladder from the starboard
  // walkway, and a gap over the starboard wing to drop back to it (3.2 m).
  put('ship-radar-mast', 485, 150, 'radar-mast', 0, ROOF + 0.2);
  n.push({
    type: 'ladder',
    id: 'cm-roof-ladder',
    pos: [SS.x1 + 0.12, LV[3], 156.5],
    yaw: 90,
    height: ROOF + 0.2 - LV[3],
    color: col.steel,
  });
  {
    const y = ROOF + 0.2;
    const [x0, z0, x1, z1] = [SS.x0 - 0.1, SS.z0 - 0.1, SS.x1 + 0.1, SS.z1 + 0.1];
    push(rail('cm-roof-rail-n', [x0, z0], [x1, z0], y, col.rail));
    push(rail('cm-roof-rail-w', [x0, z0], [x0, z1], y, col.rail));
    push(rail('cm-roof-rail-s', [x0, z1], [x1, z1], y, col.rail));
    push(rail('cm-roof-rail-e1', [x1, z0], [x1, 144.6], y, col.rail));
    push(rail('cm-roof-rail-e2', [x1, 150.4], [x1, 155.6], y, col.rail));
    push(rail('cm-roof-rail-e3', [x1, 157.4], [x1, z1], y, col.rail));
  }

  // ---------------------------------------------------------------- the superstructure's rooms
  {
    const [a, b, c, d] = LV;
    // A deck: the mess, the ship's office, the galley, the hospital.
    put('table-and-chairs', 477, 144.4, 'mess-table-1', 90, a);
    put('table-and-chairs', 480.4, 144.4, 'mess-table-2', 90, a);
    put('table-and-chairs', 477, 147.4, 'mess-table-3', 90, a);
    put('table-and-chairs', 480.4, 147.4, 'mess-table-4', 90, a);
    put('desk', 489, 142.2, 'office-desk-1', 180, a, {
      loot: {
        container: 'desk',
        mix: {
          tables: { household: 1, electronics: 0.6, documents: 0.4, intel: 0.25 },
          empty: 0.3,
        },
      },
    });
    put('office-chair', 489, 143.2, 'office-chair-1', 0, a);
    put('desk', 493.6, 142.2, 'office-desk-2', 180, a, {
      loot: { container: 'desk', mix: { tables: { documents: 1, electronics: 0.3 }, empty: 0.3 } },
    });
    put('filing-cabinet', 495.4, 146.2, 'office-files-1', -90, a);
    put('office-safe', 486.7, 148.9, 'office-safe', 90, a, {
      loot: {
        container: 'office-safe',
        searched: 'office-safe-open',
        mix: { tables: { 'cash-room-safe': 1, documents: 0.4 }, each: true },
      },
    });
    loose('key-office', 493.6, a + 0.76, 142.4, {
      lootTable: CAPTAIN_KEY,
      oneOf: 'cm-captain-key',
      chance: 0.55,
    });
    put('kitchen-run', 478, 160.6, 'galley-run', 180, a);
    put('sink-counter', 481.55, 158.4, 'galley-sink', -90, a);
    put('refrigerator', 481.2, 154.2, 'galley-fridge', -90, a);
    put('exam-bed', 485.5, 158.6, 'hospital-bed', 0, a);
    put('medicine-cabinet', 488.88, 156, 'hospital-cabinet', -90, a);
    put('medical-crate', 486.8, 159.9, 'hospital-crate', 0, a);
    put('crash-cart', 487.8, 153.4, 'hospital-cart', -90, a);
    // B deck: the crew's lounge and cabins, the bond store.
    put('couch', 476.4, 146, 'lounge-couch-1', 90, b);
    put('couch', 479.5, 148.9, 'lounge-couch-2', 180, b);
    put('tv-unit', 482.65, 143, 'lounge-tv', -90, b);
    put('table-and-chairs', 479.4, 144.6, 'lounge-table', 0, b);
    const cabin = (id, _room, bunkAt, lockerAt, y, extra = []) => {
      put('bunk-bed', bunkAt[0], bunkAt[1], `${id}-bunk`, bunkAt[2], y);
      put('locker-bank', lockerAt[0], lockerAt[1], `${id}-locker`, lockerAt[2], y);
      const side = bunkAt[2] === 90 || bunkAt[2] === -90;
      const fl = bunkAt[3] ?? [side ? 0 : 1.0, side ? 1.4 : 0];
      put('footlocker', bunkAt[0] + fl[0], bunkAt[1] + fl[1], `${id}-footlocker`, bunkAt[2], y);
      for (const e of extra) e();
    };
    cabin('cabin-1', [486, 141, 496, 145.3], [494.9, 143.2, 90], [488.2, 141.35, 0], b);
    cabin('cabin-2', [486, 145.3, 496, 149.6], [493.5, 148.45, 0], [489.5, 149.25, 180], b, [
      () => put('hanging-jacket', 487, 149.49, 'cabin-2-jacket', 180, b),
    ]);
    cabin('cabin-3', [474, 152.4, 481.5, 161], [475.0, 159.9, 0], [478.5, 160.65, 180], b);
    put('store-shelf', 486.2, 160.4, 'bond-shelf-1', 180, b);
    put('store-shelf', 488.4, 156.2, 'bond-shelf-2', -90, b);
    put('crate-pallet', 482.6, 159.6, 'bond-cases', 0, b);
    put('footlocker', 482.6, 154.2, 'bond-footlocker', 90, b, {
      loot: {
        container: 'footlocker',
        mix: {
          tables: { luxuries: 1, 'ships-provisions': 0.8, 'high-value': 0.05 },
          empty: 0.3,
          each: true,
        },
      },
    });
    loose('bond-wine-1', 486.2, b, 159.2, { lootTable: 'bar', chance: 0.6 });
    loose('bond-wine-2', 487.5, b, 156.2, {
      mix: { tables: { bar: 1, 'fine-wine': 0.25 } },
      chance: 0.5,
    });
    loose('bond-luxury', 484.6, b, 159.2, { lootTable: 'luxuries', chance: 0.5 });
    // C deck: the officers. The captain's cabin (locked): his desk and safe, his bed, his bar.
    put('executive-desk', 478.5, 144.2, 'captain-desk', 180, c, {
      loot: { container: 'desk', mix: { tables: { intel: 1, documents: 0.6 }, empty: 0.15 } },
    });
    put('office-chair', 478.5, 142.9, 'captain-chair', 0, c);
    put('office-safe', 474.6, 142.0, 'captain-safe', 90, c, {
      loot: {
        container: 'office-safe',
        searched: 'office-safe-open',
        mix: {
          tables: {
            'cash-room-safe': 1,
            'high-value': 0.2,
            'safe-jewelry': 0.1,
            [CITADEL_KEY]: 0.25,
          },
          each: true,
        },
      },
    });
    put('bed-double', 480.6, 148.2, 'captain-bed', 90, c);
    put('wardrobe', 474.5, 147.9, 'captain-wardrobe', 90, c);
    put('briefcase', 476.6, 148.9, 'captain-briefcase', 0, c);
    loose('captain-bottle', 477.6, c + 0.76, 144.2, { lootTable: 'fine-wine', chance: 0.3 });
    loose('captain-intel', 479.4, c + 0.76, 144.2, { lootTable: 'mythic-intel', chance: 0.1 });
    cabin('cheng', [486, 141, 496, 149.6], [494.9, 147.0, 90], [487.9, 141.35, 0], c, [
      () =>
        put('desk', 488.2, 148.9, 'cheng-desk', 180, c, {
          loot: {
            container: 'desk',
            mix: { tables: { electronics: 1, 'computer-parts-highend': 0.3 }, empty: 0.2 },
          },
        }),
      () => put('laptop-bag', 491.4, 148.9, 'cheng-laptop', 0, c),
      () => loose('key-cheng', 488.2, c + 0.76, 148.9, { lootTable: CITADEL_KEY, chance: 0.08 }),
    ]);
    cabin('choff', [474, 152.4, 481.5, 161], [475.0, 159.9, 0], [478.5, 160.65, 180], c, [
      () =>
        put('desk', 480.6, 158.2, 'choff-desk', -90, c, {
          loot: {
            container: 'desk',
            mix: {
              tables: { household: 1, electronics: 0.6, documents: 0.4, intel: 0.3 },
              empty: 0.25,
            },
          },
        }),
      () =>
        loose('key-choff', 480.6, c + 0.76, 158.2, {
          lootTable: CAPTAIN_KEY,
          oneOf: 'cm-captain-key',
          chance: 0.55,
        }),
    ]);
    cabin('off2', [481.5, 152.4, 489, 161], [487.8, 158.4, 90], [482.4, 157, 90], c, [
      () => put('duffle-bag', 483, 155.2, 'off2-bag', 0, c),
    ]);
    // The bridge: the console across the front, the chart table, the radio room aft.
    put('console-bank', 481, 141.6, 'bridge-console-1', 180, d);
    put('console-bank', 488.5, 141.6, 'bridge-console-2', 180, d);
    put('office-chair', 484.7, 143.4, 'bridge-chair', 180, d);
    B('bridge-chart-table', 477, 145.5, 479.4, 147.1, d, d + 0.95, col.engine);
    loose('key-bridge', 478.2, d + 0.95, 146.3, {
      lootTable: CAPTAIN_KEY,
      oneOf: 'cm-captain-key',
      chance: 0.55,
    });
    loose('bridge-binoculars', 478.8, d + 0.95, 146.6, {
      lootTable: 'legendary-electronics',
      chance: 0.3,
    });
    put('metal-desk', 476, 157.5, 'radio-desk', 90, d);
    put('office-computer', 476, 157.5, 'radio-set', 90, d + 0.76, {
      loot: {
        container: 'military-computer',
        mix: { tables: { 'military-tech': 1, 'computer-parts-highend': 0.4 }, each: true },
      },
    });
    put('metal-cabinet', 484.5, 160.5, 'radio-chart-locker', 180, d, {
      loot: { container: 'metal-cabinet', mix: { tables: { intel: 1, documents: 0.8 } } },
    });
    put('server-rack', 486.6, 160.4, 'radio-rack', 180, d);
  }

  // ---------------------------------------------------------------- the aft deck
  // The funnel: raked aft, the line's coral band, a black top, two exhausts.
  // three sections up one taper (8 × 7 m at the deck to 7.2 × 6 at the top, raked 0.6 m
  // aft), so the band is part of the funnel's face
  const fw = (y) => 8 - (0.8 * (y - DECK)) / 15;
  const fd = (y) => 7 - (1.0 * (y - DECK)) / 15;
  const fz = (y) => 169.5 + (0.6 * (y - DECK)) / 15;
  for (const [id, y0, y1, color] of [
    ['funnel', DECK, 16.2, col.hull],
    ['funnel-band', 16.2, 17.8, col.band],
    ['funnel-upper', 17.8, 21, col.hull],
  ])
    B(
      id,
      485 - fw(y0) / 2,
      fz(y0) - fd(y0) / 2,
      485 + fw(y0) / 2,
      fz(y0) + fd(y0) / 2,
      y0,
      y1,
      color,
      {
        top: [r2(fw(y1)), r2(fd(y1))],
        lean: [0, r2(fz(y1) - fz(y0))],
        ...(id === 'funnel' ? { landmark: true } : {}),
      },
    );
  B(
    'funnel-top',
    485 - fw(21) / 2,
    fz(21) - fd(21) / 2,
    485 + fw(21) / 2,
    fz(21) + fd(21) / 2,
    21,
    22.4,
    col.black,
    {
      top: [6.8, 5.6],
    },
  );
  n.push({
    type: 'cylinder',
    id: 'cm-funnel-exhaust-1',
    pos: [484, 22.4, 170.6],
    radius: 0.45,
    height: 1.6,
    color: col.black,
    collide: false,
  });
  n.push({
    type: 'cylinder',
    id: 'cm-funnel-exhaust-2',
    pos: [486, 22.4, 170.6],
    radius: 0.35,
    height: 1.3,
    color: col.black,
    collide: false,
  });
  put('freefall-lifeboat', 485, 179.9, 'lifeboat', 0);
  put('mooring-winch', 477.4, 181.6, 'stern-winch-w', 0);
  put('mooring-winch', 494.2, 181.6, 'stern-winch-e', 0);
  put('h-bitt', 478.2, 184.4, 'bitt-aft-w', 0);
  put('h-bitt', 492.4, 184.4, 'bitt-aft-e', 0);
  put('liferaft-rack', 472, 168, 'liferaft-w', 90);
  put('liferaft-rack', 498, 168, 'liferaft-e', -90);
  put('ship-ventilator', 491.6, 166.4, 'vent-aft-1');
  put('ship-ventilator', 478.2, 172.4, 'vent-aft-2');
  put('hold-vent', 476.6, 138.6, 'vent-aft-3', 0);

  // ---------------------------------------------------------------- the gangways
  const sx = SHIP_QUAY_X + 2.75;
  for (const g of GANGWAYS) {
    n.push(flight(`${g.id}-stairs`, [sx - 1.25, sx + 1.25], g.z - 9.6, g.z, 0, DECK, col.steel));
    n.push(
      ided(`${g.id}-bridge`, box(IX1, g.z, sx + 1.25, g.z + 2.5, DECK - 0.3, DECK, col.steel)),
    );
    n.push(
      slopeRail(`${g.id}-rail-w`, [sx - 1.31, 0, g.z - 9.6], [sx - 1.31, DECK, g.z], col.steel),
    );
    n.push(
      slopeRail(`${g.id}-rail-e`, [sx + 1.31, 0, g.z - 9.6], [sx + 1.31, DECK, g.z], col.steel),
    );
    n.push(ided(`${g.id}-rail-n`, box(X1, g.z - 0.1, sx - 1.25, g.z, DECK, DECK + 1.1, col.steel)));
    n.push(
      ided(`${g.id}-rail-s`, box(X1, g.z + 2.5, sx + 1.25, g.z + 2.6, DECK, DECK + 1.1, col.steel)),
    );
    n.push(
      ided(
        `${g.id}-rail-end`,
        box(sx + 1.25, g.z, sx + 1.35, g.z + 2.6, DECK, DECK + 1.1, col.steel),
      ),
    );
  }
  // mooring lines to the quay, from the forecastle and the aft deck (drawn)
  for (const [k, a, b] of [
    [1, [492.4, FC + 0.6, 31.6], [507.5, 0.6, 52]],
    [2, [491.6, FC + 0.6, 31.2], [507.5, 0.6, 60]],
    [3, [494.6, DECK + 0.8, 183.2], [507.5, 0.6, 204]],
    [4, [492.6, DECK + 0.8, 184.6], [507.5, 0.6, 172]],
  ])
    n.push(ided(`cm-mooring-line-${k}`, along(a, b, 0.06, 0.06, col.rope)));
  n.push(...captainNodes());
  return n;
}

/** The zone (in the map's zones) that is the Captain's ground: her hull's outline. */
export const SHIP_GROUND = 'cargo-ship';

/**
 * The Captain (PT-16; features/ai.md → The Captain): Port's boss and his two or three crew,
 * who know when you're aboard (the `cargo-ship` zone). He roams her halls, back and forth:
 * the superstructure's front and cross halls on three decks (by the stairwell), down to the
 * engine room's aft flat, and forward along the wing passage to hold 1. The crew follow.
 */
function captainNodes() {
  const stop = (pos, wait = 0) => (wait ? { pos, wait, radius: 1 } : pos);
  return [
    {
      type: 'patrol',
      id: 'cm-pt-captain',
      points: [
        stop([484.5, DECK, 145.5], 4),
        stop([479, DECK, 151]),
        stop([484.5, LV[1], 145.5], 3),
        stop([479, LV[2], 151], 4),
        stop([484.5, LV[2], 145.5]),
        stop([482, FLAT, 174], 4),
        stop([472.1, FLAT, 125]),
        stop([472.1, FLAT, 92], 4),
        stop([472.1, FLAT, 58], 3),
      ],
    },
    {
      type: 'enemySpawn',
      id: 'cm-boss-captain',
      pos: [484.5, DECK, 145.5],
      yaw: 180,
      enemy: 'captain',
      patrol: 'cm-pt-captain',
      ground: SHIP_GROUND,
    },
  ];
}

/** Hold cargo: building and industrial stock, now and then something worth the trip. */
const CARGO_MIX = {
  tables: { industrial: 1, 'rail-cargo': 0.6, 'legendary-industrial': 0.04 },
  each: true,
};
