// The Port's Fuel Depot (roadmap PT-8), used by gen-port.mjs. The Container Yard is
// scripts/port-container-yard.mjs. Purpose and rules: docs/features/maps/port.md → Fuel Depot.
//
// Map coordinates, laid out round the image's six tanks; gen-port.mjs moves it whole.
// Three levels, each with its own way up, and every one a real tank farm's part:
// - Ground: the bund, an eye-height wall round the tanks with gaps and a stile; the aisle
//   between the rows under the pipe rack, broken by the meter house and the pump house.
// - Middle (3.2 m, a free drop): the pipe rack's walkway, the pump house roof with its
//   control room, the loading platform, and the burnt tank's torn rim; the AI reaches it by
//   the rack's west stair, the pump house stair, the burnt tank's fallen roof and the
//   loading platform's stair.
// - High (11 m): tanks 5 and 6, linked by a gauger's bridge, each with its stair wrapped
//   round its shell, so either is a way down. The other tanks are out of reach.
// Fire monitor towers on the south side are low perches only players reach (ladders).
//
// Loot: scripts/port-loot.mjs.
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { depotPerimeter } from './port-depot-perimeter.mjs';
import { pumpHouse } from './port-pumphouse.mjs';

const ided = (id, node) => ({ id, ...node });
const DEG = Math.PI / 180;
const r2 = (n) => Math.round(n * 100) / 100;
/** A color's darker shade. */
function darker(hex, f = 0.75) {
  const v = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((sh) => Math.round(((v >> sh) & 255) * f));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
/** The point r from (cx, cz) at angle a (degrees, 0° +x, 90° +z). */
const polar = (cx, cz, r, a) => [cx + r * Math.cos(a * DEG), cz + r * Math.sin(a * DEG)];
/** The yaw (degrees) turning local +z onto (dx, dz). */
const yawTo = (dx, dz) => r2(Math.atan2(dx, dz) / DEG);
/** A bar from a to b ([x, z]) at height y, h tall and w thick, turned along it. */
function bar(id, a, b, y, h, w, color, extra = {}) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  return {
    type: 'box',
    id,
    pos: [r2((a[0] + b[0]) / 2), r2(y), r2((a[1] + b[1]) / 2)],
    size: [w, r2(h), r2(Math.hypot(dx, dz))],
    yaw: yawTo(dx, dz),
    color,
    ...extra,
  };
}
/** A rail's posts from a to b, at most 1.5 m apart, stopping short of its ends; drawn only. */
function railPosts(id, a, b, y, color) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const gaps = Math.max(1, Math.ceil((len - 0.06) / 1.5));
  return Array.from({ length: gaps + 1 }, (_, k) => {
    const t = (0.03 + (k / gaps) * (len - 0.06)) / len;
    const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return {
      ...drawn(x - 0.03, z - 0.03, x + 0.03, z + 0.03, y, y + 0.95, color),
      id: `${id}-upright-${k + 1}`,
      yaw: yawTo(b[0] - a[0], b[1] - a[1]),
    };
  });
}
/** A rail's top, middle and toe board from a to b on a floor at y (they collide), on posts. */
const rail = (id, a, b, y, color) => [
  bar(`${id}-top`, a, b, y + 0.95, 0.06, 0.06, color),
  bar(`${id}-mid`, a, b, y + 0.48, 0.05, 0.05, color),
  bar(`${id}-toe`, a, b, y, 0.12, 0.04, color),
  ...railPosts(id, a, b, y, color),
];
/** Where rails meet at a corner, one post: a rail's post within 0.25 m of another is dropped. */
function onePostACorner(nodes) {
  const posts = nodes.filter((n) => /^pump-roof-post-/.test(n.id ?? ''));
  return nodes.filter((n) => {
    if (!/-upright-\d+$/.test(n.id ?? '')) return true;
    const near = posts.some(
      (p) =>
        Math.abs(p.pos[1] - n.pos[1]) < 0.5 &&
        Math.hypot(p.pos[0] - n.pos[0], p.pos[2] - n.pos[2]) < 0.25,
    );
    if (!near) posts.push(n);
    return !near;
  });
}

