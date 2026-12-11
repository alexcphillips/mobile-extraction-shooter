// The Pilot Station on the south pier (docs/exteriors.md; the user approved the plan), used
// by gen-port.mjs. In its own frame (origin at its middle on the ground, the sea on +z and
// −x, the South extraction on +x). It's where the port's pilots keep watch and go out from;
// their cabins are at the Ferry Terminal, so there are no bunks here.
//
// - Below: the hall with the stair, the records room off the watch room (the one room with
//   one door), the watch room on the sea, the gear room with a door to the extraction's
//   side, the mess with one to the quay.
// - The roof is a railed deck, and on it the lookout cab the inside stair comes up into. The
//   stair outside reaches the deck too, so the cab can be pushed from two sides. The deck's
//   parapet is solid on the land and west sides only: toward the extraction and the quay
//   it's open rails, so nobody hides there over the zone. The deck stays under 3.3 m, a drop.
//
// Its look: sand walls on a red base, the cab white under a red roof (a pilot flag's white
// over red). The parapets, rails, roofs and the pilot boat collide; the trims are drawn.
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const [HX, HZ] = [6.5, 4.5];
const H = 3;
const TOP = H + 0.25; // the deck
const CAB = [-2.1, -4.4, 2.4, 1.5];
const CAB_TOP = TOP + 2.7; // its roof out of a jump and vault's reach from the parapet
const STAIR = { x0: -1.85, x1: -0.75, z0: -3.65, z1: -0.05 };
const L = {
  wall: '#d3c5a4',
  inside: '#c9c4b6',
  red: '#8f3a30',
  redDark: '#73302a',
  white: '#e9e6de',
  deck: '#6d7073',
  floor: '#9a958a',
  steel: '#5a5d60',
  timber: '#6f5640',
  pave: '#8a8882',
  orange: '#c8642a',
};

