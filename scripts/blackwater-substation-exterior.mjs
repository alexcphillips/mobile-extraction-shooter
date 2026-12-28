// The Substation control house's outside (docs/exteriors.md), used by blackwater-substation.mjs. The house
// is the user's build (scripts/blackwater-substation-build.json → "control house"); this only dresses it,
// in the house's own frame, from its walls, so moving a wall or an opening there moves its
// dressing on the next run. The user's own pieces on its outside (lights, louvres, the sign by
// the breach, AC units, downpipes) stay in that file.
//
// - Its own look, a grid operator's: brown brick over a blue-black engineering-brick base,
//   precast concrete string course, sills, heads and coping, galvanized steel, and the user's
//   slate blue (their sign by the breach) as the accent on the louvres and the name board.
// - Silhouette: the two-storey block stays flat behind its parapet and carries the landmark, a
//   lattice comms mast with microwave dishes and whips, seen over the woods from the west. The
//   low wing (server hall and switch room) gets a brick gable over each bay, their ends to the
//   works yard, stepping down in front of the flat block.
// - Louvres high on the switch room (battery rooms breathe), roof plant, the name over the
//   front.
//
// Nothing new to climb: the gables stand on the low wing's ceiling slab, so its eaves are no
// lower than its roof was, and the mast and plant are on the high roof. Everything is drawn
// except the gables' sheets and the mast's legs. No openings are added: sightlines and the
// rooms stay as the user built them.
import { buildingKit } from './mapkit/building.mjs';
import { paint, textLength } from './mapkit/lettering.mjs';
import { along, drawn, prefab, r2 } from './mapkit/nodes.mjs';

/** The walls in `color` (a building's outside), as lines with their openings in that line. */
function outerWalls(nodes, color) {
  const out = [];
  for (const w of nodes) {
    if (w.type !== 'wall' || w.color !== color) continue;
    const alongZ = w.yaw === 90;
    const [px, yb, pz] = w.pos;
    const [len, h, t] = w.size;
    const mid = alongZ ? pz : px;
    out.push({
      alongZ,
      c: alongZ ? px : pz,
      a: mid - len / 2,
      b: mid + len / 2,
      yb,
      yt: yb + h,
      t,
      // openings as spans along the line (z for a yaw-90 wall: along is measured on −z)
      ops: (w.openings ?? []).map((o) => {
        const at = alongZ ? mid - o.along : mid + o.along;
        return {
          a: at - o.width / 2,
          b: at + o.width / 2,
          bottom: yb + o.bottom,
          top: yb + o.top,
          glass: !!o.glass,
          at,
          w: o.width,
        };
      }),
    });
  }
  return out;
}

export const HOUSE_LOOK = {
  wall: '#bdb6a8', // the house's outside color in the user's build: how its outer walls are found
  brick: '#75513f',
  base: '#3e3b3a', // engineering brick
  band: '#bcb7ab', // precast concrete
  trim: '#6a6e72', // galvanized steel (the canopy's)
  roof: '#4f5458',
  accent: '#2f4b63', // the user's slate blue
  dish: '#d9dbd7',
  letters: '#e9ebe8',
  light: '#c23a2a',
};
const L = HOUSE_LOOK;
const BASE = 1.1; // the base course's top
const BAND = 0.4; // the band under a wall's top
const D = { base: 0.03, brick: 0.02, band: 0.03 }; // how far each skin stands off the wall
const ROOF = 7; // the high roof's top (the slab at 6.8)
const LOW = 3.6; // the low wing's ceiling slab's top
const LIFT = 0.25; // the gables stand this far off it, the strip filled

/** [a, b] less the spans, dropping bits under `min` long. */
function less([a, b], spans, min = 0.05) {
  let runs = [[a, b]];
  for (const [s, e] of spans)
    runs = runs.flatMap(([p, q]) =>
      [
        [p, Math.min(q, s)],
        [Math.max(p, e), q],
      ].filter(([x, y]) => y - x > min),
    );
  return runs;
}