/**
 * The fuel depot in map coordinates.
 * @param {{ C: Record<string, any>, tanks: [number, number][], R: number }} o the tanks'
 *   middles in the map and their radius
 */
export function fuelDepot({ C, tanks, R }) {
  const n = [];
  const steel = C.fence;
  const roof = darker(C.tank, 0.85);
  const burnt = '#4e4943';
  const grate = '#4a4d50';
  const TOP = 11.1; // where you stand on a tank's roof
  const DECK = 3.2; // the middle level: under 3.3 m, so every open edge is a free drop
  const BURNT = 3; // tank 4 burned out
  const CLIMB = [4, 5]; // tanks 5 and 6: the stairs and the bridge
  // How far in the stair's top run and the bridge reach: R is the shell's corners, its
  // sixteen flat sides stand at R cos 11.25°, so stopping at R left a slit up to 13 cm wide
  // onto the drop (map-voids.mjs); this is a little inside the flat sides.
  const RIM = R * Math.cos((11.25 * Math.PI) / 180) - 0.05;

  // ---------------------------------------------------------------- the tanks
  // `fuel-storage-tank`: drawn over round solids, its low cone roof one you can stand on.
  // Each turned so its foam line climbs the side away from the aisle and the stairs.
  tanks.forEach(([x, z], k) => {
    if (k === BURNT) return;
    const fa = [250, 250, 250, 0, 70, 250][k];
    n.push(
      prefab('fuel-storage-tank', x, z, {
        id: `tank-${k + 1}`,
        yaw: yawTo(Math.cos(fa * DEG), Math.sin(fa * DEG)),
        ...(k === 2 ? { landmark: true } : {}),
      }),
    );
  });

  // ---------------------------------------------------------------- the burnt tank (4)
  // Its fire is the depot's story: the shell torn down to a ragged rim, lowest on the aisle
  // side where the fallen roof leans up to it, and split open at the foot on the south-west.
  // Inside, a ring of steel with the roof's plates heaped up one side and its center column
  // lying across the floor. The rim meets the rack's walkway by a gangway.
  {
    const [x, z] = tanks[BURNT];
    // panel heights by angle (0° east, 90° south): the breach at 112.5–135°, the gangway at 270°
    const HT = {
      0: 10.2,
      22.5: 11,
      45: 11,
      67.5: 11,
      90: 10.6,
      112.5: 0.3,
      135: 0.3,
      157.5: 7.4,
      180: 5.4,
      202.5: 8.6,
      225: 6.2,
      247.5: 7.2,
      270: 3,
      292.5: 5.6,
      315: 8.8,
      337.5: 6.4,
    };
    const ap = R * Math.cos(11.25 * DEG) - 0.075; // the panels' middle, inside the drawn line
    for (const [a, h] of Object.entries(HT)) {
      const [px, pz] = polar(x, z, ap, +a);
      n.push({
        type: 'box',
        id: `burnt-shell-${String(a).replace('.', '-')}`,
        pos: [r2(px), 0, r2(pz)],
        size: [2.75, h, 0.15],
        yaw: yawTo(Math.cos(a * DEG), Math.sin(a * DEG)),
        color: burnt,
      });
    }
    // plates curled in at the torn top, out of reach
    for (const a of [0, 202.5, 315, 157.5, 247.5]) {
      const [px, pz] = polar(x, z, ap - 0.6, a);
      n.push({
        type: 'box',
        id: `burnt-curl-${String(a).replace('.', '-')}`,
        pos: [r2(px), r2(HT[a] - 0.35), r2(pz)],
        size: [1.7, 1.1, 0.08],
        yaw: yawTo(Math.cos(a * DEG), Math.sin(a * DEG)),
        pitch: -38,
        color: '#5d4636',
        collide: false,
      });
    }
    n.push({
      type: 'cylinder',
      id: 'burnt-scorch',
      pos: [x, 0.035, z],
      radius: R - 0.3,
      height: 0.015,
      sides: 16,
      color: '#2f2c29',
      collide: false,
    });
    // The fallen roof: a heap rising north to the rim at the deck's height (it collides as
    // stairs; the plates lie on it, drawn), the AI's way up from inside.
    const z0 = z - 6.5; // its top, inside the torn panel
    const run = 8;
    n.push({
      type: 'stairs',
      id: 'burnt-roof-heap',
      color: '#3a3633',
      pos: [x, 0, r2(z0 + run / 2)],
      yaw: 180,
      size: [3.4, DECK, run],
    });
    [
      [0.17, 2, 1.5],
      [0.5, -3, -2],
      [0.83, 1, 1],
    ].forEach(([s, dp, rl], k) =>
      n.push({
        type: 'box',
        id: `burnt-roof-plate-${k + 1}`,
        pos: [r2(x + (k - 1) * 0.12), r2(DECK * s + 0.04), r2(z0 + run - run * s)],
        size: [3.5, 0.08, 2.95],
        pitch: r2(Math.atan2(DECK, run) / DEG + dp),
        roll: rl,
        color: '#5b524a',
        collide: false,
      }),
    );
    // its center column, fallen across the floor: low cover
    n.push({
      type: 'cylinder',
      id: 'burnt-column',
      pos: [x + 0.5, 0.25 - 2.8, z + 3.6],
      radius: 0.22,
      height: 5.6,
      sides: 8,
      roll: 90,
      yaw: 12,
      color: '#3f3a36',
    });
    // roof plates thrown down round the inside wall, flat (drawn)
    for (const [k, a, w] of [
      [1, 340, 2.2],
      [2, 200, 1.8],
    ]) {
      const [px, pz] = polar(x, z, R - 1.9, a);
      n.push({
        ...drawn(px - w / 2, pz - 0.7, px + w / 2, pz + 0.7, 0.05, 0.11, roof),
        id: `burnt-plate-${k}`,
        yaw: a,
      });
    }
  }

  // ---------------------------------------------------------------- the bund
  // An eye-height wall round the tanks (1.8 m: past a jump's reach, so not vaulted), so the ways in mean something:
  // gaps north by the office, south, west and east, a stile on the north side, and the
  // walkway over the east wall to the loading platform.
  const B = [297, 78.5, 352, 133.5];
  const t = 0.3;
  // (its walls are built with the boundary's: scripts/port-depot-perimeter.mjs)
  // the north stile: steps up each side and a grating over the wall
  {
    const sx = 305;
    const st = 2.05;
    n.push({
      type: 'stairs',
      id: 'stile-in',
      color: steel,
      pos: [sx, 0, B[1] + t + 0.3 + 1.3],
      yaw: 180,
      size: [0.9, st, 2.6],
    });
    n.push({
      type: 'stairs',
      id: 'stile-out',
      color: steel,
      pos: [sx, 0, B[1] - 0.3 - 1.3],
      size: [0.9, st, 2.6],
    });
    n.push(
      ided('stile-top', box(sx - 0.45, B[1] - 0.3, sx + 0.45, B[1] + t + 0.3, st - 0.1, st, grate)),
    );
    for (const [s, dx] of [
      ['w', -0.48],
      ['e', 0.48],
    ]) {
      n.push(
        ided(
          `stile-rail-${s}-out`,
          along([sx + dx, 0.95, B[1] - 2.9], [sx + dx, st + 0.95, B[1] - 0.3], 0.04, 0.04, C.crane),
        ),
      );
      n.push(
        ided(
          `stile-rail-${s}-in`,
          along(
            [sx + dx, st + 0.95, B[1] + t + 0.3],
            [sx + dx, 0.95, B[1] + t + 2.9],
            0.04,
            0.04,
            C.crane,
          ),
        ),
      );
      n.push(
        ided(
          `stile-rail-${s}-top`,
          drawn(
            sx + dx - 0.02,
            B[1] - 0.3,
            sx + dx + 0.02,
            B[1] + t + 0.3,
            st + 0.91,
            st + 0.95,
            C.crane,
          ),
        ),
      );
    }
  }

  // ---------------------------------------------------------------- the pipe rack
  // Down the aisle between the rows on steel bents: the lines on its north half, a railed
  // walkway on its south half at the deck's height. It's broken by the pump house, whose roof
  // it crosses, and carries on over the east wall to the loading platform. Its west end is a
  // stair down along the rack, short of the bund's west lane: from up there that lane is a
  // line to the North extraction, and tank 1 hides the walkway east of it. Under the rack the
  // ground is three lanes (either side and beneath), cut by the meter house.
  const RZ = [101.5, 104.1]; // the bents' post lines
  const WZ = [102.8, 104.15]; // the walkway
  const PH = [323, 98, 337, 109]; // the pump house
  const WX = 305; // the walkway's west end, the stair's top
  const RX = [
    [WX, PH[0] - 0.1],
    [PH[2] + 0.1, 352.6],
  ];
  for (const [k, x] of [300, 306.5, 313, 320.5, 341, 346.5, 350.8].entries()) {
    for (const [s, zc] of [
      ['n', RZ[0]],
      ['s', RZ[1] - 0.05],
    ])
      n.push(
        ided(
          `rack-post-${k + 1}-${s}`,
          box(x - 0.12, zc - 0.12, x + 0.12, zc + 0.12, 0, 2.95, steel),
        ),
      );
    n.push(
      ided(`rack-beam-${k + 1}`, box(x - 0.1, RZ[0] - 0.15, x + 0.1, WZ[1], 2.95, 3.08, steel)),
    );
  }
  RX.forEach(([x0, x1], k) => {
    const s = k ? 'e' : 'w';
    n.push(ided(`rack-walkway-${s}`, box(x0, WZ[0], x1, WZ[1], 3.08, DECK, grate)));
    const p0 = k ? x0 : 297.5; // the lines run on to the bund
    for (const [p, zc] of [
      [1, 101.75],
      [2, 102.15],
      [3, 102.55],
    ])
      n.push({
        type: 'cylinder',
        id: `rack-line-${s}-${p}`,
        pos: [r2((p0 + x1) / 2), r2(3.25 - (x1 - p0) / 2), zc],
        roll: 90,
        radius: 0.17,
        height: r2(x1 - p0),
        sides: 8,
        color: k ? steel : '#6b6f73',
      });
    // the rail between the walkway and the lines
    n.push(...rail(`rack-rail-${s}-n`, [x0, WZ[0] + 0.03], [x1, WZ[0] + 0.03], DECK, C.crane));
  });
  // the lines turn down into the pump house walls
  for (const [s, x] of [
    ['w', PH[0] - 0.3],
    ['e', PH[2] + 0.3],
  ])
    for (const [p, zc] of [
      [1, 101.75],
      [2, 102.15],
      [3, 102.55],
    ])
      n.push({
        type: 'cylinder',
        id: `rack-drop-${s}-${p}`,
        pos: [x, 1.4, zc],
        radius: 0.17,
        height: 1.85,
        sides: 8,
        color: steel,
      });
  // the walkway's south rail, with the burnt tank's gangway and two drop gaps
  const tx = tanks[BURNT][0];
  for (const [k, x0, x1] of [
    [1, WX, tx - 0.6],
    [2, tx + 0.6, 313.4],
    [3, 314.8, PH[0] - 0.1],
    [4, PH[2] + 0.1, 344],
    [5, 345.4, 352.6],
  ])
    n.push(...rail(`rack-rail-s-${k}`, [x0, WZ[1] - 0.03], [x1, WZ[1] - 0.03], DECK, C.crane));
  // the west stair, down along the rack's south half to the aisle by the bund, railed
  n.push({
    type: 'stairs',
    id: 'rack-stair-w',
    color: steel,
    pos: [r2(WX - 2.25), 0, r2((WZ[0] + WZ[1]) / 2)],
    yaw: 90,
    size: [r2(WZ[1] - WZ[0]), DECK, 4.5],
    thickness: 0.25,
  });
  for (const [sd, z] of [
    ['n', WZ[0] + 0.03],
    ['s', WZ[1] - 0.03],
  ])
    n.push(
      ided(
        `rack-stair-w-rail-${sd}`,
        along([WX - 4.5, 0.95, z], [WX, DECK + 0.95, z], 0.04, 0.05, C.crane, { collide: true }),
      ),
    );
  // the gangway onto the burnt tank's rim, railed both sides
  {
    const z1 = tanks[BURNT][1] - 6.5;
    n.push(ided('burnt-gangway', box(tx - 0.55, WZ[1], tx + 0.55, z1, 3.08, DECK, grate)));
    for (const [s, x] of [
      ['w', tx - 0.57],
      ['e', tx + 0.57],
    ]) {
      n.push(
        bar(`burnt-gangway-rail-${s}-top`, [x, WZ[1]], [x, z1], DECK + 0.95, 0.06, 0.04, C.crane),
      );
      n.push(
        bar(`burnt-gangway-rail-${s}-mid`, [x, WZ[1]], [x, z1], DECK + 0.48, 0.05, 0.04, C.crane),
      );
    }
  }

  // the meter house under the rack, where the lanes between the tanks cross the aisle
  n.push(prefab('meter-house', 317.2, 102.75, { id: 'meter-house', yaw: -90 }));

  // the tanks' outlet lines along the ground to the rack and the pump house, on sleepers
  // (a step high, so the AI walks over them), each with its valve at the shell
  const feed = (k, z1, riser) => {
    const [x, z] = tanks[k];
    const z0 = z1 < z ? z - R : z + R;
    const [a, b] = [Math.min(z0, z1), Math.max(z0, z1)];
    n.push({
      type: 'cylinder',
      id: `feed-${k + 1}`,
      pos: [x, r2(0.2 - (b - a) / 2), r2((a + b) / 2)],
      pitch: 90,
      radius: 0.15,
      height: r2(b - a),
      sides: 8,
      color: steel,
    });
    n.push(
      ided(
        `feed-${k + 1}-valve`,
        drawn(
          x - 0.2,
          z0 + (z1 < z ? -0.75 : 0.45),
          x + 0.2,
          z0 + (z1 < z ? -0.45 : 0.75),
          0.05,
          0.55,
          C.crane,
        ),
      ),
    );
    if (riser)
      n.push({
        type: 'cylinder',
        id: `feed-${k + 1}-riser`,
        pos: [x, 0.05, z1],
        radius: 0.15,
        height: 3.03,
        sides: 8,
        color: steel,
      });
  };
  feed(0, 101.75, true);
  feed(1, PH[1] - 0.2, false);
  feed(2, 101.75, true);
  feed(4, PH[3] + 0.2, false);
  feed(5, 102.45, true);

  // ---------------------------------------------------------------- the pump house
  // Straddles the aisle, so the aisle's line ends at its walls; its roof is the walkway's
  // landing (scripts/port-pumphouse.mjs).
  n.push(...pumpHouse({ C, PH, DECK, WZ, LZ: [101.75, 102.15, 102.55], rail }));

  // ---------------------------------------------------------------- the high tanks (5, 6)
  // Each shell has a spiral stair wound round it, as a real tank's is: one tread at a time,
  // each turned to face out from the shell, at one steady pitch from the ground to a flat run
  // at the top that opens onto the roof. Stringers and handrails run unbroken on both sides,
  // chords of the spiral meeting at shared points. The AI climbs it. A railed roof, and the
  // gauger's bridge between the two: either stair is a way down, so the roofs aren't a trap.
  // The north row stands between them and the North extraction.
  const entries = { 4: [0], 5: [180] };
  const tankStair = (k, a0, dir) => {
    const [cx, cz] = tanks[k];
    const id = `tank-${k + 1}-stair`;
    const RC = R + 0.85; // the treads' middle line
    const HW = 0.75; // half the stair's width: wide enough for the AI's grid round the curve
    const steps = Math.round(TOP / 0.25);
    const rise = TOP / steps;
    const dA = 0.46 / RC / DEG; // the angle one tread turns: a gentle pitch, so the AI climbs it
    const FLAT = 4; // treads in the flat run at the top
    const ang = (t) => a0 + dir * t * dA; // t in treads from the foot
    const tread = (j, t, y, r0 = RC - HW, r1 = RC + HW) => {
      const a = ang(t);
      const [x, z] = polar(cx, cz, (r0 + r1) / 2, a);
      n.push({
        type: 'box',
        id: `${id}-tread-${j}`,
        pos: [r2(x), r2(y - 0.06), r2(z)],
        size: [0.48, 0.06, r2(r1 - r0)],
        yaw: yawTo(Math.cos(a * DEG), Math.sin(a * DEG)),
        color: grate,
      });
    };
    for (let j = 1; j <= steps; j++) tread(j, j - 0.5, j * rise);
    // the flat run onto the roof, reaching in to the rim
    for (let j = 1; j <= FLAT; j++) tread(steps + j, steps + j - 0.5, TOP, RIM, RC + HW);
    const end = steps + FLAT; // the stair's far end, in treads
    // the spiral's line at radius r and height dy over the treads, every four treads
    const at = (t, r, dy) => {
      const [x, z] = polar(cx, cz, r, ang(t));
      return [x, Math.min(t, steps) * rise + dy, z];
    };
    const knots = [];
    for (let t = 0; t < end; t += 4) knots.push(t);
    knots.push(end);
    const chain = (name, r, dy, t1, extra) => {
      const ks = knots.filter((t) => t <= t1);
      for (let i = 1; i < ks.length; i++)
        n.push(
          ided(
            `${id}-${name}-${i}`,
            along(at(ks[i - 1], r, dy), at(ks[i], r, dy), 0.05, 0.05, extra.color, extra),
          ),
        );
    };
    for (const [side, r] of [
      ['out', RC + HW + 0.02],
      ['in', RC - HW - 0.02],
    ]) {
      // the inner rail stops where the flat run opens onto the roof
      const t1 = side === 'in' ? steps : end;
      chain(`${side}-top`, r, 0.95, t1, { color: C.crane, collide: true });
      chain(`${side}-mid`, r, 0.48, t1, { color: C.crane, collide: true });
      chain(`${side}-stringer`, r, -0.14, Math.min(t1, steps), { color: steel, collide: false });
      for (const t of knots.filter((u) => u <= t1 && u > 0)) {
        const [x, y, z] = at(t, r, 0);
        n.push(
          ided(
            `${id}-${side}-post-${t}`,
            drawn(x - 0.025, z - 0.025, x + 0.025, z + 0.025, y, y + 0.95, C.crane),
          ),
        );
      }
    }
    // the far end of the flat run, closed
    {
      const a = ang(end);
      const [p0, p1] = [polar(cx, cz, R + 0.05, a), polar(cx, cz, RC + HW + 0.02, a)];
      n.push(...rail(`${id}-end-rail`, p0, p1, TOP, C.crane));
    }
    // brackets back to the shell under the inner stringer
    for (let t = 6; t < steps; t += 8) {
      const a = ang(t);
      const [x, z] = polar(cx, cz, R + 0.09, a);
      const y = Math.min(t, steps) * rise - 0.2;
      n.push({
        ...drawn(x - 0.1, z - 0.06, x + 0.1, z + 0.06, y - 0.25, y, steel),
        id: `${id}-bracket-${t}`,
        yaw: yawTo(Math.cos(a * DEG), Math.sin(a * DEG)),
      });
    }
    entries[k].push(((ang(steps + FLAT / 2) % 360) + 360) % 360);
  };
  tankStair(4, 150, 1);
  tankStair(5, 10, 1);
  // the roofs' rails, open where a stair or the bridge comes on
  for (const k of CLIMB) {
    const [cx, cz] = tanks[k];
    const rr = R - 0.15;
    // a bar per sixteenth of the rim, cut back to the deck's width where one comes on
    const w = 4.4; // half the flat run's turn, less a little: the rail meets its ends
    for (let j = 0; j < 16; j++) {
      let arcs = [[j * 22.5 - 11.25, j * 22.5 + 11.25]];
      for (const e of entries[k])
        for (const c of [e - 360, e, e + 360])
          arcs = arcs.flatMap(([a0, a1]) =>
            c + w <= a0 || c - w >= a1
              ? [[a0, a1]]
              : [
                  [a0, c - w],
                  [c + w, a1],
                ].filter(([b0, b1]) => b1 - b0 > 1),
          );
      arcs.forEach(([a0, a1], q) =>
        n.push(
          ...rail(
            `tank-${k + 1}-roof-rail-${j + 1}${arcs.length > 1 ? `-${q + 1}` : ''}`,
            polar(cx, cz, rr, a0),
            polar(cx, cz, rr, a1),
            TOP,
            C.crane,
          ),
        ),
      );
    }
    n.push({
      type: 'cylinder',
      id: `tank-${k + 1}-hatch`,
      pos: [cx + 2.2, 11.3, cz],
      radius: 0.35,
      height: 0.45,
      sides: 8,
      color: steel,
    });
  }
  // the gauger's bridge
  {
    const z = tanks[4][1];
    const xa = tanks[4][0] + RIM;
    const xb = tanks[5][0] - RIM;
    n.push(ided('tank-bridge', box(xa, z - 0.6, xb, z + 0.6, TOP - 0.12, TOP, grate)));
    for (const [s, dz] of [
      ['n', -0.62],
      ['s', 0.62],
    ])
      n.push(...rail(`tank-bridge-rail-${s}`, [xa, z + dz], [xb, z + dz], TOP, C.crane));
  }

  // ---------------------------------------------------------------- the loading lane
  // The canopy on columns, a tanker under it, the raised platform along its west side with
  // its stair at the south end; the rack's walkway comes onto it over the bund.
  const LX = [353.6, 362.4];
  const LZ = [95, 125];
  for (let k = 0; k <= 4; k++) {
    const z = LZ[0] + (k * (LZ[1] - LZ[0])) / 4;
    n.push(
      ided(`loading-column-e-${k + 1}`, box(LX[1] - 0.4, z - 0.2, LX[1], z + 0.2, 0, 6, steel)),
    );
  }
  n.push(
    ided('loading-canopy', box(352.4, LZ[0] - 0.5, LX[1] + 0.2, LZ[1] + 0.5, 6, 6.3, C.offices)),
  );
  const PX = [352.6, 355];
  const PZ = [97, 124];
  n.push(ided('loading-platform', box(PX[0], PZ[0], PX[1], PZ[1], DECK - 0.2, DECK, C.deck)));
  for (let k = 0; k <= 3; k++) {
    const z = PZ[0] + 0.3 + (k * (PZ[1] - PZ[0] - 0.6)) / 3;
    n.push(
      ided(
        `loading-platform-post-${k + 1}`,
        box(PX[0] + 0.1, z - 0.15, PX[0] + 0.4, z + 0.15, 0, DECK - 0.2, steel),
      ),
    );
  }
  n.push(
    ided(
      'loading-platform-rail-w-1',
      box(PX[0], PZ[0], PX[0] + 0.1, WZ[0] - 0.1, DECK, DECK + 1.1, C.crane),
    ),
  );
  n.push(
    ided(
      'loading-platform-rail-w-2',
      box(PX[0], WZ[1] + 0.1, PX[0] + 0.1, PZ[1], DECK, DECK + 1.1, C.crane),
    ),
  );
  n.push(
    ided(
      'loading-platform-rail-n',
      box(PX[0] + 0.1, PZ[0], PX[1], PZ[0] + 0.1, DECK, DECK + 1.1, C.crane),
    ),
  );
  n.push({
    type: 'stairs',
    id: 'loading-platform-stairs',
    color: steel,
    pos: [(PX[0] + PX[1]) / 2, 0, PZ[1] + 3.25],
    yaw: 180,
    size: [PX[1] - PX[0], DECK, 6.5],
  });
  // loading arms on the platform's edge: one down on the tanker's hatch, one swung clear
  for (const [k, z, yaw] of [
    [1, 106, 90],
    [2, 116, 20],
  ])
    n.push(prefab('loading-arm', 354.75, z, { id: `loading-arm-${k}`, yaw }, DECK));
  // a tanker: a container truck's chassis with a tank on its deck
  const tanker = (name, id, pos, yaw) => ({
    type: 'group',
    name,
    pos,
    ...(yaw ? { yaw } : {}),
    nodes: [
      prefab('container-truck', 0, 0, { id: `${id}-truck` }),
      {
        type: 'cylinder',
        id: `${id}-tank`,
        pos: [0, 2.55 - 4, 0],
        pitch: 90,
        radius: 1.25,
        height: 8,
        sides: 12,
        color: C.tank,
      },
      // the filling hatches along its top
      ...[-2, 0, 2].map((z, k) => ({
        type: 'cylinder',
        id: `${id}-hatch-${k + 1}`,
        pos: [0, 3.7, z],
        radius: 0.3,
        height: 0.22,
        sides: 8,
        color: steel,
        collide: false,
      })),
    ],
  });
  n.push(tanker('Tanker', 'tanker', [358, 0, 108]));
  n.push(prefab('fuel-pump', 356.4, 121, { id: 'loading-pump', yaw: 90 }));
  // the lane's switchgear at its north end, across the line along the bund's east face
  n.push(prefab('switchgear-cabinet', 353.8, 93.6, { id: 'loading-switchgear', yaw: 90 }));

  // ---------------------------------------------------------------- outside the bund
  // The fuel office (the image's white roof north of the tanks): one room.
  const O = [316.8, 61.2, 329.85, 66.6];
  n.push(
    ...roomWalls({
      floor: '#9a958a',
      rooms: [{ r: O, yb: 0, yt: 3.2 }],
      openings: [
        {
          axis: 'x',
          c: O[3],
          at: 320,
          w: 1.2,
          y: 0,
          h: 2.2,
          door: { color: steel, name: 'Fuel office' },
        },
        { axis: 'x', c: O[3], at: 326, w: 3, y: 1, h: 1.2, glass: C['ship-glass'] },
        { axis: 'x', c: O[1], at: 323.3, w: 4, y: 1, h: 1.2, glass: C['ship-glass'] },
      ],
      inside: C.offices,
      outside: C.offices,
    }),
  );
  n.push(
    ided(
      'fuel-office-roof',
      box(O[0] - 0.2, O[1] - 0.2, O[2] + 0.2, O[3] + 0.2, 3.2, 3.45, C.offices),
    ),
  );
  n.push(prefab('metal-desk', 325, 62.4, { id: 'fuel-office-desk' }));
  n.push(prefab('filing-cabinet', 317.6, 63, { id: 'fuel-office-files', yaw: 90 }));
  // The north strip between the office and the bund: the fire plant by the stile, and a
  // tanker waiting its turn for the loading lane, so the strip has no line along it.
  // The fire water tank and the foam skid at its outlet: the depot's fire plant, standing
  // where the lines from the high tanks through the gap between tanks 1 and 2 would run
  // on to the North extraction.
  n.push(prefab('fire-water-tank', 310.5, 71, { id: 'fire-water-tank', yaw: 180 }));
  n.push(prefab('foam-skid', 301.6, 71.5, { id: 'foam-skid' }));
  n.push(tanker('Waiting tanker', 'waiting-tanker', [342, 0, 76], 90));
  // Fire monitor towers on the south side, aimed at the high tanks: low perches only
  // players reach (ladders at their backs), counter to anyone on the tanks' stairs. The
  // tanks stand between them and the North extraction.
  for (const [k, x, z, aim] of [
    [1, 312.5, 129, 4],
    [2, 359.6, 131.6, 5],
  ]) {
    const [ax, az] = tanks[aim];
    const yaw = yawTo(ax - x, az - z);
    n.push(prefab('fire-monitor-tower', x, z, { id: `monitor-tower-${k}`, yaw }));
    const s = Math.sin(yaw * DEG);
    const c = Math.cos(yaw * DEG);
    n.push({
      type: 'ladder',
      id: `monitor-tower-${k}-ladder`,
      pos: [r2(x - 0.8 * s), 0, r2(z - 0.8 * c)],
      yaw: r2(yaw + 180),
      height: 3,
      color: steel,
    });
  }

  // ---------------------------------------------------------------- the perimeter
  // A closed site: the yard wall, palisade, gates and gatehouse (scripts/port-depot-perimeter.mjs).
  n.push(...depotPerimeter({ C, F: { N: 59.3, S: 133.35, W: 297.15, E: 363.15 }, B }));
  return onePostACorner(n);
}
