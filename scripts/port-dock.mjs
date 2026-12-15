// The Port's slipway and tower crane (the user's calls), used by gen-port.mjs.
//
// - The slipway (map coordinates; part of the Shipyard Workshop, where the image's paint shop
//   and quay store stood, the user's call; it replaced the dry dock): a ship being built on an
//   inclined slip that runs due east from the quay by the workshop's bay down into the sea, so
//   the blocks built in the hall end up here. The slip is a concrete slope in a trench of
//   terrain holes, its side walls never more than a safe drop; its lower third is under the
//   sea, so a swimmer walks out up it. The ship stands level on keel and bilge blocks, so you
//   walk under her where the slip has fallen away, between the block rows.
//   - The bow, up the slip, is finished and painted: built of solid steps under drawn plating,
//     so there's no hollow inside it, and its forecastle is out of reach.
//   - The midbody is plated, with three levels: the hold, the tween deck and the main deck,
//     joined by stairs inside (the AI's way through her) and a hatch in the main deck you drop
//     through onto the tween deck.
//   - The stern, out over the water, is open ring frames: the decks stop short in turn, each
//     drop within the limit; the hold's open sides and end are railed (it's a long fall to the
//     slip under the sea there).
//   - Staging along her sides: at 3.3 m both sides, at 6.6 m on the north, each a 0.4 m step
//     from a deck inside her through a gap in her plating; scaffold stairs up from the quays,
//     a stair from one level to the next. The lower staging's outer edges have drop gaps; the
//     upper one is railed all round.
//   - A goliath crane on rails along both quays straddles her stern, lowering a block onto it;
//     its girder and load are out of reach, its legs and sills solid.
//   - Detailed like a ship, not a box: antifouling red and a boot-top on the bow, anchors in
//     their hawse pockets, the forecastle's rail, windlass and foremast, strake seams and a fresh
//     weld on the primer, the bridge's windows and wings, a radar mast, vents and bollards, a
//     welders' duct over her side. All drawn but the vents' stems, the bollards and the duct's fan.
//   - Its aprons are its working ground, with no hull blocks on them (the user's call: blocks
//     stay in the hall): the head apron (between the workshop and the slip) has her rudder
//     coming out on the transporter; her propeller, anchors and cable waiting, plate, a
//     container, staggered so no line crosses them.
// - The tower crane (its own frame, by the storage sheds where the image has a big yellow
//   lattice crane): a lattice mast on a ballasted footing, the jib out over the yard, the
//   counter-jib's weights, the cab. Not climbable (the user's call): no ladder, the mast's
//   lattice drawn only; its posts and the footing's ballast are the solid parts.
//
// Loot: scripts/port-loot.mjs.
import { paint } from './mapkit/lettering.mjs';
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const r2 = (v) => Math.round(v * 100) / 100;
/**
 * A guard rail along x (or z) from a to b at c, standing on y: a top rail, a mid rail and a toe
 * board, solid; the gaps between them are too small to pass and you see and shoot through.
 */
function guardRail(id, a, b, c, alongX, y, color) {
  return [
    [1.0, 1.05, 0.03],
    [0.5, 0.55, 0.03],
    [0, 0.15, 0.015],
  ].map(([y0, y1, t], k) =>
    ided(
      `${id}-${k + 1}`,
      alongX
        ? box(a, c - t, b, c + t, y + y0, y + y1, color)
        : box(c - t, a, c + t, b, y + y0, y + y1, color),
    ),
  );
}

/**
 * The slip, in the slipway's own frame (the map's, less SLIP_DX in x): a trench x0 to the quay's
 * edge (`coast`), z0 to z1 (terrain holes), its floor falling `fall` per meter east from 0 at
 * x0; the slope runs on under the sea to x1. Its deep end stays a safe drop from the quay.
 */
export const SLIP = { x0: 516, coast: 572, x1: 590, z0: 206, z1: 222, fall: 0.055 };
/**
 * How far east of its frame the slipway stands in the map (the user's call: out into the bay,
 * clear of the workshop, on quay built out for it: gen-port.mjs's RECLAIM).
 */
export const SLIP_DX = 22;
/** The slip's floor at x. */
export const slipFloor = (x) => -SLIP.fall * (x - SLIP.x0);
/** The top of the floor's step under x: 1 m steps on land, 2 m under the sea, each at its lower end. */
const stepTop = (x) =>
  r2(
    slipFloor(
      x < SLIP.coast ? Math.floor(x) + 1 : SLIP.coast + 2 * Math.floor((x - SLIP.coast) / 2) + 2,
    ),
  );

// The ship, in the map: bow (up the slip) at x BOW, stern at STERN, her sides at z S0 and S1.
const BOW = 520;
const MID0 = 529; // the bow's aft face, where the plated midbody starts
const MID1 = 557; // where the plating stops and the open frames start
const STERN = 571;
const [S0, S1] = [208.5, 219.5];
const T = 0.15; // her plating
const KEEL = 1.0; // her bottom's underside
const HOLD = 1.25; // the hold's floor
const TWEEN = 3.7; // the tween deck's top
const MAIN = 6.95; // the main deck's top: 3.25 m over the tween deck, its drops inside the limit
const BULWARK = 8.0;
const FOC = 8.8; // the forecastle's top: out of reach from the main deck
const STAGE_A = 3.3;
const STAGE_B = 6.6;
const WATERLINE = 3.0; // where her bow's paint turns from antifouling red to the hull's