/**
 * The house's outer walls as lines, each with its outward side (`s`, ±1 across the line).
 * The main block and the switch room are found apart (each its own inside point), and the
 * stretch of the block's south wall inside the switch room is left out.
 */
function houseLines(house) {
  const all = house.nodes.flatMap((g) => g.nodes ?? []);
  // a yaw −90 wall is a yaw 90 one for its line (the kit reads only 90 as along z)
  const walls = all
    .filter((n) => n.type === 'wall' && n.color === L.wall)
    .map((w) => (w.yaw === -90 ? { ...w, yaw: 90 } : w));
  const inAnnex = (w) => w.pos[0] > -28.3;
  const annexZ0 =
    Math.min(
      ...walls
        .filter(inAnnex)
        .filter((w) => w.yaw !== 90)
        .map((w) => w.pos[2]),
    ) - 0.1;
  const main = walls
    .filter((w) => !inAnnex(w))
    .map((w) => {
      if (w.yaw !== 90 || w.pos[0] < -28.4 || w.pos[1] > 1) return w;
      // the block's south wall at ground: only up to the switch room's face is outside
      const [mid, len] = [w.pos[2], w.size[0]];
      const [a, b] = [mid - len / 2, Math.min(mid + len / 2, annexZ0)];
      const m = (a + b) / 2;
      const openings = (w.openings ?? [])
        .filter((o) => mid - o.along + o.width / 2 <= b)
        .map((o) => ({ ...o, along: r2(m - (mid - o.along)) }));
      return { ...w, pos: [w.pos[0], w.pos[1], m], size: [b - a, w.size[1], w.size[2]], openings };
    });
  const side = (lines, [mx, mz]) =>
    lines.map((l) => ({ ...l, s: Math.sign(l.alongZ ? l.c - mx : l.c - mz) || 1 }));
  return [
    ...side(outerWalls(main, L.wall), [-36, -5]),
    ...side(outerWalls(walls.filter(inAnnex), L.wall), [-24.4, 8.4]),
  ];
}

/** The outer face of a line. */
const face = (l) => l.c + l.s * (l.t / 2);

/**
 * A run along line `l` from a to b, its ends moved to meet the walls across it: past an outer
 * corner by the skin's depth (lines along z only, so the two skins don't overlap), short of an
 * inner corner by it.
 */
function cornered(l, lines, [a, b], y0, y1, d, [f0, f1] = [y0, y1]) {
  const at = (e, dir) => {
    const across = lines.find(
      (o) =>
        o.alongZ !== l.alongZ &&
        Math.abs(o.c - e) < 0.15 &&
        l.c > o.a - 0.15 &&
        l.c < o.b + 0.15 &&
        o.yb < f1 &&
        o.yt > f0,
    );
    if (!across) return e;
    const f = face(across);
    if (across.s === dir) return l.alongZ ? f + dir * d : f; // an outer corner
    return f + across.s * d; // an inner corner
  };
  return [Math.abs(a - l.a) < 0.01 ? at(a, -1) : a, Math.abs(b - l.b) < 0.01 ? at(b, 1) : b];
}