export function pilotStation({ C }) {
  const n = [];
  const add = (id, node) => n.push({ id: `pilot-${id}`, ...node });
  const put = (name, x, z, id, yaw = 0, y = 0, extra = {}) =>
    n.push(prefab(name, x, z, { id: `pilot-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y));
  const door = (name, color = L.red) => ({ color, name });
  const glass = C['ship-glass'];
  const win = (axis, c, at, w, y = 0.9, h = 1.4) => ({ axis, c, at, w, y, h, glass });
  const rooms = [
    { r: [-HX, -HZ, -2, 0], yb: 0, yt: H }, // records
    { r: [-2, -HZ, 2, 0], yb: 0, yt: H }, // hall
    { r: [2, -HZ, HX, 0], yb: 0, yt: H }, // gear room
    { r: [-HX, 0, 1.2, HZ], yb: 0, yt: H }, // watch room
    { r: [1.2, 0, HX, HZ], yb: 0, yt: H }, // mess
    { r: CAB, yb: TOP, yt: CAB_TOP },
  ];
  const inner = (name) => door(name, L.timber);
  const walls = roomWalls({
    floor: L.floor,
    rooms,
    openings: [
      { axis: 'x', c: -HZ, at: 1, w: 1.2, y: 0, h: 2.2, door: door('Pilot station') },
      { axis: 'z', c: HX, at: -2.6, w: 1.1, y: 0, h: 2.2, door: door('Pilot gear room') },
      { axis: 'x', c: HZ, at: 2.9, w: 1.1, y: 0, h: 2.2, door: door('Pilot quay') },
      { axis: 'x', c: 0, at: 0.5, w: 1, y: 0, h: 2.1, door: inner('Pilot watch room') },
      { axis: 'x', c: 0, at: -5, w: 1, y: 0, h: 2.1, door: inner('Pilot records') },
      { axis: 'x', c: 0, at: 5.2, w: 1, y: 0, h: 2.1, door: inner('Pilot mess') },
      { axis: 'z', c: 2, at: -1.2, w: 1, y: 0, h: 2.1, door: inner('Pilot gear inner') },
      { axis: 'z', c: 1.2, at: 3.4, w: 1, y: 0, h: 2.1 },
      win('z', -HX, -2.2, 1.6),
      win('x', -HZ, -4.2, 1.8),
      win('z', -HX, 2.3, 2.8),
      win('x', HZ, -3, 4.5, 1.3, 1), // over the console
      win('x', HZ, 5, 1.8),
      win('z', HX, 2.2, 2),
      // the cab
      { axis: 'z', c: CAB[2], at: -0.6, w: 1, y: TOP, h: 2.15, door: door('Pilot lookout') },
      win('x', CAB[3], 0.2, 3.6, TOP + 1, 1.2),
      win('z', CAB[2], -3, 1.8, TOP + 1, 1.2),
      win('z', CAB[0], 0.6, 1.2, TOP + 1, 1.2),
      win('x', CAB[1], 1, 2, TOP + 1, 1.2),
    ],
    inside: L.inside,
    outside: L.wall,
  });
  n.push(...walls);

  // ---------------------------------------------------------------- the deck, stairs, rails
  const [RX, RZ] = [HX + 0.2, HZ + 0.2];
  const hole = [-1.9, -3.4, -0.7, STAIR.z1];
  union([[-RX, -RZ, RX, RZ]], [hole], H, TOP, L.deck).forEach((b, k) => add(`roof-${k + 1}`, b));
  n.push({
    type: 'stairs',
    id: 'pilot-stairs',
    color: L.steel,
    pos: [HX - 1.2, 0, -HZ - 3.1],
    size: [2, TOP, 5.8],
  });
  n.push({
    type: 'stairs',
    id: 'pilot-stairs-in',
    color: L.steel,
    pos: [(STAIR.x0 + STAIR.x1) / 2, 0, (STAIR.z0 + STAIR.z1) / 2],
    size: [STAIR.x1 - STAIR.x0, TOP, STAIR.z1 - STAIR.z0],
    thickness: 0.25,
  });
  n.push(...railing('pilot-hole-rail', [-0.64, -3.4], [-0.64, -0.2], TOP, L.white));
  n.push(...railing('pilot-hole-rail-n', [-1.95, -3.46], [-0.64, -3.46], TOP, L.white));
  const parapet = (k, x0, z0, x1, z1) => {
    add(`lookout-rail-${k}`, box(x0, z0, x1, z1, TOP, TOP + 1, L.wall));
    add(
      `lookout-cap-${k}`,
      drawn(
        x0 + (k === 'n' ? 0.03 : -0.03),
        z0 - 0.03,
        x1 + 0.03,
        z1 + 0.03,
        TOP + 1,
        TOP + 1.07,
        L.red,
      ),
    );
  };
  parapet('w', -RX, -RZ, -RX + 0.14, RZ);
  parapet('n', -RX + 0.14, -RZ, HX - 2.4, -RZ + 0.14);
  n.push(...railing('pilot-rail-e', [RX - 0.08, -RZ + 0.1], [RX - 0.08, RZ - 0.08], TOP, L.white));
  n.push(...railing('pilot-rail-s', [RX - 0.08, RZ - 0.08], [-RX + 0.2, RZ - 0.08], TOP, L.white));

  // ---------------------------------------------------------------- the rooms
  // the hall: coats by the door, the notices, a cupboard under the stair, a rail up its side
  put('coat-rack', 1.88, -3.2, 'coats', -90);
  put('water-cooler', 1.65, -0.14, 'cooler', 180);
  put('notice-board', -0.95, -HZ + 0.14, 'notices', 0, 0.3);
  n.push(...railing('pilot-stair-rail', [-0.71, -3.4], [-0.71, -1.55], 0.2, L.white, 1.85));
  add('cupboard', box(-1.88, -1.75, -0.8, -0.12, 0, 1.2, L.timber));
  for (const [k, z] of [-1.3, -0.55].entries()) {
    add(`cupboard-door-${k + 1}`, drawn(-0.8, z - 0.34, -0.78, z + 0.34, 0.1, 1.1, '#7d6249'));
    add(`cupboard-knob-${k + 1}`, drawn(-0.78, z + 0.2, -0.75, z + 0.26, 0.6, 0.66, L.steel));
  }
  // records: the charts' rack, the files, a desk
  put('plan-rack', -2.45, -2.4, 'charts', -90);
  put('filing-cabinet', -HX + 0.5, -3.9, 'files', 90);
  put('filing-cabinet', -HX + 0.5, -3.2, 'files-2', 90);
  put('metal-desk', -4.2, -3.95, 'records-desk');
  // the watch room: the console under the sea window, the chart table, the radios
  put('console-bank', -3, HZ - 0.6, 'console', 180);
  put('office-chair', -3, HZ - 1.6, 'console-chair');
  put('ops-table', -2.35, 1, 'chart-table');
  put('monitor-desk', -HX + 0.6, 2.1, 'desk', 90);
  put('server-rack', -HX + 0.65, HZ - 0.55, 'radio', 90);
  put('notice-board', 1.06, 1.5, 'board', -90, 0.3);
  // the gear room: the suits, the rafts, a pilot's locker
  put('freezer-suit-rail', 3.5, -0.12, 'suits', 180);
  put('liferaft-rack', 4.6, -HZ + 0.6, 'rafts');
  put('footlocker', 2.5, -3.2, 'gear-locker', 90);
  // the mess
  put('kitchen-run', 3.1, 0.44, 'galley');
  put('table-and-chairs', 5.1, 2.7, 'table');
  // the cab: the lookout's desk on the land side, the way from the stair to the door clear
  put('metal-desk', 1.1, CAB[1] + 0.55, 'cab-desk', 0, TOP);
  // the lookout's counter under the sea window: the chart, the radio, the log; a stool, and
  // the long glass on its tripod
  const [cy, cz] = [TOP + 0.9, 0.92];
  add('cab-counter', box(0.4, cz, 2.2, 1.4, TOP, cy - 0.05, L.timber));
  add('cab-counter-top', box(0.36, cz - 0.05, 2.22, 1.4, cy - 0.05, cy, L.steel));
  add('cab-chart', drawn(0.85, cz, 1.5, 1.32, cy, cy + 0.015, '#8fb0bd'));
  add('cab-chart-land', drawn(0.85, cz + 0.05, 1.1, 1.2, cy + 0.015, cy + 0.025, '#c9bd8a'));
  add('cab-radio', drawn(1.7, 1.06, 2.1, 1.36, cy, cy + 0.2, '#2b2f36'));
  add('cab-radio-dial', drawn(1.76, 1.05, 1.92, 1.06, cy + 0.06, cy + 0.15, '#7fc7a4'));
  add('cab-radio-mic', drawn(1.97, 1.02, 2.04, 1.06, cy + 0.04, cy + 0.16, '#15171b'));
  add('cab-log', drawn(0.48, 1, 0.74, 1.2, cy, cy + 0.04, L.red));
  put('bar-stool', 1.2, 0.5, 'cab-stool', 0, TOP);
  const eye = [-0.3, TOP + 1.3, 0.95];
  for (const [k, [dx, dz]] of [
    [-0.3, 0.2],
    [0.3, 0.2],
    [0, -0.3],
  ].entries())
    add(
      `glass-leg-${k + 1}`,
      along([eye[0] + dx, TOP, eye[2] + dz], eye, 0.04, 0.04, L.timber, { collide: false }),
    );
  add(
    'glass-tube',
    along([-0.3, TOP + 1.32, 0.6], [-0.3, TOP + 1.42, 1.3], 0.09, 0.09, '#b08d4a', {
      collide: false,
    }),
  );
  // the signal flags' locker, in its pigeonholes
  add('flag-locker', box(-1.95, -4.3, -0.75, -3.92, TOP, TOP + 1.5, L.timber));
  const flags = [L.red, '#e2c04a', '#3f679c', L.white, '#23252a', L.orange];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) {
      const [x, y] = [-1.89 + c * 0.28, TOP + 0.12 + r * 0.45];
      add(`flag-hole-${r}${c}`, drawn(x, -3.92, x + 0.24, -3.905, y, y + 0.38, '#3a2d22'));
      add(
        `flag-roll-${r}${c}`,
        drawn(x + 0.04, -3.905, x + 0.2, -3.885, y + 0.04, y + 0.22, flags[(r * 5 + c) % 6]),
      );
    }

  // ---------------------------------------------------------------- the cab's roof, the masts
  const eave = [CAB[0] - 0.5, CAB[1] - 0.4, CAB[2] + 0.5, CAB[3] + 0.5];
  add('cab-roof', box(...eave, CAB_TOP, CAB_TOP + 0.2, L.redDark));
  add(
    'cab-hip',
    box(...eave, CAB_TOP + 0.2, CAB_TOP + 1.1, L.red, { top: [1.4, eave[3] - eave[1] - 3.6] }),
  );
  const mz = (CAB[1] + CAB[3]) / 2;
  const peak = CAB_TOP + 1.1;
  add('mast', drawn(0.09, mz - 0.06, 0.21, mz + 0.06, peak, peak + 3.2, L.white));
  add('radar', drawn(-0.85, mz - 0.12, 1.15, mz + 0.12, peak + 1.5, peak + 1.68, L.orange));
  add('mast-yard', drawn(-0.6, mz - 0.03, 0.9, mz + 0.03, peak + 2.5, peak + 2.56, L.white));
  // the flag on the deck's west corner, white over red
  const [fx, fz] = [-RX + 0.35, RZ - 0.4];
  add('flagpole', box(fx - 0.06, fz - 0.06, fx + 0.06, fz + 0.06, TOP, TOP + 5, L.white));
  add(
    'flag-white',
    drawn(fx - 1.56, fz - 0.02, fx - 0.06, fz + 0.02, TOP + 4.4, TOP + 4.9, '#f2f2ee'),
  );
  add(
    'flag-red',
    drawn(fx - 1.56, fz - 0.02, fx - 0.06, fz + 0.02, TOP + 3.9, TOP + 4.4, '#b3382c'),
  );

  // ---------------------------------------------------------------- the outside
  const d = dresser({ id: 'pilot', nodes: walls, rooms, colors: [L.wall] });
  for (const f of d.faces) {
    if (f.yb > 1) {
      d.cover(f, f.yb, f.yt, 0.03, L.white, 'cab');
      d.cover(f, f.yb, f.yb + 0.5, 0.05, L.red, 'cab-base');
      d.trims(f, { color: L.red, p: 0.07 });
    } else {
      d.cover(f, 0, 0.75, 0.04, L.red, 'base');
      d.cover(f, 0.75, 0.83, 0.06, L.white, 'course');
      d.trims(f, { color: L.white, p: 0.08, sill: L.white });
    }
    d.bars(f, { color: L.white, pane: 0.9 });
  }
  const [wx, wz] = [HX + 0.1, HZ + 0.1];
  d.corners(cornersOf([-wx, -wz, wx, wz]), 0, H, L.white);
  d.corners(
    cornersOf([CAB[0] - 0.1, CAB[1] - 0.1, CAB[2] + 0.1, CAB[3] + 0.1]),
    TOP,
    CAB_TOP,
    L.red,
  );
  // a red band round the deck's edge
  for (const b of [
    [-RX - 0.03, -RZ - 0.03, RX + 0.03, -RZ],
    [-RX - 0.03, RZ, RX + 0.03, RZ + 0.03],
    [-RX - 0.03, -RZ, -RX, RZ],
    [RX, -RZ, RX + 0.03, RZ],
  ])
    d.put(drawn(...b, H + 0.02, TOP - 0.02, L.red), 'band');
  // hoods over the outside doors
  d.put(drawn(0.2, -wz - 0.8, 1.8, -wz, 2.42, 2.54, L.red), 'hood');
  d.put(drawn(2.1, wz, 3.7, wz + 0.7, 2.42, 2.54, L.red), 'hood');
  d.put(drawn(wx, -3.35, wx + 0.7, -1.85, 2.42, 2.54, L.red), 'hood');
  // its name, to the land and to the extraction
  d.letters(d.face('-z', 1, -HZ), 'PILOTS', -1.45, 2.42, 0.1, L.red, 0.02);
  d.letters(d.face('+x', 1, HX), 'PILOTS', 0.1, 2.46, 0.08, L.red, 0.02);
  // life rings by the doors to the water
  const ring = (x, z, east) => {
    for (const [r, off, color] of [
      [0.36, 0.06, L.orange],
      [0.2, 0.09, L.wall],
    ])
      d.put(
        {
          type: 'cylinder',
          pos: east ? [x + off / 2, 1.35 - off / 2, z] : [x, 1.35 - off / 2, z + off / 2],
          radius: r,
          height: off,
          sides: 12,
          ...(east ? { roll: 90 } : { pitch: 90 }),
          color,
          collide: false,
        },
        'ring',
      );
  };
  ring(wx, -0.1, true);
  ring(0.4, wz, false);

  // ---------------------------------------------------------------- the grounds
  add('apron-n', drawn(-0.6, -10.6, 4.1, -wz - 0.06, 0, 0.03, L.pave));
  put('park-bench', -3.4, -5.25, 'bench', 180);
  put('quay-davit', -4.5, 10.8, 'davit', -90);
  put('mooring-winch', 3.4, 10.4, 'winch', 180);
  // the pilot boat alongside the south quay, its deck low, its house filling it: no way on
  const z = 14.8;
  add('boat-hull', box(-5, z - 1.3, 3, z + 1.3, -2.4, -0.7, '#24324a'));
  add('boat-bow', box(3, z - 0.85, 4.6, z + 0.85, -2.2, -0.7, '#24324a'));
  add('boat-boot', drawn(-5.03, z - 1.33, 3.03, z + 1.33, -1.65, -1.45, L.red));
  add('boat-house', box(-3.4, z - 1, 1.2, z + 1, -0.7, 1.4, L.orange));
  add('boat-glass', drawn(-2.6, z - 1.03, 1.23, z + 1.03, 0.5, 1.05, '#3a5566'));
  add('boat-roof', box(-3.6, z - 1.1, 1.4, z + 1.1, 1.4, 1.52, L.white));
  add('boat-mast', drawn(-1.05, z - 0.05, -0.95, z + 0.05, 1.52, 3.4, L.white));
  for (const x of [-3.5, 2])
    add(
      `boat-fender-${x < 0 ? 1 : 2}`,
      drawn(x - 0.2, z - 1.55, x + 0.2, z - 1.3, -1.6, -0.8, '#23252a'),
    );
  return [...n, ...d.out];
}