/** The slipway's nodes, in the map. */
export function slipway({ C }) {
  const n = [];
  const { x0, coast, x1, z0, z1 } = SLIP;
  const primer = '#7d4636';
  const paintHull = '#2b3f52';
  const steel = C.fence;
  const tube = '#9aa0a4';
  const board = '#8a6a44';
  const DECK = '#6e7378'; // bare steel decks

  // ---- the slip: 1 m steps on land (the AI walks them), 2 m under the sea, a drawn slope over
  // them; the side walls from below the floor to the quay
  for (let x = x0; x < x1; x += x < coast ? 1 : 2) {
    const w = x < coast ? 1 : 2;
    // past the quay's edge, narrower: the quay's corner faces stand either side of its mouth
    const edge = x < coast ? 0.5 : 2;
    n.push(
      ided(
        `sw-floor-${x}`,
        box(x, z0 + edge, x + w, z1 - edge, slipFloor(x1) - 1, r2(slipFloor(x + w)), C.concrete),
      ),
    );
  }
  const len = Math.hypot(coast - x0, slipFloor(coast));
  n.push({
    id: 'sw-slope',
    type: 'box',
    pos: [r2((x0 + coast) / 2), r2(slipFloor((x0 + coast) / 2) - 0.02), (z0 + z1) / 2],
    size: [r2(len), 0.04, z1 - z0 - 1],
    roll: r2((Math.atan(SLIP.fall) * 180) / Math.PI),
    color: C.concrete,
    collide: false,
  });
  for (const [k, a, b] of [
    ['n', z0, z0 + 0.5],
    ['s', z1 - 0.5, z1],
  ])
    n.push(ided(`sw-wall-${k}`, box(x0, a, coast, b, slipFloor(x1) - 1, 0, C['quay-face'])));
  // the ground ways under her: keel blocks on her middle line, bilge blocks each side, every 3 m
  for (let x = 525; x < STERN - 1; x += 3) {
    const bottom = x < 527 ? 1.6 : x < MID0 ? 1.2 : KEEL; // up to the forefoot as it rises
    const under = stepTop(x + 0.5);
    for (const [k, z] of [
      ['k', 214],
      ...(x < 527
        ? []
        : [
            ['p', 211],
            ['s', 217],
          ]), // the bilge blocks where she's wide enough
    ])
      n.push(
        ided(
          `sw-block-${k}-${x}`,
          box(x, z - 0.5, x + 1, z + 0.5, under, bottom, k === 'k' ? '#6b573f' : C.concrete),
        ),
      );
  }

  // ---- the bow: solid steps narrowing to the stem, the forefoot rising and the sheer lifting
  // toward it, drawn plating over each step's corners, the stem down its leading edge
  const half = (x) => 0.6 + ((x - BOW) / (MID0 - BOW)) * (5.5 - 0.6); // the plating's half-beam
  const steps = [
    // [x from, x to, its bottom, its top]
    [BOW, BOW + 1, 5.0, 9.6],
    [BOW + 1, 523, 3.4, 9.4],
    [523, 525, 2.3, 9.2],
    [525, 527, 1.6, 9.0],
    [527, MID0, 1.2, FOC],
  ];
  steps.forEach(([a, b, y0, y1], k) => {
    const h = half(a) - 0.05;
    n.push(ided(`sw-bow-${k + 1}`, box(a, 214 - h, b, 214 + h, y0, y1, paintHull)));
    for (const [side, s] of [
      ['n', -1],
      ['s', 1],
    ]) {
      // the plating from (b, half b) to (a, half a) on this side, standing just off the step
      const [ax, az, bx, bz] = [b, 214 + s * half(b), a, 214 + s * half(a)];
      const L = Math.hypot(ax - bx, az - bz);
      const yaw = r2((Math.atan2(-(bz - az), bx - ax) * 180) / Math.PI);
      n.push({
        id: `sw-bow-plate-${side}-${k + 1}`,
        type: 'box',
        pos: [r2((ax + bx) / 2), y0, r2((az + bz) / 2)],
        size: [r2(L + 0.05), r2(y1 - y0), 0.08],
        yaw,
        color: paintHull,
        collide: false,
      });
    }
  });
  // the stem along her leading edge: a bar up the front face, then the forefoot faired across
  // the steps' undersides, from each step's front-bottom corner to the next, as plating as wide
  // as the bow there, a stem bar under its middle; red below the waterline, as the sides are
  n.push(
    ided(
      'sw-stem',
      drawn(BOW - 0.15, 213.85, BOW, 214.15, steps[0][2], steps[0][3] + 0.05, paintHull),
    ),
  );
  const corners = steps.map(([a, , y0]) => [a, y0]).concat([[MID0, KEEL]]);
  let seg = 0;
  for (let k = 0; k + 1 < corners.length; k++) {
    const [[xa, ya], [xb, yb]] = [corners[k], corners[k + 1]];
    // split where it crosses the waterline, so the paint changes there
    const cuts =
      ya > WATERLINE && yb < WATERLINE
        ? [[xa + ((ya - WATERLINE) / (ya - yb)) * (xb - xa), WATERLINE]]
        : [];
    const pts = [[xa, ya], ...cuts, [xb, yb]];
    for (let j = 0; j + 1 < pts.length; j++) {
      const [[x0, y0], [x1, y1]] = [pts[j], pts[j + 1]];
      const L = r2(Math.hypot(x1 - x0, y1 - y0));
      const roll = r2((Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI);
      const color = (y0 + y1) / 2 < WATERLINE ? '#8a3329' : paintHull;
      const mid = [r2((x0 + x1) / 2), r2((y0 + y1) / 2)];
      seg++;
      n.push({
        id: `sw-forefoot-${seg}`,
        type: 'box',
        pos: [mid[0], r2(mid[1] - 0.06), 214],
        size: [L, 0.08, r2(2 * half(x0) - 0.12)],
        roll,
        color,
        collide: false,
      });
      n.push({
        id: `sw-forefoot-bar-${seg}`,
        type: 'box',
        pos: [mid[0], r2(mid[1] - 0.2), 214],
        size: [L, 0.14, 0.3],
        roll,
        color,
        collide: false,
      });
    }
  }
  n.push(ided('sw-foc-cap', drawn(BOW, 213.3, MID0 - 0.05, 214.7, 9.6, 9.65, '#e4e1d8')));
  n.push(
    ided(
      'sw-bow-closer-n',
      box(MID0 - 0.15, S0 + T, MID0, 214 - half(527) + 0.05, KEEL, FOC, paintHull),
    ),
  );
  n.push(
    ided(
      'sw-bow-closer-s',
      box(MID0 - 0.15, 214 + half(527) - 0.05, MID0, S1 - T, KEEL, FOC, paintHull),
    ),
  );
  // the bow's paint below her waterline: antifouling red under a white boot-top line, a drawn
  // skin a little thicker than the plating, so it shows outside it
  steps.forEach(([a, b, y0], k) => {
    if (y0 >= WATERLINE) return;
    for (const [side, s] of [
      ['n', -1],
      ['s', 1],
    ]) {
      const [ax, az, bx, bz] = [b, 214 + s * half(b), a, 214 + s * half(a)];
      const L = r2(Math.hypot(ax - bx, az - bz));
      const yaw = r2((Math.atan2(-(bz - az), bx - ax) * 180) / Math.PI);
      const pos = (y) => [r2((ax + bx) / 2), y, r2((az + bz) / 2)];
      n.push({
        id: `sw-bow-red-${side}-${k + 1}`,
        type: 'box',
        pos: pos(y0),
        size: [L, r2(WATERLINE - y0), 0.12],
        yaw,
        color: '#8a3329',
        collide: false,
      });
      n.push({
        id: `sw-bow-boot-${side}-${k + 1}`,
        type: 'box',
        pos: pos(WATERLINE),
        size: [L, 0.16, 0.12],
        yaw,
        color: '#e4e1d8',
        collide: false,
      });
    }
  });
  // the bow's fittings, off her plating: x along the slip, s the side, out the distance off it
  const K = 4.9 / (MID0 - BOW); // the plating's slope (z per x)
  const onBow = (x, s, out) => {
    const m = Math.hypot(1, K);
    return [r2(x - (K / m) * out), r2(214 + s * half(x) + (s / m) * out)];
  };
  const bowYaw = (s) => r2((Math.atan2(s * K, -1) * 180) / Math.PI);
  for (const [side, s] of [
    ['n', -1],
    ['s', 1],
  ]) {
    // the hawse pocket and her anchor stowed in it, high on the flare
    const [px, pz] = onBow(522.6, s, 0.06);
    n.push({
      id: `sw-hawse-${side}`,
      type: 'box',
      pos: [px, 6.9, pz],
      size: [1.5, 1.5, 0.04],
      yaw: bowYaw(s),
      color: '#1b2733',
      collide: false,
    });
    const [ax, az] = onBow(522.6, s, 0.14);
    n.push({
      id: `sw-anchor-shank-${side}`,
      type: 'box',
      pos: [ax, 6.8, az],
      size: [0.26, 1.55, 0.12],
      yaw: bowYaw(s),
      color: '#3a3c3e',
      collide: false,
    });
    n.push({
      id: `sw-anchor-crown-${side}`,
      type: 'box',
      pos: [ax, 6.65, az],
      size: [1.1, 0.4, 0.14],
      yaw: bowYaw(s),
      color: '#3a3c3e',
      collide: false,
    });
    // the forecastle's rail along each step's edge: a top rail, a mid rail, a post at each end
    steps.forEach(([a, b, , top], k) => {
      const [p, q] = [onBow(a, s, -0.08), onBow(b, s, -0.08)];
      const L = r2(Math.hypot(q[0] - p[0], q[1] - p[1]));
      const mid = [r2((p[0] + q[0]) / 2), r2((p[1] + q[1]) / 2)];
      for (const [j, y] of [
        [1, top + 1.0],
        [2, top + 0.5],
      ])
        n.push({
          id: `sw-foc-rail-${side}-${k + 1}-${j}`,
          type: 'box',
          pos: [mid[0], r2(y), mid[1]],
          size: [L, 0.05, 0.05],
          yaw: bowYaw(s),
          color: '#e4e1d8',
          collide: false,
        });
      n.push(
        ided(
          `sw-foc-post-${side}-${k + 1}`,
          drawn(p[0] - 0.03, p[1] - 0.03, p[0] + 0.03, p[1] + 0.03, top, top + 1.05, '#e4e1d8'),
        ),
      );
    });
  }
  // on the forecastle (out of reach, drawn): the windlass and its two gypsies, bollards, the foremast
  const green = '#3f5a3c';
  n.push(ided('sw-windlass', drawn(523.3, 213.1, 524.7, 214.9, 9.2, 9.55, green)));
  for (const [k, z] of [
    ['n', 212.7],
    ['s', 215.3],
  ]) {
    n.push(ided(`sw-gypsy-${k}`, drawn(523.55, z - 0.4, 524.45, z + 0.4, 9.2, 10.0, green)));
    n.push({
      type: 'cylinder',
      id: `sw-foc-bollard-${k}-1`,
      pos: [525.7, 9.0, k === 'n' ? 211.6 : 216.4],
      radius: 0.16,
      height: 0.55,
      color: '#2f3235',
      sides: 8,
      collide: false,
    });
    n.push({
      type: 'cylinder',
      id: `sw-foc-bollard-${k}-2`,
      pos: [526.5, 9.0, k === 'n' ? 211.6 : 216.4],
      radius: 0.16,
      height: 0.55,
      color: '#2f3235',
      sides: 8,
      collide: false,
    });
  }
  n.push({
    type: 'cylinder',
    id: 'sw-foremast',
    pos: [528, FOC, 214],
    radius: 0.12,
    height: 5,
    color: '#e4e1d8',
    sides: 8,
    collide: false,
  });
  n.push(ided('sw-foremast-yard', drawn(527.95, 213, 528.05, 215, 12.6, 12.7, '#e4e1d8')));
  n.push(ided('sw-foremast-light', drawn(527.9, 213.9, 528.1, 214.1, 13.8, 14.05, '#e8d9a0')));
  // her yard number, white on the primer, both sides forward
  for (const [s, z] of [
    [-1, S0],
    [1, S1],
  ])
    n.push(
      ...paint('HULL 211', {
        at: [533, 4.6, z],
        out: [0, s],
        cell: 0.16,
        color: '#e4e1d8',
        off: 0.02,
      }).map((b, k) => ided(`sw-name-${s < 0 ? 'n' : 's'}-${k + 1}`, b)),
    );

  // ---- the midbody: her sides (plating, gaps where the staging meets her), bottom and decks
  const side = (id, z, gaps) =>
    n.push({
      id,
      type: 'wall',
      pos: [(MID0 + MID1) / 2, KEEL, z],
      size: [MID1 - MID0, BULWARK - KEEL, T],
      color: primer,
      openings: gaps.map(([at, w, bottom, top]) => ({
        along: r2(at - (MID0 + MID1) / 2),
        width: w,
        bottom: r2(bottom - KEEL),
        top: r2(top - KEEL),
      })),
    });
  // the north side: two doors onto the lower staging, a gap in the bulwark onto the upper
  side('sw-side-n', S0 + T / 2, [
    [536, 2, STAGE_A, STAGE_A + 2.2],
    [539.5, 2, STAGE_B, BULWARK],
    [548, 2, STAGE_A, STAGE_A + 2.2],
  ]);
  side('sw-side-s', S1 - T / 2, [
    [542, 2, STAGE_A, STAGE_A + 2.2],
    [547, 2, STAGE_B, BULWARK],
  ]);
  const inner = [MID0, S0 + T, STERN, S1 - T];
  n.push(ided('sw-bottom', box(inner[0], inner[1], STERN, inner[3], KEEL, HOLD, primer)));
  // the tween deck, to 567 (the hold's floor 2.45 m below its end); its stair hole
  n.push(
    ...union(
      [[MID0, S0 + T, 567, S1 - T]],
      [[541, 209.1, 545.6, 210.7]],
      TWEEN - 0.1,
      TWEEN,
      DECK,
    ).map((b, k) => ided(`sw-tween-${k + 1}`, b)),
  );
  // the main deck, to 561 (the tween deck's last 6 m below its end); the hatch, the stair hole
  n.push(
    ...union(
      [[MID0, S0 + T, 561, S1 - T]],
      [
        [543, 211, 551, 217],
        [531, 217.3, 536.6, 219.1],
      ],
      MAIN - 0.15,
      MAIN,
      DECK,
    ).map((b, k) => ided(`sw-main-${k + 1}`, b)),
  );
  // the bulwark's cap; the butts where her blocks were joined (clear of the gaps in her sides),
  // the last one freshly welded, still in gray shop primer; the seams between her strakes, under
  // and over the staging's doors
  for (const [k, z] of [
    ['n', S0],
    ['s', S1],
  ]) {
    const [za, zb] = k === 'n' ? [z - 0.03, z] : [z, z + 0.03];
    n.push(
      ided(
        `sw-cap-${k}`,
        drawn(MID0, z - 0.06, MID1, z + 0.06, BULWARK, BULWARK + 0.06, '#c9c6bd'),
      ),
    );
    for (const x of [533, 544])
      n.push(
        ided(`sw-seam-${k}-${x}`, drawn(x - 0.04, za, x + 0.04, zb, KEEL, BULWARK, '#6a3a2d')),
      );
    n.push(ided(`sw-weld-${k}`, drawn(550.7, za, 551.3, zb, KEEL, BULWARK, '#8f9290')));
    for (const y of [2.4, 6.1])
      n.push(
        ided(`sw-strake-${k}-${y * 10}`, drawn(MID0, za, MID1, zb, y - 0.03, y + 0.03, '#6a3a2d')),
      );
    // the bilge strake's seam
    n.push(ided(`sw-bilge-line-${k}`, drawn(MID0, za, MID1, zb, 1.5, 1.56, '#6a3a2d')));
  }
  // ventilation for the welders inside: a fan on the south quay, its yellow duct up over her
  // bulwark and down beside the deckhouse
  n.push(ided('sw-duct-fan', box(553.9, 227.3, 555.1, 228.3, 0, 1.0, '#c99a2e')));
  n.push(ided('sw-duct-fan-face', drawn(553.95, 227.25, 555.05, 227.3, 0.15, 0.9, '#2f3235')));
  n.push({
    id: 'sw-duct-1',
    ...along([554.5, 1.0, 227.3], [554.5, BULWARK + 0.4, S1 + 0.2], 0.5, 0.5, '#d9b23a'),
  });
  n.push({
    id: 'sw-duct-2',
    ...along([554.5, BULWARK + 0.4, S1 + 0.2], [554.5, MAIN + 0.4, 218.7], 0.5, 0.5, '#d9b23a'),
  });
  // the deckhouse, landed aft on the main deck: two tiers and the funnel, solid and out of reach
  const house = C.superstructure;
  n.push(ided('sw-house-1', box(551.5, 210, 556.8, 218, MAIN, 10, house)));
  n.push(ided('sw-house-2', box(552.5, 211, 556.6, 217, 10, 12.6, house)));
  n.push(ided('sw-house-roof', drawn(552.4, 210.9, 556.7, 217.1, 12.6, 12.7, '#3b4044')));
  for (const [k, x0, x1, y0, y1] of [
    [1, 551.48, 551.5, 8.2, 9.2],
    [2, 552.48, 552.5, 11.2, 12.2],
  ])
    n.push(
      ided(
        `sw-house-glass-${k}`,
        drawn(x0, k === 1 ? 210.6 : 211.5, x1, k === 1 ? 217.4 : 216.5, y0, y1, C['ship-glass']),
      ),
    );
  // its windows down both sides and aft, the bridge's wings out to her sides (out of reach)
  for (const [k, y0, xa, za, zb] of [
    [1, 8.2, 552.1, 210, 218],
    [2, 11.2, 553.1, 211, 217],
  ]) {
    for (let x = xa, j = 1; x + 0.8 <= 556.4; x += 1.25, j++)
      for (const [s, z] of [
        ['n', za - 0.02],
        ['s', zb],
      ])
        n.push(
          ided(
            `sw-house-win-${k}-${s}-${j}`,
            drawn(x, z, x + 0.8, z + 0.02, y0, y0 + 1, C['ship-glass']),
          ),
        );
    for (let z = za + 0.6, j = 1; z + 0.8 <= zb - 0.4; z += 1.4, j++)
      n.push(
        ided(
          `sw-house-win-${k}-aft-${j}`,
          drawn(
            k === 1 ? 556.8 : 556.6,
            z,
            (k === 1 ? 556.8 : 556.6) + 0.02,
            z + 0.8,
            y0,
            y0 + 1,
            C['ship-glass'],
          ),
        ),
      );
  }
  for (const [k, za, zb] of [
    ['n', S0 + 0.1, 211],
    ['s', 217, S1 - 0.1],
  ]) {
    n.push(ided(`sw-wing-${k}`, drawn(552.5, za, 554, zb, 10.0, 10.15, house)));
    n.push(
      ided(
        `sw-wing-rail-${k}`,
        drawn(
          552.5,
          k === 'n' ? za : zb - 0.05,
          554,
          k === 'n' ? za + 0.05 : zb,
          10.15,
          11.2,
          house,
        ),
      ),
    );
    n.push(ided(`sw-wing-glass-${k}`, drawn(552.48, za, 552.5, zb, 11.2, 12.2, C['ship-glass'])));
  }
  // the radar mast on the wheelhouse roof, forward of the funnel
  n.push({
    type: 'cylinder',
    id: 'sw-mast',
    pos: [553.6, 12.7, 214],
    radius: 0.12,
    height: 4.6,
    color: '#e4e1d8',
    sides: 8,
    collide: false,
  });
  n.push(ided('sw-mast-yard', drawn(553.55, 212.6, 553.65, 215.4, 16.0, 16.1, '#e4e1d8')));
  n.push(ided('sw-mast-platform', drawn(553.2, 213.6, 554.0, 214.4, 14.9, 15.0, '#e4e1d8')));
  n.push(ided('sw-radar', drawn(553.5, 212.8, 553.7, 215.2, 15.25, 15.45, '#2f3235')));
  n.push(ided('sw-mast-light', drawn(553.5, 213.9, 553.7, 214.1, 17.3, 17.5, '#e8d9a0')));
  // on the main deck: mushroom vents (solid stems, drawn caps), bollards by her sides
  for (const [k, x, z] of [
    [1, 530.3, 210.1],
    [2, 558.4, 210.2],
    [3, 558.4, 217.8],
  ]) {
    n.push({
      type: 'cylinder',
      id: `sw-vent-${k}`,
      pos: [x, MAIN, z],
      radius: 0.28,
      height: 1.3,
      color: '#c9c6bd',
      sides: 8,
    });
    n.push({
      type: 'cylinder',
      id: `sw-vent-cap-${k}`,
      pos: [x, MAIN + 1.3, z],
      radius: 0.45,
      height: 0.25,
      color: '#c9c6bd',
      sides: 8,
      collide: false,
    });
  }
  n.push(prefab('quay-bollard', 547, 209.45, { id: 'sw-deck-bollard-n' }, MAIN));
  n.push(prefab('quay-bollard', 547, 218.55, { id: 'sw-deck-bollard-s' }, MAIN));
  n.push({
    type: 'cylinder',
    id: 'sw-funnel',
    pos: [555.4, 12.6, 214],
    radius: 0.9,
    height: 3.2,
    color: paintHull,
    sides: 10,
  });
  n.push({
    type: 'cylinder',
    id: 'sw-funnel-band',
    pos: [555.4, 14.8, 214],
    radius: 0.93,
    height: 0.4,
    color: '#c99a2e',
    sides: 10,
    collide: false,
  });
  // the hatch's coaming, waist high
  for (const [k, b] of [
    [1, [543, 210.8, 551, 211]],
    [2, [543, 217, 551, 217.2]],
    [3, [542.8, 210.8, 543, 217.2]],
    [4, [551, 210.8, 551.2, 217.2]],
  ])
    n.push(ided(`sw-coaming-${k}`, box(b[0], b[1], b[2], b[3], MAIN, MAIN + 1, primer)));
  // stairs: the hold up to the tween deck (rising west), the tween deck up to the main (east)
  n.push({
    type: 'stairs',
    id: 'sw-stair-hold',
    color: steel,
    pos: [543.275, HOLD, 209.9],
    yaw: -90,
    size: [1.2, r2(TWEEN - HOLD), 4.55], // its head at the hole's west edge, 541
  });
  n.push({
    type: 'stairs',
    id: 'sw-stair-main',
    color: steel,
    pos: [533.825, TWEEN, 218.2],
    yaw: 90,
    size: [1.2, r2(MAIN - TWEEN), 5.55], // its head at the hole's east edge, 536.6
  });
  // pillars in the hold, gear on the decks
  for (const x of [535, 541, 547, 553])
    for (const z of [212, 216])
      n.push(
        ided(
          `sw-pillar-${x}-${z}`,
          box(x - 0.15, z - 0.15, x + 0.15, z + 0.15, HOLD, TWEEN - 0.1, steel),
        ),
      );
  n.push(prefab('cable-drum-small', 551, 214, { id: 'sw-hold-drum' }, HOLD));
  n.push(prefab('plate-stack', 538, 214, { id: 'sw-hold-plates' }, HOLD));
  n.push(prefab('steel-barrel-pallet-1', 554, 217.6, { id: 'sw-tween-drums' }, TWEEN));
  n.push(prefab('fab-table', 534, 211, { id: 'sw-tween-table' }, TWEEN));
  // the fitters' tool chest against her south side, clear of the staging door (loot: port-loot.mjs)
  n.push(prefab('tool-chest', 550.5, S1 - T - 0.4, { id: 'sw-tween-chest', yaw: 180 }, TWEEN));
  n.push(prefab('cable-drum', 533, 213.5, { id: 'sw-main-drum' }, MAIN));
  n.push(prefab('gas-cylinder-cage', 538, 211, { id: 'sw-main-gas' }, MAIN));

  // ---- the stern: open ring frames every 2 m, guard rails on the open sides of the decks
  for (let x = MID1 + 1; x <= STERN; x += 2)
    for (const [k, a, b] of [
      ['n', S0 - 0.1, S0 + T],
      ['s', S1 - T, S1 + 0.1],
    ])
      n.push(
        ided(
          `sw-frame-${k}-${x}`,
          box(x - 0.15, a, x + 0.1, b, KEEL, x <= 561 ? BULWARK : TWEEN + 1.1, primer),
        ),
      );
  const guard = (id, xa, xb, y) => {
    for (const [k, z] of [
      ['n', S0 + T + 0.03],
      ['s', S1 - T - 0.03],
    ])
      n.push(...guardRail(`${id}-${k}`, xa, xb, z, true, y, tube));
  };
  guard('sw-guard-main', MID1, 561, MAIN);
  guard('sw-guard-tween', MID1, 567, TWEEN);
  guard('sw-guard-hold', MID1, STERN, HOLD); // over the sea: the slip is the way into the water
  n.push(...guardRail('sw-guard-hold-end', S0 + T, S1 - T, STERN - 0.15, false, HOLD + 0.4, tube));
  n.push(ided('sw-transom', box(STERN - 0.1, S0 + T, STERN, S1 - T, HOLD, HOLD + 0.4, primer))); // a lip at the hold's open end

  // ---- the staging: lower both sides, upper on the north; posts solid, tubes drawn. Its
  // boards run in to her plating: a hand's width off, it left a slit at each door onto the
  // drop (map-voids.mjs)
  const stage = (id, xa, xb, za, zb, y, color = board) =>
    n.push(ided(id, box(xa, za, xb, zb, y - 0.08, y, color)));
  const post = (id, x, z, y0, y1) =>
    n.push(ided(id, box(x - 0.05, z - 0.05, x + 0.05, z + 0.05, y0, y1, tube)));
  const railX = (id, xa, xb, z, y) => n.push(...guardRail(id, xa, xb, z, true, y, tube));
  const railZ = (id, za, zb, x, y) => n.push(...guardRail(id, za, zb, x, false, y, tube));
  // north lower: z 204 to her side; up from the quay by a scaffold stair at x 532
  stage('sw-stage-na', 530, 554, 204, S0, STAGE_A);
  for (let x = 531; x <= 553; x += 4.4) {
    post(`sw-stage-na-post-q-${Math.round(x)}`, x, 204.1, 0, STAGE_A - 0.08);
    post(
      `sw-stage-na-post-a-${Math.round(x)}`,
      x,
      S0 - 0.25,
      Math.max(stepTop(x - 0.05), stepTop(x + 0.05)),
      STAGE_A - 0.08,
    );
  }
  n.push(prefab('scaffold-stair', 532, 201.1, { id: 'sw-stair-na' }));
  // its outer rail: the stair's head, then drop gaps at 537 to 539 and 549 to 551 (onto the quay)
  railX('sw-stage-na-rail-1', 530, 531.3, 204.03, STAGE_A);
  railX('sw-stage-na-rail-2', 532.7, 537, 204.03, STAGE_A);
  railX('sw-stage-na-rail-3', 539, 549, 204.03, STAGE_A);
  railX('sw-stage-na-rail-4', 551, 554, 204.03, STAGE_A);
  railZ('sw-stage-na-rail-w', 204, S0 - 0.1, 530.03, STAGE_A);
  railZ('sw-stage-na-rail-e', 204, S0 - 0.1, 553.97, STAGE_A);
  // north upper: z 205.4 to her side, x 533 to 549; up from the lower by a stair onto its east end
  stage('sw-stage-nb', 533, 549, 205.4, S0, STAGE_B);
  for (const x of [533.3, 537.3, 541.3, 545.3, 548.7]) {
    post(`sw-stage-nb-post-q-${Math.round(x)}`, x, 205.5, STAGE_A, STAGE_B - 0.08);
    post(`sw-stage-nb-post-a-${Math.round(x)}`, x, S0 - 0.25, STAGE_A, STAGE_B - 0.08);
  }
  n.push({
    type: 'stairs',
    id: 'sw-stair-nb',
    color: steel,
    pos: [551.25, STAGE_A, 206.1],
    yaw: -90,
    size: [1, r2(STAGE_B - STAGE_A), 4.5],
    thickness: 0.12,
  });
  railX('sw-stage-nb-rail-o', 533, 549, 205.43, STAGE_B);
  railZ('sw-stage-nb-rail-w', 205.4, S0 - 0.1, 533.03, STAGE_B);
  railZ('sw-stage-nb-rail-e', 206.7, S0 - 0.1, 548.97, STAGE_B); // the stair's head at z 205.6 to 206.6
  // south lower: her side to z 224; up from the quay by a scaffold stair at x 546
  stage('sw-stage-sa', 532, 552, S1, 224, STAGE_A);
  for (let x = 532.3; x <= 552; x += 4.9) {
    post(`sw-stage-sa-post-q-${Math.round(x)}`, x, 223.9, 0, STAGE_A - 0.08);
    post(
      `sw-stage-sa-post-a-${Math.round(x)}`,
      x,
      S1 + 0.25,
      Math.max(stepTop(x - 0.05), stepTop(x + 0.05)),
      STAGE_A - 0.08,
    );
  }
  n.push(prefab('scaffold-stair', 546, 226.9, { id: 'sw-stair-sa', yaw: 180 }));
  railX('sw-stage-sa-rail-1', 532, 536, 223.97, STAGE_A);
  railX('sw-stage-sa-rail-2', 538, 545.3, 223.97, STAGE_A);
  railX('sw-stage-sa-rail-3', 546.7, 552, 223.97, STAGE_A);
  railZ('sw-stage-sa-rail-w', S1 + 0.1, 224, 532.03, STAGE_A);
  railZ('sw-stage-sa-rail-e', S1 + 0.1, 224, 551.97, STAGE_A);

  // south upper: her side to z 223, x 537.5 to 549; up from the lower by a stair onto its west end
  stage('sw-stage-sb', 537.5, 549, S1, 223, STAGE_B);
  for (const x of [538, 541.7, 545.4, 548.7]) {
    post(`sw-stage-sb-post-q-${Math.round(x)}`, x, 222.9, STAGE_A, STAGE_B - 0.08);
    post(`sw-stage-sb-post-a-${Math.round(x)}`, x, S1 + 0.25, STAGE_A, STAGE_B - 0.08);
  }
  n.push({
    type: 'stairs',
    id: 'sw-stair-sb',
    color: steel,
    pos: [535.25, STAGE_A, 222.45],
    yaw: 90,
    size: [1, r2(STAGE_B - STAGE_A), 4.5],
    thickness: 0.12,
  });
  railX('sw-stage-sb-rail-o', 537.5, 549, 222.97, STAGE_B);
  railZ('sw-stage-sb-rail-w', S1 + 0.1, 221.9, 537.53, STAGE_B); // the stair's head at z 221.95 to 222.95
  railZ('sw-stage-sb-rail-e', S1 + 0.1, 223, 548.97, STAGE_B);
  // the scaffold's ledgers and braces under the lower staging (drawn tubes)
  for (const [k, z, xa, xb] of [
    ['n', 204.1, 530, 554],
    ['s', 223.9, 532, 552],
  ]) {
    n.push(ided(`sw-ledger-${k}`, drawn(xa, z - 0.03, xb, z + 0.03, 1.6, 1.66, tube)));
    for (const [j, x] of [xa + 2.2, (xa + xb) / 2, xb - 2.2].entries())
      n.push({
        id: `sw-brace-${k}-${j + 1}`,
        type: 'box',
        pos: [r2(x), 0, z],
        size: [3.6, 0.05, 0.05],
        roll: 42,
        color: tube,
        collide: false,
      });
  }

  // ---- the goliath crane on rails along both quays, straddling her stern, a block in its slings
  const GX = 565; // its middle, along the slip
  const LEGS = [202, 226.5]; // its legs' lines, on the north and south quays
  const yellow = C.crane;
  for (const [k, z] of [
    ['n', LEGS[0]],
    ['s', LEGS[1]],
  ]) {
    n.push(ided(`sw-rail-${k}`, drawn(520, z - 0.08, 571, z + 0.08, 0.04, 0.09, '#3b4044')));
    n.push(ided(`sw-gc-sill-${k}`, box(GX - 4, z - 0.6, GX + 4, z + 0.6, 0.1, 1.0, yellow)));
    for (const [j, x] of [GX - 3, GX + 3].entries())
      n.push(
        ided(`sw-gc-leg-${k}-${j + 1}`, box(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 1.0, 22, yellow)),
      );
    for (const [j, x] of [GX - 3.2, GX + 3.2].entries())
      n.push({
        id: `sw-gc-wheels-${k}-${j + 1}`,
        type: 'box',
        pos: [x, 0, z],
        size: [1.4, 0.1, 1.3],
        color: '#2f3235',
        collide: false,
      });
    n.push({
      id: `sw-gc-tie-${k}`,
      type: 'box',
      pos: [GX, 10, z],
      size: [8.2, 0.4, 0.3],
      roll: 0,
      color: yellow,
      collide: false,
    });
  }
  // the girders between the leg heads, and their ends past them
  for (const [j, x] of [GX - 1.3, GX + 1.3].entries())
    for (const [k, za, zb] of [
      ['', LEGS[0] + 0.5, LEGS[1] - 0.5],
      ['-n', LEGS[0] - 1.5, LEGS[0] - 0.5],
      ['-s', LEGS[1] + 0.5, LEGS[1] + 1.5],
    ])
      n.push(ided(`sw-gc-girder-${j + 1}${k}`, box(x - 0.5, za, x + 0.5, zb, 22, 23.8, yellow)));
  for (const [k, z] of [
    ['n', LEGS[0]],
    ['s', LEGS[1]],
  ])
    n.push(ided(`sw-gc-head-${k}`, box(GX - 3.4, z - 0.5, GX + 3.4, z + 0.5, 22, 23.8, yellow)));
  n.push(ided('sw-gc-trolley', box(GX - 2, 212.5, GX + 2, 215.5, 23.8, 25.2, '#3b4044')));
  n.push(
    ided('sw-gc-cab', drawn(GX + 1.9, LEGS[0] + 1, GX + 3.4, LEGS[0] + 3, 20, 21.9, '#e2ded4')),
  );
  n.push(
    ided(
      'sw-gc-cab-glass',
      drawn(GX + 3.4, LEGS[0] + 1.2, GX + 3.42, LEGS[0] + 2.8, 20.6, 21.5, C['ship-glass']),
    ),
  );
  // the hoist's ropes, the spreader and the block it's lowering onto her stern
  for (const [j, [x, z]] of [
    [GX - 1, 213],
    [GX + 1, 213],
    [GX - 1, 215],
    [GX + 1, 215],
  ].entries())
    n.push(
      ided(
        `sw-gc-rope-${j + 1}`,
        drawn(x - 0.03, z - 0.03, x + 0.03, z + 0.03, 15.2, 23.8, '#2c2f31'),
      ),
    );
  n.push(ided('sw-gc-spreader', box(GX - 3, 213.6, GX + 3, 214.4, 14.6, 15.2, yellow)));
  n.push(ided('sw-gc-load', box(GX - 3.5, 210, GX + 3.5, 218, 11.4, 14.6, primer)));
  n.push(ided('sw-gc-load-deck', drawn(GX - 3.45, 210.05, GX + 3.45, 217.95, 14.6, 14.62, DECK)));

  // ---- the head apron, between the workshop and the slip: her rudder coming out on the
  // transporter, square to the slip (the user's call: no more hull blocks on the ground); plate
  // and a container staggered round it
  n.push(prefab('block-transporter', 502, 213, { id: 'sw-transporter', yaw: 90 }));
  const DECK_T = 1.8; // the transporter's deck
  // the rudder lying on timber cribbing, its stock toward the slip, in gray shop primer
  for (const [k, x] of [
    [1, 497.8],
    [2, 500.6],
    [3, 503.4],
  ]) {
    n.push(
      ided(`sw-crib-${k}-a`, box(x - 0.4, 211.4, x + 0.4, 214.6, DECK_T, DECK_T + 0.2, board)),
    );
    n.push(
      ided(
        `sw-crib-${k}-b`,
        box(x - 0.4, 211.4, x + 0.4, 214.6, DECK_T + 0.2, DECK_T + 0.4, '#7a5c3a'),
      ),
    );
  }
  const RY = DECK_T + 0.4;
  n.push(ided('sw-rudder', box(497, 211.6, 503.6, 214.4, RY, RY + 0.55, '#8f9290')));
  n.push(ided('sw-rudder-edge', drawn(496.95, 211.7, 497, 214.3, RY + 0.1, RY + 0.45, '#6f7270'))); // its trailing edge
  n.push(ided('sw-rudder-flange', drawn(503.6, 212.6, 503.85, 213.4, RY, RY + 0.55, '#6f7270')));
  n.push(ided('sw-rudder-stock', box(503.85, 212.7, 505.6, 213.3, RY + 0.05, RY + 0.5, '#6f7270')));
  n.push(prefab('plate-stack', 497, 202, { id: 'sw-head-plates' }));
  n.push(prefab('shipping-container-sealed', 494, 228, { id: 'sw-head-container', yaw: 90 }));
  n.push(prefab('crane-mat-stack', 504, 225.5, { id: 'sw-head-mats', yaw: 45 })); // across the diagonal from the road's corner

  // ---- the slip's aprons, its working ground, eye-height pieces staggered across them
  const put = (id, name, x, z, yaw = 0) => n.push(prefab(name, x, z, { id, yaw }));
  // south, toward the east road: her stern gear and anchors waiting to go on (the user's call:
  // no more hull blocks on the ground), plate
  put('sw-propeller', 'ship-propeller', 524, 230.5, 90);
  // the anchors and their cable in a heap beside them
  put('sw-anchor-1', 'ship-anchor', 528.5, 233);
  put('sw-anchor-2', 'ship-anchor', 524.5, 236.5, 180);
  n.push(ided('sw-chain', box(527.6, 235.6, 529.8, 237.6, 0, 0.35, '#2f3133')));
  n.push(ided('sw-chain-top', box(528.1, 236.0, 529.3, 237.2, 0.35, 0.6, '#2f3133')));
  put('sw-apron-rack', 'plate-rack-a-frame', 537, 236, 90);
  put('sw-apron-gas', 'gas-cylinder-cage', 512, 228, 90);
  put('sw-apron-drum', 'cable-drum', 541, 228);
  put('sw-apron-rack-2', 'plate-rack-a-frame', 534, 227.5, 45); // across the diagonal from the road's corner to the bay
  put('sw-apron-light', 'flood-light', 531, 226.5);
  // north, between the bay and the east yard: plate, a frame, a container of consumables
  put('sw-north-plates', 'plate-stack', 519, 200.5);
  put('sw-north-frame', 'web-frame', 524.5, 199, 90);
  put('sw-north-container', 'shipping-container-sealed', 541, 200, 90);
  return n;
}

/**
 * The tower crane: +x along the jib, origin at the mast's foot. Built to read big from across
 * the map (the user's note: the first one read small and thin, with nothing on the jib's
 * end): a 2.4 m mast of heavy posts, a deep triangular jib tapering to a closed tip with
 * its sheave and a warning light, a pyramid head with paired ties, a decked counter-jib
 * with its winch house and weight slabs, and a container hanging from the hook high over
 * the yard. Not climbable: no ladder, the bracing drawn only, from 3 m up; the posts, the
 * footing and its ballast are the solid parts.
 */
export function towerCrane({ C, id = 'tower-crane', H = 46, JIB = 55, TAIL = 16 }) {
  const n = [];
  const yel = C.crane;
  const dark = C['crane-dark'];
  const add = (k, node) => n.push({ id: `${id}-${k}`, ...node });
  const bar = (k, a, b, w, color = dark, extra = {}) =>
    n.push(along(a, b, w, w, color, { id: `${id}-${k}`, ...extra }));
  const M = 1.2; // the posts' half spacing
  const P = 0.18; // the posts' half width
  add('footing', box(-4, -4, 4, 4, -0.3, 0.8, C.concrete));
  for (const [k, sx, sz] of [
    [1, -1, -1],
    [2, 1, -1],
    [3, -1, 1],
    [4, 1, 1],
  ]) {
    const [x0, x1] = sx < 0 ? [-3.9, -1.9] : [1.9, 3.9];
    const [z0, z1] = sz < 0 ? [-3.9, -1.9] : [1.9, 3.9];
    add(`ballast-${k}`, box(x0, z0, x1, z1, 0.8, 2, C['quay-face']));
    add(
      `post-${k}`,
      box(sx * M - P, sz * M - P, sx * M + P, sz * M + P, 0.8, H, yel, { landmark: true }),
    );
  }
  // the mast's bracing: a band and a diagonal on each face every 3 m, from 3 m up
  const faces = [
    [
      [-M, -M],
      [M, -M],
    ],
    [
      [M, -M],
      [M, M],
    ],
    [
      [M, M],
      [-M, M],
    ],
    [
      [-M, M],
      [-M, -M],
    ],
  ];
  for (let y = 3, k = 1; y + 3 <= H; y += 3, k++)
    faces.forEach(([[ax, az], [bx, bz]], f) => {
      add(
        `band-${k}-${f + 1}`,
        drawn(
          Math.min(ax, bx) - 0.1,
          Math.min(az, bz) - 0.1,
          Math.max(ax, bx) + 0.1,
          Math.max(az, bz) + 0.1,
          y,
          y + 0.2,
          yel,
        ),
      );
      const [lo, hi] =
        k % 2
          ? [
              [ax, az],
              [bx, bz],
            ]
          : [
              [bx, bz],
              [ax, az],
            ];
      bar(`brace-${k}-${f + 1}`, [lo[0], y + 0.15, lo[1]], [hi[0], y + 3, hi[1]], 0.16);
    });
  // the slewing ring and the cab on its side
  const JY = H + 1.4; // the jib's bottom chords
  add('slewing', drawn(-1.7, -1.7, 1.7, 1.7, H, JY, dark, { landmark: true }));
  add('cab', drawn(1.4, 1.3, 4, 3.7, H - 0.6, H + 2.2, yel, { landmark: true }));
  add('cab-roof', drawn(1.3, 1.2, 4.1, 3.8, H + 2.2, H + 2.4, dark));
  add('cab-glass-front', drawn(4, 1.5, 4.06, 3.5, H + 0.4, H + 1.9, C['ship-glass']));
  add('cab-glass-side', drawn(1.7, 3.7, 3.8, 3.76, H + 0.4, H + 1.9, C['ship-glass']));
  // the jib: two bottom chords, a top chord tapering toward the tip, braced in a W
  const Z = 1; // the bottom chords' half spacing
  const topAt = (x) => JY + 2.6 - (1.4 * x) / JIB; // the top chord's underside
  add(
    'jib-chord-a',
    drawn(-1.7, -Z - 0.17, JIB, -Z + 0.17, JY, JY + 0.34, yel, { landmark: true }),
  );
  add('jib-chord-b', drawn(-1.7, Z - 0.17, JIB, Z + 0.17, JY, JY + 0.34, yel, { landmark: true }));
  bar('jib-chord-top', [0, topAt(0) + 0.17, 0], [JIB, topAt(JIB) + 0.17, 0], 0.34, yel, {
    landmark: true,
  });
  const STEP = 4.5;
  for (let x = 1.7, k = 1; x + STEP <= JIB + 0.01; x += STEP, k++) {
    const mid = x + STEP / 2;
    for (const [s, z] of [
      ['a', -Z],
      ['b', Z],
    ]) {
      bar(`jib-up-${k}${s}`, [x, JY + 0.3, z], [mid, topAt(mid), 0], 0.14);
      bar(`jib-down-${k}${s}`, [mid, topAt(mid), 0], [x + STEP, JY + 0.3, z], 0.14);
    }
    add(`jib-cross-${k}`, drawn(x - 0.08, -Z, x + 0.08, Z, JY, JY + 0.2, dark));
  }
  // the tip: an end frame closing the truss, the sheave, a warning light
  add(
    'jib-tip',
    drawn(JIB, -Z - 0.2, JIB + 0.5, Z + 0.2, JY - 0.1, topAt(JIB) + 0.4, yel, { landmark: true }),
  );
  add('jib-sheave', drawn(JIB + 0.5, -0.4, JIB + 1.3, 0.4, JY - 0.7, JY + 0.5, dark));
  add(
    'jib-light',
    drawn(JIB + 0.05, -0.2, JIB + 0.45, 0.2, topAt(JIB) + 0.4, topAt(JIB) + 0.8, '#c0392b'),
  );
  // the head: a pyramid over the mast, its ties paired to the jib and the tail
  const AY = JY + 10;
  for (const [k, sx, sz] of [
    [1, -1, -1],
    [2, 1, -1],
    [3, -1, 1],
    [4, 1, 1],
  ])
    bar(`head-leg-${k}`, [sx * 1.1, JY + 0.3, sz * 1.1], [0, AY, 0], 0.3, yel, { landmark: true });
  add('head-cap', drawn(-0.4, -0.4, 0.4, 0.4, AY - 0.3, AY + 0.5, dark));
  for (const [s, z] of [
    ['a', -0.2],
    ['b', 0.2],
  ]) {
    bar(`tie-jib-${s}`, [0, AY, z], [JIB * 0.62, topAt(JIB * 0.62) + 0.34, z], 0.14);
    bar(`tie-tail-${s}`, [0, AY, z * 5], [-TAIL + 1.5, JY + 0.6, z * 5], 0.14);
  }
  // the counter-jib: chords, a deck with rails, the winch house, the weight slabs
  add('cj-chord-a', drawn(-TAIL, -1.3, -1.7, -1, JY, JY + 0.45, yel, { landmark: true }));
  add('cj-chord-b', drawn(-TAIL, 1, -1.7, 1.3, JY, JY + 0.45, yel, { landmark: true }));
  add('cj-deck', drawn(-TAIL, -1, -1.7, 1, JY + 0.3, JY + 0.4, dark));
  for (const [s, z] of [
    ['a', -1.3],
    ['b', 1.2],
  ])
    add(`cj-rail-${s}`, drawn(-TAIL + 3.5, z, -1.7, z + 0.1, JY + 1.4, JY + 1.5, yel));
  add('winch-house', drawn(-8.5, -1, -4.5, 1, JY + 0.4, JY + 2.6, dark, { landmark: true }));
  for (let k = 0; k < 4; k++)
    add(
      `weight-${k + 1}`,
      drawn(
        -TAIL + k * 0.85,
        -1.6,
        -TAIL + k * 0.85 + 0.8,
        1.6,
        JY - 3.4,
        JY + 0.9,
        k % 2 ? '#8c8a84' : C.concrete,
        { landmark: true },
      ),
    );
  // the trolley, the hook block and a container hanging from it, high over the yard
  const TX = JIB * 0.55;
  const LY = 22; // the container's underside
  add('trolley', drawn(TX - 1.2, -1.2, TX + 1.2, 1.2, JY - 0.7, JY, dark));
  for (const [s, z] of [
    ['a', -0.3],
    ['b', 0.3],
  ])
    add(
      `rope-${s}`,
      drawn(TX - 0.05, z - 0.05, TX + 0.05, z + 0.05, LY + 5.2, JY - 0.7, '#2f2f30'),
    );
  add('hook-block', drawn(TX - 0.6, -0.6, TX + 0.6, 0.6, LY + 4, LY + 5.2, yel));
  for (const [k, cx, cz] of [
    [1, -2.8, -1.1],
    [2, 2.8, -1.1],
    [3, -2.8, 1.1],
    [4, 2.8, 1.1],
  ])
    bar(`sling-${k}`, [TX, LY + 4, 0], [TX + cx, LY + 2.6, cz], 0.06, '#2f2f30');
  add('load', drawn(TX - 3, -1.2, TX + 3, 1.2, LY, LY + 2.6, '#2f5f8a', { landmark: true }));
  return n;
}