/** The house's dressing, in its own frame. */
function dress(house) {
  const out = [];
  let k = 0;
  const put = (node) => out.push({ id: `sh-ext-${++k}`, ...node });
  const lines = houseLines(house);
  const skin = (l, a, b, y0, y1, d, color) => {
    const f = face(l);
    const [n0, n1] = l.s > 0 ? [f, f + d] : [f - d, f];
    put(l.alongZ ? drawn(n0, a, n1, b, y0, y1, color) : drawn(a, n0, b, n1, y0, y1, color));
  };
  // Layered skins over [y0, y1] on a line, cut round its openings, cornered at its ends; a
  // collinear line already dressed keeps its stretch.
  const done = [];
  const layer = (l, y0, y1, d, color, find) => {
    const cuts = l.ops.filter((o) => o.bottom < y1 && o.top > y0);
    const edges = [...new Set([l.a, l.b, ...cuts.flatMap((o) => [o.a, o.b])])]
      .filter((e) => e >= l.a && e <= l.b)
      .sort((p, q) => p - q);
    const taken = done
      .filter(
        (o) =>
          o.alongZ === l.alongZ &&
          Math.abs(o.c - l.c) < 0.01 &&
          o.s === l.s &&
          o.yb < y1 &&
          o.yt > y0,
      )
      .map((o) => [o.a, o.b]);
    for (let j = 0; j < edges.length - 1; j++) {
      const span = [edges[j], edges[j + 1]];
      const mid = (span[0] + span[1]) / 2;
      const over = cuts.filter((o) => mid > o.a && mid < o.b).map((o) => [o.bottom, o.top]);
      for (const [ya, yb] of less([y0, y1], over))
        for (const run of less(span, taken)) {
          const [a, b] = cornered(l, lines, run, ya, yb, d, find);
          if (b - a > 0.05) skin(l, a, b, ya, yb, d, color);
        }
    }
  };
  for (const l of lines) {
    if (l.yb < 0.5) {
      // on the ground: the base, brick, and the band to the first floor's slab
      layer(l, 0, BASE, D.base, L.base);
      layer(l, BASE, l.yt - BAND, D.brick, L.brick);
      layer(l, l.yt - BAND, l.yt + 0.2, D.band, L.band);
    } else {
      layer(l, l.yb, l.yt - BAND, D.brick, L.brick);
      layer(l, l.yt - BAND, l.yt, D.band, L.band);
      // the parapet: brick to the coping
      layer({ ...l, ops: [], yb: l.yt, yt: ROOF + 0.6 }, l.yt, ROOF + 0.6, D.brick, L.brick, [
        l.yb,
        l.yt,
      ]);
    }
    done.push(l);
    // sills and heads on the windows
    for (const o of l.ops.filter((o) => o.glass)) {
      skin(l, o.a - 0.1, o.b + 0.1, o.bottom - 0.08, o.bottom, 0.1, L.band);
      if (o.top + 0.12 < l.yt - BAND)
        skin(l, o.a - 0.05, o.b + 0.05, o.top, o.top + 0.12, 0.05, L.band);
    }
  }
  // the coping on the high roof's parapet (its boxes in the house's shell)
  const shell = house.nodes.find((g) => g.name === 'house shell').nodes;
  for (const p of shell.filter((n) => n.type === 'box' && n.pos[1] === ROOF && n.size[1] === 0.6)) {
    const [x, , z] = p.pos;
    const [w, , dz] = p.size;
    const alongX = w > dz;
    const [ex, ez] = alongX ? [0.05, 0.05] : [0.05, 0];
    put(
      drawn(
        x - w / 2 - ex,
        z - dz / 2 - ez,
        x + w / 2 + ex,
        z + dz / 2 + ez,
        ROOF + 0.6,
        ROOF + 0.68,
        L.band,
      ),
    );
  }
  out.push(...gables());
  out.push(...mast(-31.4, -0.7));
  // roof plant by the parapet over the front (a rooftop unit: the wall AC's pipes would stand free)
  out.push(prefab('rooftop-condenser', -41.6, -16.4, { id: 'sh-ext-plant-1' }, ROOF));
  // the name over the front (the east face, to the main gate)
  const front = lines.find((l) => !l.alongZ && l.s < 0 && l.yb > 1);
  const fz = face(front) - D.brick;
  const name = 'CONTROL BUILDING';
  const cell = 0.15;
  const bw = textLength(name, cell) + 1.4;
  const xm = (front.a + front.b) / 2;
  put(drawn(xm - bw / 2, fz - 0.06, xm + bw / 2, fz, 4.75, 5.75, L.accent));
  put(drawn(xm - bw / 2 + 0.2, fz - 0.08, xm - bw / 2 + 0.75, fz - 0.06, 4.95, 5.55, '#e0b23a'));
  out.push(
    ...paint(name, {
      at: [xm + 0.35, 4.88, fz - 0.06],
      out: [0, -1],
      cell,
      color: L.letters,
      off: 0.02,
    }).map((n) => ({ ...n, id: `sh-ext-${++k}` })),
  );
  // louvres high on the switch room: its south and west faces (the battery racks behind them)
  const annexS = lines.find((l) => l.alongZ && l.c > -21);
  const annexW = lines.find((l) => !l.alongZ && l.c > 12 && l.a > -29);
  // the switch room's doorway: steel jambs and a hood over it, under the band (drawn)
  for (const l of lines.filter((l) => l.a > -29 && l.yb < 0.5))
    for (const o of l.ops.filter((o) => !o.glass && o.bottom < 0.5)) {
      skin(l, o.a - 0.12, o.a, o.bottom, o.top, 0.06, L.trim);
      skin(l, o.b, o.b + 0.12, o.bottom, o.top, 0.06, L.trim);
      skin(l, o.a - 0.2, o.b + 0.2, o.top, o.top + 0.1, 0.9, L.accent);
    }
  for (const z of [5.6, 10.6]) louvre(annexS, z, 2.0, 1.2, 0.6);
  louvre(annexW, -24.3, 2.3, 1.4, 0.55);
  return out.map((n) => (n.pos ? { ...n, pos: n.pos.map(r2) } : n));

  function louvre(l, at, y, w, h) {
    const f = face(l) + l.s * D.brick;
    const box = (a, b, y0, y1, d0, d1, color) => {
      const [n0, n1] = [f + l.s * d0, f + l.s * d1].sort((p, q) => p - q);
      put(l.alongZ ? drawn(n0, a, n1, b, y0, y1, color) : drawn(a, n0, b, n1, y0, y1, color));
    };
    box(at - w / 2, at + w / 2, y, y + h, 0, 0.04, L.accent);
    for (let j = 0; j < 4; j++) {
      const sy = y + 0.08 + j * ((h - 0.16) / 3.4);
      box(at - w / 2 + 0.06, at + w / 2 - 0.06, sy, sy + 0.05, 0.04, 0.06, L.trim);
    }
  }
}

