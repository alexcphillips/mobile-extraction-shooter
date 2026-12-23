// The next port map's Dorms (HB-2), built from their plan: the bones only (the user's call:
// layout and frame first, the outsides and the rooms' contents after). Used by gen-harbor.mjs.
//
// Every room, hall, doorway and stair comes from scripts/harbor-dorms-plan.mjs (BLOCKS and
// layoutFloor), so the sheet the user reviews and the building can't drift apart. Each block is
// built in the plan's frame (x along, z across, origin at its north-west corner on the ground)
// and placed by the map. What it builds:
// - Walls (scripts/mapkit/rooms.mjs), floor to ceiling per storey, with every doorway the plan
//   draws: doors with leaves, open doorways, wide openings, broken walls (no leaf, lower).
//   Closed rooms' doors are sealed: a door on the hall face of a solid wall, boarded, plated or chained.
//   Windows in each room's outside walls, one per side; washrooms get a small high light. A closed
//   room's windows are solid wall boarded over outside, so there is no glass to break in through.
// - The slabs between storeys, holed over the stair, and the roof.
// - The one stair inside: a U of two flights a storey (up away from the hall, a landing at the
//   back, back down to the hall), stacked for each storey, in a bay that fits it.
// - The timber stairs outside, at the halls' ends: a switchback of two lanes against the end
//   wall, a landing at each upper floor's door and a half landing between.
// Not yet: rails, furniture, the outside dressing, loot, the locked flats' locks.
import { BLOCKS, layoutFloor } from './harbor-dorms-plan.mjs';
import { paint } from './mapkit/lettering.mjs';
import { along, box, drawn, r2, r3 } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

export const STOREY = 3.6; // floor to floor
const CEIL = 3.4; // a storey's ceiling over its floor; the slab above to STOREY
const LOOK = {
  inside: '#b7b2a6',
  outside: '#c2b69c', // Port's Dorms render
  floor: '#8a8478',
  roof: '#a3977f',
  steel: '#5a5d60',
  wood: '#7a6048',
  timber: '#7d6c58', // the outside stairs' treads and decks: weathered timber
  timberRail: '#6a5846', // their railings
  timberPost: '#55473a', // posts, beams, the canopy
  footing: '#8f8b84',
  glass: '#3a5566',
  doorShut: '#6e5844', // a sealed room's door leaf
  plank: '#8a7458', // boards nailed over a door
  plate: '#5f5a52', // a steel sheet bolted over a door
  chain: '#3c3d3c',
  plate: '#3f6b6a', // the room numbers' plate, the canopies' teal
  plateNumber: '#e8e2d2',
  boardedBack: '#2b2a27',
  trimSill: '#4b4741',
};
// The locked flats' keys (1-210, 2-203; 2-307's is still to make). Locked only once the loot pass
// places their keys: a locked door's key must be findable on its map (loot-rules.test.mjs).
// the locked flats' keys: Harbor's own items, made with the loot pass (Port's dorm keys stay Port's)
const KEYS = { '1-210': 'harbor-dorms-1-210-key', '2-203': 'harbor-dorms-2-203-key', '2-307': 'harbor-dorms-2-307-key' };
const LOCKED = false;
const T = 0.1; // half a wall
const FLIGHT = { rise: STOREY / 2, run: 2.8, landing: 1.15, slab: 0.25 };

const ided = (id, node) => ({ id, ...node });

/** A plan's door strip as an opening on its wall line. */
function lineOf([x0, z0, x1, z1]) {
  return x1 - x0 >= z1 - z0
    ? { axis: 'x', c: r2((z0 + z1) / 2), at: r2((x0 + x1) / 2), w: r2(x1 - x0) }
    : { axis: 'z', c: r2((x0 + x1) / 2), at: r2((z0 + z1) / 2), w: r2(z1 - z0) };
}

/** Where on a wall line a point sits: inside any of the floor's spaces? */
const inside = (spaces, x, z) => spaces.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);

/**
 * The stair bay's U, stacked for `storeys`, in the bay's frame: origin at the middle of its
 * front (the hall side) on the ground floor, climbing +z. `hw` the bay's inner half width,
 * `depth` its inner depth. Returns nodes and the stair's footprint (holed in every slab above
 * the ground) in that frame.
 */