/**
 * The low wing's roofs: a gable over each bay (x lines west of the block to the switch room's
 * end), the ridges along z so their ends face the works yard. Each stands on the ceiling slab;
 * the two by the block run up to its wall, the switch room's from its own front.
 */
function gables() {
  const { roof } = buildingKit({ C: {} });
  const OVER = 0.4; // the kit's eave overhang
  const bays = [-44.25, -36.3, -28.35, -20.27];
  const z1 = 12.5 + D.brick; // the west faces' skin
  const out = [];
  for (let k = 0; k < 3; k++) {
    const a = bays[k] + (k > 0 ? OVER : 0);
    const b = bays[k + 1] - (k < 2 ? OVER : 0);
    // to the block's wall (its sheets end at its face), or from the switch room's front
    const z0 = k < 2 ? 2.5 + 0.3 : 4.3 + 0.3;
    const id = `sh-ext-gable-${k + 1}`;
    // the kit's ridge runs along its x; turned 90° (its +x is the frame's −z, its +z the +x)
    const r = roof(id, -z1, -z0, a, b, LOW + LIFT, 20, { roof: L.roof, gable: L.brick });
    // the gable's prism right back to the wall or the front, under the sheets' ends
    const back = k < 2 ? 2.52 : 4.3 - D.brick;
    const nodes = r.nodes.map((n) => {
      if (!n.id.endsWith('-gable-1')) return n;
      const [x0, x1] = [-z1, -back];
      return {
        ...n,
        pos: [r2((x0 + x1) / 2), n.pos[1], n.pos[2]],
        size: [r2(x1 - x0), n.size[1], n.size[2]],
        top: [r2(x1 - x0), 0],
      };
    });
    out.push({ type: 'group', pos: [0, 0, 0], yaw: 90, nodes });
    out.push({
      id: `${id}-fill`,
      ...drawn(a + 0.01, back, b - 0.01, z1, LOW, LOW + LIFT - 0.08, L.brick),
    });
    // a ridge cap
    out.push({
      id: `${id}-cap`,
      ...drawn(
        (a + b) / 2 - 0.12,
        z0 - 0.3,
        (a + b) / 2 + 0.12,
        z1 + 0.3,
        r.ridge + 0.04,
        r.ridge + 0.12,
        L.trim,
      ),
    });
  }
  return out;
}