function stairU(id, hw, depth, storeys) {
  const n = [];
  const fw = hw - 0.075; // a flight beside the divider
  const [ax, bx] = [-(0.075 + fw / 2), 0.075 + fw / 2];
  const zf = depth - FLIGHT.run - FLIGHT.landing; // the flights' foot, toward the hall
  if (zf < 0) throw new Error(`${id}: the bay is ${depth} m deep, the stair needs ${FLIGHT.run + FLIGHT.landing}`);
  const zm = zf + FLIGHT.run / 2;
  for (let f = 0; f < storeys - 1; f++) {
    const y = f * STOREY;
    n.push({ type: 'stairs', id: `${id}-${f + 1}-up`, color: LOOK.inside, pos: [r2(ax), r2(y), r2(zm)], size: [r2(fw), FLIGHT.rise, FLIGHT.run], thickness: FLIGHT.slab });
    n.push(ided(`${id}-${f + 1}-landing`, box(-hw, zf + FLIGHT.run, hw, depth, y + FLIGHT.rise - 0.22, y + FLIGHT.rise, LOOK.floor)));
    n.push({ type: 'stairs', id: `${id}-${f + 1}-back`, color: LOOK.inside, pos: [r2(bx), r2(y + FLIGHT.rise), r2(zm)], yaw: 180, size: [r2(fw), FLIGHT.rise, FLIGHT.run], thickness: FLIGHT.slab });
    // the divider between the flights; on the top storey it stands a rail higher, over the well
    const top = f === storeys - 2 ? y + STOREY + 1.0 : y + STOREY;
    n.push(ided(`${id}-${f + 1}-divider`, box(-0.075, zf, 0.075, zf + FLIGHT.run, y, top, LOOK.inside)));
  }
  // closed under the first flight back, up to the slab: nothing to walk into or see into under the stair
  n.push(ided(`${id}-under`, box(0.075, zf - 0.1, hw, zf, 0, CEIL, LOOK.inside)));
  // the top floor's guard: the first flight's well, at the bay's front
  const yt = (storeys - 1) * STOREY;
  n.push(ided(`${id}-guard`, box(-hw, zf - 0.1, -0.075, zf, yt, yt + CEIL, LOOK.inside)));
  return { nodes: n, hole: [-hw, zf, hw, depth] };
}

/**
 * The timber stair outside, against an end wall, in its frame: origin on the wall's outside face
 * at the door's middle, +x out from the wall, +z along it. Built to the house's stair rules
 * (props.md → Open stairs; the Dorms are worn wood): two lanes (the wall's, the outer), flights
 * open underneath with 0.18 m risers, the door's landing at z −0.8..0.8 and a half landing past
 * the flights, both on heavy posts with beams under their edges and concrete footings. Railings
 * are timber posts and a rail that collide (a drawn mid rail), laid as runs whose posts meet
 * at the landings; a rail on each flight's inner side, in the gap between the lanes, so nobody
 * steps off one flight onto the one below. A small pent roof over the top door.
 */