/**
 * The comms mast on the high roof: a three-legged lattice, braced every 2 m, two microwave
 * dishes (one to the port, one south down the coast), whips and a red light on top.
 */
function mast(mx, mz) {
  const H = 12;
  const R = 0.7;
  const legs = [90, 210, 330].map((deg) => [
    mx + R * Math.cos((deg * Math.PI) / 180),
    mz + R * Math.sin((deg * Math.PI) / 180),
  ]);
  const out = [];
  legs.forEach(([x, z], j) => {
    out.push({
      type: 'cylinder',
      id: `sh-ext-mast-leg-${j + 1}`,
      pos: [x, ROOF, z],
      radius: 0.06,
      height: H,
      color: L.trim,
      sides: 6,
    });
    out.push({
      id: `sh-ext-mast-foot-${j + 1}`,
      ...drawn(x - 0.2, z - 0.2, x + 0.2, z + 0.2, ROOF, ROOF + 0.15, L.band),
    });
  });
  for (let s = 0; s <= H / 2; s++) {
    const y = ROOF + s * 2;
    for (let j = 0; j < 3; j++) {
      const [p, q] = [legs[j], legs[(j + 1) % 3]];
      if (s > 0)
        out.push({
          id: `sh-ext-mast-ring-${s}-${j + 1}`,
          ...along([p[0], y, p[1]], [q[0], y, q[1]], 0.05, 0.05, L.trim),
        });
      if (s < H / 2)
        out.push({
          id: `sh-ext-mast-brace-${s + 1}-${j + 1}`,
          ...along([p[0], y, p[1]], [q[0], y + 2, q[1]], 0.04, 0.04, L.trim),
        });
    }
  }
  // the dishes: one east to the port (−z in this frame), one south (+x)
  for (const [j, [leg, yaw, y]] of [
    [0, 180, ROOF + 9.2],
    [1, 90, ROOF + 7.4],
  ].entries()) {
    const [x, z] = legs[leg];
    const rad = (yaw * Math.PI) / 180;
    const [ox, oz] = [Math.sin(rad), Math.cos(rad)];
    out.push({
      type: 'cylinder',
      id: `sh-ext-mast-dish-${j + 1}`,
      pos: [x + ox * 0.45, y, z + oz * 0.45],
      radius: 0.6,
      radiusTop: 0.45,
      height: 0.3,
      yaw,
      pitch: 90,
      color: L.dish,
      sides: 12,
      collide: false,
    });
    out.push({
      id: `sh-ext-mast-arm-${j + 1}`,
      ...along([x, y + 0.6, z], [x + ox * 0.3, y + 0.6, z + oz * 0.3], 0.08, 0.08, L.trim),
    });
  }
  // the whips and the light
  for (const [j, [x, z]] of legs.entries())
    out.push({
      type: 'cylinder',
      id: `sh-ext-mast-whip-${j + 1}`,
      pos: [x, ROOF + H, z],
      radius: 0.025,
      height: 2.2 - j * 0.5,
      color: L.trim,
      sides: 4,
      collide: false,
    });
  out.push({
    id: `sh-ext-mast-head`,
    ...drawn(mx - 0.45, mz - 0.45, mx + 0.45, mz + 0.45, ROOF + H - 0.05, ROOF + H + 0.05, L.trim),
  });
  out.push({
    type: 'cylinder',
    id: 'sh-ext-mast-light',
    pos: [mx, ROOF + H + 0.05, mz],
    radius: 0.12,
    height: 0.25,
    color: L.light,
    sides: 8,
    collide: false,
  });
  return out;
}

/** The substation's nodes with its control house's outside added, as a group in the house's frame. */
export function withHouseOutside(nodes) {
  const house = nodes.find((g) => g.name === 'control house');
  return [...nodes, { type: 'group', name: 'house outside', pos: house.pos, nodes: dress(house) }];
}