function stairOut(id, storeys, pave) {
  const n = [];
  const T_ = LOOK.timber;
  const [b0, b1, a0, a1] = [0, 1.1, 1.3, 2.4]; // lane B (against the wall), the gap, lane A (outer)
  const E = 2.46; // the landings' outer edge: the outer railing stands on it, past the flight
  const [d0, d1] = [-0.8, 0.8]; // the door's landing
  const run = 3;
  const [h0, h1] = [d1 + run, d1 + run + 1.4]; // the half landing
  const zm = (d1 + h0) / 2;
  const STEPS = Math.round(FLIGHT.rise / 0.18);
  const DECK = 0.15;
  const part = (name, x0, z0, x1, z1, y0, y1, color = T_, extra = {}) => n.push(ided(`${id}-${name}`, box(x0, z0, x1, z1, y0, y1, color, extra)));
  const drawnPart = (name, x0, z0, x1, z1, y0, y1, color) => part(name, x0, z0, x1, z1, y0, y1, color, { collide: false });

  // a railing along a run of [x, z, y] points (y the floor or the line of the steps under it):
  // a post at each point and at most 1.1 m apart between, a top rail that collides, a drawn mid rail
  let rails = 0;
  const railRun = (pts) => {
    const r = `${id}-rail-${++rails}`;
    let k = 0;
    const post = ([x, z, y]) => n.push({ id: `${r}-post-${++k}`, ...box(x - 0.035, z - 0.035, x + 0.035, z + 0.035, y, y + 1.0, LOOK.timberRail) });
    post(pts[0]);
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const m = Math.max(1, Math.ceil(len / 1.1));
      for (let j = 1; j <= m; j++) {
        const t = j / m;
        post([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
      }
      n.push({ id: `${r}-top-${i}`, ...along([p[0], p[2] + 1.03, p[1]], [q[0], q[2] + 1.03, q[1]], 0.1, 0.06, LOOK.timberRail, { collide: true }) });
      n.push({ id: `${r}-mid-${i}`, ...along([p[0], p[2] + 0.52, p[1]], [q[0], q[2] + 0.52, q[1]], 0.05, 0.05, LOOK.timberRail) });
    }
  };
  const [ra, ri, rb] = [E - 0.035, a0 - 0.035, b1 + 0.035]; // the outer, the outer flight's inner, the wall flight's inner rail lines
  const wallEnd = 0.04;

  for (let f = 0; f < storeys - 1; f++) {
    const y = f * STOREY;
    const last = f === storeys - 2;
    const p = `${f + 1}`;
    const y0 = f ? y : pave;
    const yh = y + FLIGHT.rise;
    const yl = y + STOREY;
    // the flights, open underneath (solid to the floor only near the foot)
    n.push({ type: 'stairs', id: `${id}-${p}-a`, color: T_, pos: [r2((a0 + a1) / 2), r2(y0), r2(zm)], size: [r2(a1 - a0), r2(yh - y0), run], steps: STEPS, thickness: 0.2 });
    n.push({ type: 'stairs', id: `${id}-${p}-b`, color: T_, pos: [r2((b0 + b1) / 2), r2(yh), r2(zm)], yaw: 180, size: [r2(b1 - b0), FLIGHT.rise, run], steps: STEPS, thickness: 0.2 });
    // the half landing, and its beams under the outer edge and the end
    part(`${p}-half`, b0, h0, E, h1, yh - DECK, yh);
    drawnPart(`${p}-half-beam-out`, E - 0.14, h0, E, h1, yh - DECK - 0.2, yh - DECK, LOOK.timberPost);
    drawnPart(`${p}-half-beam-end`, b0, h1 - 0.14, E, h1, yh - DECK - 0.2, yh - DECK, LOOK.timberPost);
    // the next floor's door landing: both lanes where the stair goes on, the wall's at the top
    part(`${f + 2}-landing`, b0, d0, last ? b1 + 0.08 : E, d1, yl - DECK, yl);
    drawnPart(`${f + 2}-landing-beam`, b0, d0, last ? b1 + 0.08 : E, d0 + 0.14, yl - DECK - 0.2, yl - DECK, LOOK.timberPost);
    // railings: the outer flight and round the half landing, as one run; the flights' inner sides
    railRun([[ra, d1, y0], [ra, h0, yh], [ra, h1 - 0.035, yh], [wallEnd, h1 - 0.035, yh]]);
    railRun([[ri, d1 + 0.05, y0], [ri, h0, yh]]);
    if (last) railRun([[rb, h0, yh], [rb, d1, yl], [rb, d0 + 0.035, yl], [wallEnd, d0 + 0.035, yl]]);
    else {
      railRun([[rb, h0, yh], [rb, d1 + 0.05, yl]]);
      // round the landing to where the next flight starts
      railRun([[wallEnd, d0 + 0.035, yl], [ra, d0 + 0.035, yl], [ra, d1 - 0.05, yl]]);
    }
  }
  // heavy posts down to footings: the landings' outer corners and the half landings' wall corner
  const yTop = (storeys - 1) * STOREY;
  const yHalf = (storeys - 2) * STOREY + FLIGHT.rise;
  const column = (name, x, z, yt) => {
    drawnPart(`footing-${name}`, x - 0.2, z - 0.2, x + 0.2, z + 0.2, pave, pave + 0.1, LOOK.footing);
    part(`post-${name}`, x - 0.08, z - 0.08, x + 0.08, z + 0.08, pave + 0.1, yt, LOOK.timberPost);
  };
  column('door', E + 0.08, d0 + 0.08, storeys > 2 ? yTop - DECK : yTop - DECK);
  column('half-out', E + 0.08, h1 - 0.08, yHalf - DECK);
  column('half-wall', 0.12, h1 + 0.08, yHalf - DECK);
  // a pent roof over the top door, on two brackets
  const yc = yTop + 2.35; // its low edge, a hand over the door's head
  n.push({ id: `${id}-canopy`, ...along([0, yc + 0.3, 0], [1.4, yc, 0], 2.0, 0.08, LOOK.timberPost) });
  for (const z of [d0 - 0.15, d1 + 0.15])
    n.push({ id: `${id}-canopy-bracket-${z > 0 ? 'n' : 's'}`, ...along([0, yc - 0.3, z], [1.1, yc + 0.02, z], 0.06, 0.08, LOOK.timberPost) });
  return n;
}

/** A node reflected across its frame's x axis: z → −z, and a facing θ → 180° − θ (a stair then rises the other way). */
function mirrorZ(n) {
  const [x, y, z] = n.pos;
  const yaw = (180 - (n.yaw ?? 0) + 360) % 360;
  const out = { ...n, pos: [x, y, r2(-z)] };
  if (yaw) out.yaw = yaw > 180 ? yaw - 360 : yaw;
  else delete out.yaw;
  return out;
}

/** A node's position (and a stairs node's facing) turned by `yaw` about the origin and moved. */
function place(nodes, [ox, oz], yaw) {
  const [s, c] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
  // local +z maps to world (sin, cos), local +x to (cos, −sin): yawAlongZ's convention
  return nodes.map((n) => {
    const [x, y, z] = n.pos;
    const out = { ...n, pos: [r2(ox + x * c + z * s), r2(y), r2(oz - x * s + z * c)] };
    const turned = ((n.yaw ?? 0) + yaw + 360) % 360;
    if (turned) out.yaw = turned > 180 ? turned - 360 : turned;
    else delete out.yaw;
    return out;
  });
}

/** A footprint rect in a frame, moved to the block's plan coordinates. */
function placeRect([x0, z0, x1, z1], o, yaw) {
  const pts = [[x0, z0], [x1, z1]].map(([x, z]) => place([{ pos: [x, 0, z] }], o, yaw)[0].pos);
  return [Math.min(pts[0][0], pts[1][0]), Math.min(pts[0][2], pts[1][2]), Math.max(pts[0][0], pts[1][0]), Math.max(pts[0][2], pts[1][2])];
}

/** The outline as rects (the bar's one, the L's two), from its polygon's corners. */
function outlineRects(b) {
  const [x0, z0, x1, z1] = b.bbox;
  if (!b.shape || b.shape.length === 4) return [[x0, z0, x1, z1]];
  // the L: the full-width wing along the north, the other wing down from it
  const halls = b.floors[0].halls;
  const zWing = Math.max(...halls.filter((h) => h[2] - h[0] > h[3] - h[1]).map((h) => h[3])) + 5;
  const xWing = Math.min(...b.shape.filter(([, z]) => z === z1).map(([x]) => x));
  return [[x0, z0, x1, zWing], [xWing, zWing, x1, z1]];
}

/**
 * A closed room's door, seen from the hall: a door in its frame on the hall face of a solid wall,
 * then boarded over, covered by a bolted steel plate (barricaded) or chained shut, per the plan's
 * style. All drawn: the wall behind is what stops you, and there is no door to use, so it reads
 * as sealed rather than as one more door to try.
 */
function sealedDoor(tag, r, d, yb) {
  const o = lineOf(d.rect);
  const w = r2(Math.max(o.w, 0.9));
  const rc = o.axis === 'x' ? (r.rect[1] + r.rect[3]) / 2 : (r.rect[0] + r.rect[2]) / 2;
  const s = Math.sign(o.c - rc); // the hall is beyond the wall, away from the room
  const parts = [];
  // a part u along the wall from the door's middle, v out from the wall's hall face (its middle)
  const part = (u, y, v, du, h, dv, color, spin = 0) => {
    const k = parts.length + 1;
    const wall = o.c + s * (T + v);
    const node = o.axis === 'x'
      ? { type: 'box', pos: [r3(o.at + u), r3(y), r3(wall)], size: [r3(du), r3(h), r3(dv)], color, collide: false, ...(spin && { roll: spin }) }
      : { type: 'box', pos: [r3(wall), r3(y), r3(o.at + u)], size: [r3(dv), r3(h), r3(du)], color, collide: false, ...(spin && { pitch: spin }) };
    parts.push(ided(`${tag}-${k}`, node));
  };
  for (const u of [-(w / 2 + 0.04), w / 2 + 0.04]) part(u, yb, 0.015, 0.08, 2.14, 0.03, LOOK.wood); // jambs
  part(0, yb + 2.1, 0.015, w + 0.16, 0.06, 0.03, LOOK.wood); // head
  part(0, yb + 0.01, 0.01, w, 2.08, 0.02, LOOK.doorShut); // the leaf
  if (d.style === 'barricaded') {
    part(0, yb + 0.02, 0.0355, w + 0.12, 2.12, 0.011, LOOK.plate); // a steel sheet bolted over it
    for (const u of [-(w / 2), 0, w / 2]) for (const y of [0.12, 1.08, 2.04]) part(u, yb + y, 0.045, 0.04, 0.04, 0.008, LOOK.steel); // bolts
  } else if (d.style === 'chained') {
    part(w / 2 - 0.08, yb + 1.0, 0.035, 0.24, 0.025, 0.02, LOOK.chain); // chain across to the jamb
    part(w / 2 - 0.06, yb + 0.9, 0.035, 0.2, 0.025, 0.02, LOOK.chain, 14); // its loose loop
    part(w / 2 - 0.02, yb + 0.86, 0.045, 0.06, 0.08, 0.03, LOOK.steel); // padlock
  } else {
    // boarded: planks nailed across, crooked
    for (const [y, spin] of [[0.45, 7], [1.05, -5], [1.65, 9]]) part(0, yb + y, 0.0325, w + 0.3, 0.14, 0.025, LOOK.plank, spin);
  }
  return parts;
}

/**
 * A closed room's window, from outside: no opening in the wall (so no glass to break in through),
 * just a dark frame with planks nailed across it and a sill, on the wall's outside face. Drawn
 * only: the solid wall behind is what stops you.
 */
function boardedWindow(tag, axis, c, out, at, w, y, h) {
  const parts = [];
  const part = (u, py, v, du, dh, dv, color, spin = 0) => {
    const k = parts.length + 1;
    const wall = c + out * (T + v);
    const node = axis === 'x'
      ? { type: 'box', pos: [r3(at + u), r3(py), r3(wall)], size: [r3(du), r3(dh), r3(dv)], color, collide: false, ...(spin && { roll: spin }) }
      : { type: 'box', pos: [r3(wall), r3(py), r3(at + u)], size: [r3(dv), r3(dh), r3(du)], color, collide: false, ...(spin && { pitch: spin }) };
    parts.push(ided(`${tag}-${k}`, node));
  };
  part(0, y, 0.01, w, h, 0.02, LOOK.boardedBack); // the dark empty frame behind the boards
  for (const u of [-(w / 2 + 0.04), w / 2 + 0.04]) part(u, y - 0.04, 0.02, 0.08, h + 0.08, 0.04, LOOK.wood); // jambs
  part(0, y + h - 0.02, 0.02, w + 0.16, 0.06, 0.04, LOOK.wood); // head
  part(0, y - 0.08, 0.05, w + 0.2, 0.08, 0.1, LOOK.trimSill); // sill
  // planks nailed close, with thin dark gaps; each sits a little proud of the last so none share a face
  const n = Math.max(4, Math.round(h / 0.19));
  for (let i = 0; i < n; i++) {
    const py = y + 0.02 + (i * (h - 0.18)) / (n - 1);
    part([0.04, -0.03, 0.02, -0.05, 0.05][i % 5], py, 0.05 + (i % 2) * 0.012, w + [0.24, 0.3, 0.2, 0.28][i % 4], 0.15, 0.022, LOOK.plank, [3, -2, 4, -3, 2][i % 5]);
  }
  // a brace nailed corner to corner across them
  const spin = (Math.atan2(h - 0.2, w) * 180) / Math.PI;
  part(0, y + h / 2 - 0.07, 0.095, Math.hypot(w, h - 0.2) + 0.1, 0.14, 0.024, LOOK.plank, spin);
  return parts;
}

/**
 * A room's number on a plate on the hall face of its door's wall, as Port's dorms had: beside the
 * door at eye height on the side the wall leaves room, or over the door where it doesn't. Drawn.
 */
function numberPlate(tag, num, o, side, at, y) {
  const f = o.c + side * (T + 0.002);
  const face = [f, f + side * 0.02].sort((p, q) => p - q);
  const h = 0.2;
  const out = paint(num, {
    at: o.axis === 'x' ? [at, y + 0.04, face[side > 0 ? 1 : 0]] : [face[side > 0 ? 1 : 0], y + 0.04, at],
    out: o.axis === 'x' ? [0, side] : [side, 0],
    cell: 0.024,
    color: LOOK.plateNumber,
    depth: 0.008,
    off: 0.002, // on the plate's face, not floating off it
    fine: true,
  });
  // the plate as wide as its number, and a margin each side
  const k = o.axis === 'x' ? 0 : 2;
  const lo = Math.min(...out.map((n) => n.pos[k] - n.size[k] / 2)), hi = Math.max(...out.map((n) => n.pos[k] + n.size[k] / 2));
  const w = (hi - lo) / 2 + 0.07, mid = (lo + hi) / 2;
  const rect = o.axis === 'x' ? [mid - w, face[0], mid + w, face[1]] : [face[0], mid - w, face[1], mid + w];
  return [{ id: tag, ...drawn(...rect, y, y + h, LOOK.plate) }, ...out.map((n, i) => ({ id: `${tag}-${i + 1}`, ...n }))];
}

/** One block's bones, in its plan frame. */
export function dormBlock(b, { pave = 0 } = {}) {
  const id = `dorms-${b.id}`;
  const n = [];
  const rooms = [];
  const openings = [];
  const storeys = b.floors.length;
  const out = outlineRects(b);
  let stair; // the bay, from the ground floor
  // the timber stairs outside: their frames at the halls' end doors, turned to face out
  const ends = b.endDoors.map((r, i) => {
    const o = lineOf(r);
    const [cx, cz] = o.axis === 'z' ? [o.c, o.at] : [o.at, o.c];
    const [x0, z0, x1, z1] = b.bbox;
    // facing out of the wall it's on; flights run along it toward the block's middle
    const out = o.axis === 'z' ? (Math.abs(cx - x0) < 0.2 ? [-1, 0] : [1, 0]) : Math.abs(cz - z1) < 0.2 ? [0, 1] : [0, -1];
    const toward = b.endToward?.[i] ?? (o.axis === 'z' ? ((z0 + z1) / 2 > cz ? 1 : -1) : (x0 + x1) / 2 > cx ? 1 : -1);
    const along = o.axis === 'z' ? [0, toward] : [toward, 0];
    // the frame's +x is `out`, its +z is `along`: yaw from where +z points, and if that leaves
    // +x pointing in, flip +z (the stair then runs the other way along the wall)
    let yaw = (Math.atan2(along[0], along[1]) * 180) / Math.PI;
    const xw = [Math.cos((yaw * Math.PI) / 180), -Math.sin((yaw * Math.PI) / 180)];
    if (Math.round(xw[0]) !== out[0] || Math.round(xw[1]) !== out[1]) yaw += 180;
    const origin = [cx + out[0] * T, cz + out[1] * T];
    // a run the plan asks for that the flip turned round: the stair is built mirrored along the wall
    const zw = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
    const mirror = b.endToward?.[i] !== undefined && Math.round(zw[0] * along[0] + zw[1] * along[1]) < 0;
    return { o, origin, yaw: r2(yaw), mirror };
  });

  b.floors.forEach((f, k) => {
    const yb = k * STOREY;
    const yt = yb + CEIL;
    // rounded: the plan adds its sizes up (4.8 + 2.4 = 7.1999…), and the wall kit keeps lines apart by exact value
    const laid = layoutFloor(b, f).map((r) => ({ ...r, rect: r.rect.map(r3), doors: r.doors.map((d) => ({ ...d, rect: d.rect.map(r3) })) }));
    const halls = f.halls.map((h) => h.map(r3));
    const spaces = [...laid.map((r) => r.rect), ...halls];
    for (const r of spaces) rooms.push({ r, yb, yt });
    const ops = [];
    const add = (o) => {
      // a broken wall is listed by both its rooms: once is enough
      if (ops.some((p) => p.axis === o.axis && Math.abs(p.c - o.c) < 1e-6 && Math.abs(p.at - o.at) < 1e-6 && p.y === o.y)) return;
      ops.push(o);
      openings.push(o);
    };
    for (const r of laid) {
      for (const d of r.doors) {
        if (d.closed) {
          // a closed room's door, or one boarded at the hall: sealed, its look on the hall side
          n.push(...sealedDoor(`${id}-${k + 1}-${r.num || 'room'}-sealed`, r, d, yb));
          continue;
        }
        const o = lineOf(d.rect);
        if (d.outside) add({ ...o, w: 1.4, y: yb, h: 2.3, door: { color: LOOK.steel, name: `Dorms ${b.id} front door` } });
        else if (r.kind === 'stairwell') add({ ...o, w: r2(o.w - 0.02), y: yb, h: CEIL }); // the bay's whole front
        else if (d.style === 'broken') add({ ...o, w: r2(Math.max(o.w, 1.2)), y: yb, h: 2.0 });
        else if (d.open || d.style === 'missing') add({ ...o, w: r2(Math.max(o.w, 1.0)), y: yb, h: d.open ? 2.4 : 2.1 });
        else
          add({
            ...o,
            w: r2(Math.max(o.w, 0.9)),
            y: yb,
            h: 2.1,
            door: { color: LOOK.wood, name: `Dorms ${r.num || r.name}`, ...(LOCKED && KEYS[r.num] && { key: KEYS[r.num] }) },
          });
      }
      if (r.kind === 'stairwell' && k === 0) stair = r;
    }
    // where two halls meet (the L's corner) they are one hall: no wall between them
    for (const [i, h] of halls.entries())
      for (const g of halls.slice(i + 1)) {
        const [x0, z0, x1, z1] = [Math.max(h[0], g[0]), Math.max(h[1], g[1]), Math.min(h[2], g[2]), Math.min(h[3], g[3])];
        if (x1 - x0 > 0.5 && Math.abs(z1 - z0) < 1e-6) add({ axis: 'x', c: z0, at: r2((x0 + x1) / 2), w: r2(x1 - x0 - 0.24), y: yb, h: CEIL });
        if (z1 - z0 > 0.5 && Math.abs(x1 - x0) < 1e-6) add({ axis: 'z', c: x0, at: r2((z0 + z1) / 2), w: r2(z1 - z0 - 0.24), y: yb, h: CEIL });
      }
    // the halls' end doors, onto the timber stairs (on the ground, out under their landings)
    for (const e of ends) add({ ...e.o, w: 1.2, y: yb, h: 2.2, door: { color: LOOK.steel, name: `Dorms ${b.id} hall end` } });
    // a hall end with no stair: a door on the ground floor only
    if (k === 0) for (const r of b.groundDoors ?? []) add({ ...lineOf(r), w: 1.2, y: yb, h: 2.2, door: { color: LOOK.steel, name: `Dorms ${b.id} side door` } });
    // each numbered room's plate by its door, on the hall side
    for (const r of laid) {
      if (!r.num || r.kind === 'stairwell') continue;
      const d = r.doors[0];
      if (d.outside) continue;
      const o = lineOf(d.rect);
      const rc = o.axis === 'x' ? (r.rect[1] + r.rect[3]) / 2 : (r.rect[0] + r.rect[2]) / 2;
      const side = Math.sign(o.c - rc);
      const [lo, hi] = o.axis === 'x' ? [r.rect[0], r.rect[2]] : [r.rect[1], r.rect[3]];
      const half = Math.max(o.w, d.closed ? 0.9 : o.w) / 2;
      const clear = (at) =>
        at - 0.36 > lo + T &&
        at + 0.36 < hi - T &&
        openings.every((p) => p.axis !== o.axis || Math.abs(p.c - o.c) > 1e-6 || p.y < yb || p.y >= yt || Math.abs(p.at - at) > p.w / 2 + 0.38);
      const at = [o.at + half + 0.45, o.at - half - 0.45].find(clear);
      n.push(...numberPlate(`${id}-${k + 1}-${r.num}-plate`, r.num, o, side, at ?? o.at, at === undefined ? yb + 2.3 : yb + 1.5));
    }

    // Windows: each room's outside walls, one in the widest stretch its openings leave
    for (const r of laid) {
      if (r.kind === 'stairwell') continue;
      const [x0, z0, x1, z1] = r.rect;
      const sides = [
        ['x', z0, x0, x1, (x0 + x1) / 2, z0 - 0.3],
        ['x', z1, x0, x1, (x0 + x1) / 2, z1 + 0.3],
        ['z', x0, z0, z1, x0 - 0.3, (z0 + z1) / 2],
        ['z', x1, z0, z1, x1 + 0.3, (z0 + z1) / 2],
      ];
      for (const [axis, c, a, bb, px, pz] of sides) {
        if (inside(spaces, px, pz)) continue;
        let free = [[a + 0.5, bb - 0.5]];
        const cut = ([s0, s1]) =>
          (free = free.flatMap(([u, v]) => [[u, Math.min(v, s0)], [Math.max(u, s1), v]].filter(([p, q]) => q - p > 0)));
        for (const p of ops) if (p.axis === axis && Math.abs(p.c - c) < 1e-6) cut([p.at - p.w / 2 - 0.4, p.at + p.w / 2 + 0.4]);
        // not behind an outside stair
        for (const e of ends) {
          const fp = placeRect(e.mirror ? [0, -5.4, 2.4, 1.2] : [0, -1.2, 2.4, 5.4], e.origin, e.yaw);
          if (axis === 'x' && fp[1] <= c + 0.2 && fp[3] >= c - 0.2) cut([fp[0], fp[2]]);
          if (axis === 'z' && fp[0] <= c + 0.2 && fp[2] >= c - 0.2) cut([fp[1], fp[3]]);
        }
        const [u, v] = free.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0] ?? [0, 0];
        if (v - u < 1.2) continue;
        const bath = r.kind === 'bath' || r.kind === 'washroom';
        const at = r2((u + v) / 2);
        const w = r2(Math.min(r.closed ? 1.2 : 1.6, v - u - 0.2));
        if (r.closed) {
          // no glass to break in through: solid wall, boarded over outside
          const outSign = Math.sign(axis === 'x' ? pz - c : px - c);
          n.push(...boardedWindow(`${id}-${k + 1}-${r.num || 'room'}-boarded-${axis}${Math.round(c * 10)}`, axis, c, outSign, at, bath ? Math.min(w, 0.8) : w, bath ? yb + 1.8 : yb + 0.9, bath ? 0.5 : 1.3));
          continue;
        }
        openings.push(
          bath
            ? { axis, c, at, w: Math.min(w, 0.8), y: yb + 1.8, h: 0.5, glass: LOOK.glass }
            : { axis, c, at, w, y: yb + 0.9, h: 1.3, glass: LOOK.glass },
        );
      }
    }
  });

  n.push(...roomWalls({ rooms, openings, inside: LOOK.inside, outside: LOOK.outside, floor: LOOK.floor }));

  // The inside stair, in its bay: the bay's front is the side on the hall
  const [sx0, sz0, sx1, sz1] = stair.rect;
  const hallSouth = b.floors[0].halls.some((h) => h[1] >= sz1 - 1e-6 && h[0] < sx1 && h[2] > sx0);
  const [front, yaw, depth, hw] = hallSouth
    ? [[(sx0 + sx1) / 2, sz1 - T], 180, sz1 - sz0 - 2 * T, (sx1 - sx0) / 2 - T]
    : [[(sx0 + sx1) / 2, sz0 + T], 0, sz1 - sz0 - 2 * T, (sx1 - sx0) / 2 - T];
  const u = stairU(`${id}-stair`, hw, depth, storeys);
  n.push(...place(u.nodes, front, yaw));
  const hole = placeRect(u.hole, front, yaw);

  // The slabs between storeys (out to the walls' outside faces), holed over the stair; the roof
  const grown = out.map(([x0, z0, x1, z1]) => [x0 - T, z0 - T, x1 + T, z1 + T]);
  for (let k = 1; k < storeys; k++)
    n.push(...union(grown, [hole], k * STOREY - (STOREY - CEIL), k * STOREY, LOOK.floor).map((s, j) => ided(`${id}-floor-${k + 1}-${j + 1}`, s)));
  const top = (storeys - 1) * STOREY + CEIL;
  n.push(...union(out.map(([x0, z0, x1, z1]) => [x0 - 0.3, z0 - 0.3, x1 + 0.3, z1 + 0.3]), [], top, top + 0.3, LOOK.roof).map((s, j) => ided(`${id}-roof-${j + 1}`, s)));

  // The timber stairs outside
  ends.forEach((e, k) => {
    const parts = stairOut(`${id}-outstair-${k + 1}`, storeys, pave);
    n.push(...place(e.mirror ? parts.map(mirrorZ) : parts, e.origin, e.yaw));
  });
  return n;
}

/** Both blocks' footprints, stairs outside included, in each block's plan frame. */
/** The top of a block's flat roof slab, in its frame. */
export const dormRoofTop = (b) => (b.floors.length - 1) * STOREY + CEIL + 0.3;

export function dormFootprints(b) {
  return outlineRects(b);
}

export const DORM_BLOCKS = BLOCKS;
