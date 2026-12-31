// Calder's mechanic depot (CA-15), built for scripts/gen-calder.mjs from the plan the user approved
// (scripts/calder-depot-plan.mjs: its rooms, ways through and every piece of furniture are read from
// there, so change the plan, not this builder). The city's bus works, on the old garage's plot:
// - the bus hall in the north and the service hall, paint booth and body shop in the south are open
//   to the roof (a car lift is taller than the deck); between them the counter, the stores, the
//   machine shop and the crew's rooms stand under a parking deck;
// - the ramp climbs to the deck from the service hall, the stair from the lobby; the bridge leaves
//   the deck for the offices' west stair. The works over the deck are a sealed mass: no roof to
//   perch on;
// - nothing opens toward the extract on West Avenue: the windows on that side are over head height.
// Its outside is scripts/calder-depot-exterior.mjs. No loot here (scripts/calder-loot.mjs). Map meters.
import { DEPOT, FOOT, RAMP, STAIR } from './calder-depot-plan.mjs';
import { depotExterior, sawtooth } from './calder-depot-exterior.mjs';
import { fitting } from './calder-lights.mjs';
import { PARTS_KEY } from './calder-loot.mjs';
import { along, box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

/** Floor to floor: the depot's deck and the offices' floor 2 are level. */
export const DECK = 3.6;
/** The bridge's clear width between the depot and the offices. */
export const BRIDGE = { x0: 134.1, x1: 139.9, z0: 214.2, z1: 216.5 };

const C = {
  brick: '#8b6e5e',
  inside: '#cfcabd',
  dado: '#64736e',
  trim: '#a39d90',
  floor: '#85837b',
  deck: '#8a8983',
  ramp: '#8b8a85',
  ceiling: '#a9a69c',
  beam: '#98958b',
  line: '#c9a53a',
  pale: '#dcd8cc',
  door: '#4d5f63',
  steel: '#565c61',
  crane: '#c08a2e',
  dark: '#2f3236',
  glass: '#c2cdc8',
  lamp: '#f3efdf',
};
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];

/** `street`: the block slab's top. */
export function depot(street) {
  const F = street;
  const U = F + DECK;
  const CEIL = U - 0.3;
  const TOP = U + 3.2;
  const id = (s) => `depot-${s}`;
  const [GROUND, UPPER] = DEPOT.floors;
  const [X0, Z0, X1, Z1] = FOOT;

  // ------------------------------------------------------------ rooms and walls
  /** Open to the roof, or the deck's height. */
  const TALL = new Set(['bus', 'service', 'paint', 'body']);
  const isTall = (r) => TALL.has(r.key) || r.kind === 'stairwell';
  const ground = GROUND.rooms.map((r) => ({ r: r.rect, yb: F, yt: isTall(r) ? TOP : CEIL }));
  const deck = UPPER.rooms.find((r) => r.key === 'deck').rect;
  const spaces = [...ground, { r: deck, yb: U, yt: TOP }];

  const op = (axis, c, at, w, y, h, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
  /** The vehicle doors' heights by their place on the plan: buses, vans, a pallet of stock. */
  const HIGH = { '102,190': 3.9, '102,204': 3.9, '127,184': 3.9, '118,258': 3.6, '134,254': 3, '134,230': 2.7 };
  const RAMP_DOOR = `${(RAMP[0] + RAMP[2]) / 2},236`;
  const through = (d, y) => {
    const [c, at] = line(d);
    const key = `${d.x},${d.z}`;
    if (y === F && HIGH[key]) return op(d.axis, c, at, d.w, y, HIGH[key]);
    if (key === '134,215.35') return op(d.axis, c, at, d.w, y, 2.4);
    if (d.style === 'open') return op(d.axis, c, at, d.w, y, d.w >= 4 ? 2.9 : 2.5);
    const lock = d.style === 'locked' ? { key: PARTS_KEY, name: 'Parts store' } : {};
    return op(d.axis, c, at, d.w, y, 2.2, { door: { color: C.door, ...lock } });
  };
  const upperDoors = UPPER.doors.map((d) => {
    const [c, at] = line(d);
    // the ramp's mouth is one opening from the hall's floor to over the deck
    if (`${d.x},${d.z}` === RAMP_DOOR) return op(d.axis, c, at, d.w, F, DECK + 2.6);
    // the overlook: over a waist wall
    if (d.z === 208 && d.w > 6) return op(d.axis, c, at, d.w, U + 1.1, 1.5);
    return through(d, U);
  });
  const glass = (axis, c, at, w, y, h) => op(axis, c, at, w, y, h, { glass: C.glass });
  const HALL = F + 4.5; // the halls' high windows, over the vehicle doors
  const windows = [
    glass('x', 208, 119.9, 1.6, F + 0.9, 1.3), // the foreman's, onto the bus hall
    glass('x', 236, 127.6, 3, U + 1.1, 1.2), // from the deck into the paint booth
    ...[106.5, 113.5, 120.4].map((x) => glass('x', Z0, x, 4.6, HALL, 1.5)),
    glass('z', X1, 189.6, 7, HALL, 1.5),
    glass('z', X1, 203, 6, HALL, 1.5),
    ...[241, 247.4, 253.8].map((z) => glass('z', X0, z, 4.6, HALL, 1.5)),
    glass('x', Z1, 108, 6, HALL, 1.5),
    glass('x', Z1, 129.5, 5, HALL, 1.5),
    glass('z', X1, 241, 5, HALL, 1.5),
    glass('z', X1, 248, 5, HALL, 1.5),
    glass('z', X0, 210.7, 2.8, F + 0.9, 1.4), // the parts counter's shop window
    glass('z', X1, 212.9, 1.4, F + 1, 1.1), // the crew's
    glass('z', X1, 220.8, 3.6, F + 2.2, 0.8),
    glass('z', X1, 225.6, 3.6, F + 2.2, 0.8),
    // the deck's: over head height, for light
    ...[213, 221, 229].map((z) => glass('z', X0, z, 5, U + 1.9, 0.9)),
    ...[222, 230].map((z) => glass('z', X1, z, 5, U + 1.9, 0.9)),
  ];
  const openings = [...GROUND.doors.map((d) => through(d, F)), ...upperDoors, ...windows];
  const walls = roomWalls({ rooms: spaces, openings, inside: C.inside, outside: C.brick }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  const sealed = GROUND.rooms.filter((r) => r.kind === 'sealed').map((r) => JSON.stringify(r.rect));
  const trims = wallTrims({ walls, spaces: spaces.filter((s) => !sealed.includes(JSON.stringify(s.r)) || s.yb !== F), ground: F, id: id('trim'), dado: C.dado, trim: C.trim }).filter((n) => n.color === C.dado); // outside: calder-depot-exterior

  // ------------------------------------------------------------ floors, the ramp, the stair
  const [rx0, rz0, rx1, rz1] = RAMP;
  const [sx0, sz0, sx1, sz1] = STAIR;
  const [, , , wellZ] = GROUND.rooms.find((r) => r.kind === 'stairwell').rect;
  const floors = [
    drawn(...out(FOOT, 0.096), F, F + 0.04, C.floor, { id: id('floor') }),
    ...union([[X0 - 0.1, 208.1, X1 + 0.1, 235.9]], [RAMP, [125.9, 208.1, X1 + 0.1, wellZ + 0.1]], CEIL, U, C.deck).map((n, k) => ({ id: id(`deck-${k + 1}`), ...n })),
    box(sx1, sz0, X1 - 0.1, sz1, CEIL, U, C.deck, { id: id('stair-landing') }),
    // solid under the stair's head: no pocket to get shut in
    box(sx1, sz0, X1 - 0.1, sz1, F, CEIL, C.inside, { id: id('stair-end') }),
    { id: id('ramp'), type: 'ramp', pos: [(rx0 + rx1) / 2, F, (rz0 + rz1) / 2], size: [rx1 - rx0, DECK, rz1 - rz0], yaw: 180, color: C.ramp },
    { id: id('stair'), type: 'stairs', pos: [(sx0 + sx1) / 2, F, (sz0 + sz1) / 2], size: [sz1 - sz0, DECK, sx1 - sx0], yaw: 90, steps: 20, color: C.steel },
    // the ramp's parapets on the deck
    box(rx0 - 0.2, rz0, rx0, rz1, U, U + 1, C.trim, { id: id('parapet-w') }),
    box(rx1, rz0, rx1 + 0.2, rz1, U, U + 1, C.trim, { id: id('parapet-e') }),
  ];

  // the works' floor over the deck and the south halls: concrete on downstand beams
  const slabs = [[X0 + 0.1, 208.1, X1 - 0.1, 235.9], [X0 + 0.1, 236.1, 124.9, Z1 - 0.1], [125.1, 236.1, X1 - 0.1, 245.9], [125.1, 246.1, X1 - 0.1, Z1 - 0.1]];
  slabs.forEach(([a, b, c, d], k) => {
    // round the stairwell's own walls
    const holes = k ? [] : [[125.9, 208.1, X1 + 0.1, wellZ + 0.1]];
    floors.push(...union([[a, b, c, d]], holes, TOP - 0.08, TOP, C.ceiling, { collide: false }).map((n, i) => ({ id: id(`ceiling-${k + 1}-${i + 1}`), ...n })));
    const n = Math.round((d - b) / 5.4);
    for (let i = 1; i < n; i++) {
      const z = b + ((d - b) * i) / n;
      floors.push(drawn(a, z - 0.18, c, z + 0.18, TOP - 0.42, TOP - 0.08, C.beam, { id: id(`ceiling-beam-${k + 1}-${i}`) }));
    }
  });

  // ------------------------------------------------------------ columns, from the plan's
  const columns = [];
  for (const [f, y0] of [[GROUND, F], [UPPER, U]])
    for (const r of f.rooms)
      for (const t of r.things.filter((q) => !q.prefab && q.tall)) {
        const [a, b, c, d] = t.rect;
        const n = columns.length / 2 + 1;
        columns.push(
          box(a, b, c, d, y0, TOP, C.trim, { id: id(`column-${n}`) }),
          drawn(a - 0.03, b - 0.03, c + 0.03, d + 0.03, y0 + 0.1, y0 + 1, C.line, { id: id(`column-guard-${n}`) }),
        );
      }

  // ------------------------------------------------------------ what's overhead and on the floors
  const fit = [];
  const put = (name, n) => fit.push({ id: id(`fit-${name}-${fit.length + 1}`), ...n });
  const lamp = (x, z, y, long = 'z', len = 2.4, strength = 1) => {
    const [w, d] = long === 'z' ? [0.14, len / 2] : [len / 2, 0.14];
    put('lamp', drawn(x - w, z - d, x + w, z + d, y - 0.1, y, C.steel));
    put('lamp', fitting([x - w + 0.03, z - d + 0.05, x + w - 0.03, z + d - 0.05], y - 0.1, C.lamp, F, strength));
  };
  // the traveling crane over the stripping line: rails, brackets, the girder, its trolley and hook
  for (const x of [120.8, 133.5]) {
    put('crane-rail', drawn(x - 0.14, 184.1, x + 0.14, 207.9, 5.5, 5.85, C.steel));
    for (const z of [184.5, 190.1, 195.9, 202.1, 207.5]) put('crane-bracket', drawn(x - 0.1, z - 0.12, x + 0.1, z + 0.12, 5.2, 5.5, C.dark));
  }
  put('crane-girder', drawn(120.6, 200.3, 133.7, 200.75, 5.85, 6.4, C.crane));
  put('crane-end', drawn(120.6, 199.7, 121, 201.35, 5.86, 6.2, C.dark));
  put('crane-end', drawn(133.3, 199.7, 133.7, 201.35, 5.86, 6.2, C.dark));
  put('crane-trolley', drawn(126.4, 199.95, 127.6, 201.1, 6.41, 6.75, C.dark));
  put('crane-hoist', drawn(126.65, 200, 127.35, 200.29, 5.7, 6.5, C.steel));
  for (const x of [126.8, 127.2]) put('crane-cable', drawn(x - 0.02, 200.12, x + 0.02, 200.16, 4.5, 5.7, C.dark));
  put('crane-block', drawn(126.7, 200.02, 127.3, 200.26, 4.2, 4.5, C.crane));
  put('crane-hook', drawn(126.95, 200.1, 127.05, 200.18, 3.95, 4.2, C.dark));
  // the pipes that feed the halls: air along the south wall, water beside it, and drops to the lifts
  put('air', drawn(102.3, 257.72, 124.7, 257.8, 4.1, 4.18, '#3f6f8f'));
  for (const z of [241.4, 247.2, 253]) put('air', drawn(102.13, z + 0.7, 102.2, z + 0.77, 1.2, 4.1, '#3f6f8f'));
  put('air', drawn(102.13, 236.2, 102.21, 257.7, 4.1, 4.18, '#3f6f8f'));
  put('air', drawn(133.8, 184.3, 133.88, 195.6, 3.6, 3.68, '#3f6f8f'));
  // the booth's duct: from the extract wall up through the roof
  put('duct', drawn(131.4, 236.15, 132.6, 236.75, 3.95, TOP, C.trim));
  // lamps: hung under the deck, and high in the halls
  for (const [x, z, l] of [[108.4, 211.4], [108.4, 218.4], [108.6, 225.4, 'x'], [108.6, 233.2, 'x'], [118, 211, 'x'], [123.4, 213.4], [130, 214.2, 'x'], [125.4, 222.4], [125.4, 230.4], [130.6, 226.4]]) lamp(x, z, CEIL, l);
  // the bus hall's: under the beams its skylights stand on, over the crane
  for (const x of [107, 115, 123, 131]) for (const z of [190, 196, 202]) lamp(x, z, TOP - 0.45, 'x', 3, 3.5);
  for (const [x, z] of [[107, 241.4], [107, 247.2], [107, 253], [118.6, 241.4], [118.6, 250.4], [129.4, 240.4], [129.4, 251.6]]) {
    lamp(x, z, 5.6, 'x', 3, 3);
    for (const o of [-1.2, 1.2]) put('hanger', drawn(x + o - 0.015, z - 0.015, x + o + 0.015, z + 0.015, 5.6, TOP, C.dark));
  }
  for (const [x, z] of [[108, 212], [108, 224], [108, 233], [126, 214], [126, 227], [130, 233]]) lamp(x, z, TOP - 0.42, 'x', 3);

  // painted on the floors
  const floorY = F + 0.04;
  const mark = (x0, z0, x1, z1, color = C.line, y = floorY) => put('mark', drawn(x0, z0, x1, z1, y, y + 0.008, color));
  // the bus bays' edges, and their numbers inside the doors
  for (const z of [187.4, 193.6, 200.4, 207.4]) mark(103, z - 0.06, 118.4, z + 0.06);
  // the stripping line's edges
  for (const x of [124.9, 129.1]) mark(x - 0.06, 187.6, x + 0.06, 201.2);
  // the service lane, from the street to the ramp
  for (const x of [115.4, 120.6]) if (x > 116) mark(x - 0.06, 236.4, x + 0.06, 257.6);
  mark(114, 243, 114.12, 251);
  // a drain across each vehicle door
  for (const [x, z] of [[102.7, 190], [102.7, 204]]) mark(x - 0.12, z - 2, x + 0.12, z + 2, C.dark);
  mark(124.9, 184.6, 129.1, 184.84, C.dark);
  mark(115.6, 257.2, 120.4, 257.44, C.dark);
  // the lift bays'
  for (const z of [238.4, 244.3, 250.1, 255.9]) mark(103.4, z - 0.05, 111.6, z + 0.05);
  // the deck's bays
  for (const z of [213.9, 216.9, 219.9, 222.9, 225.9, 228.9, 232, 235.2]) mark(102.3, z - 0.05, 107, z + 0.05, C.pale, U);
  for (const z of [219, 222.2, 225.1, 228.1, 231.2, 235.2]) mark(129.2, z - 0.05, 133.7, z + 0.05, C.pale, U);
  // stenciled over the doorways inside, so a player learns the place
  const say = (text, x, z, y, to, cell = 0.05) => paint(text, { at: [x, y, z], out: to, cell, color: C.dado, off: 0, depth: 0.015 }).forEach((n) => put('stencil', n));
  say('PARTS', 108, 207.9, F + 2.75, [0, -1], 0.08);
  say('CREW - STAIRS', 122.6, 207.9, F + 2.75, [0, -1], 0.05);
  say('MACHINE SHOP', 124.4, 217.9, F + 2.65, [0, -1], 0.04);
  say('PARTS STORE', 105, 220.9, F + 2.45, [0, -1], 0.05);
  say('TIRES', 108.6, 236.1, F + 3.05, [0, 1], 0.08);
  say('PAINT', 124.9, 240.6, F + 2.5, [-1, 0], 0.08);
  say('BODY SHOP', 124.9, 252, F + 3.15, [-1, 0], 0.08);
  say('DECK PARKING', 118, 236.1, F + 6.33, [0, 1], 0.07);

  // ------------------------------------------------------------ furniture (no loot: calder-loot)
  // every piece is the plan's, named depot-<room>-<prefab>-<n>
  const furniture = [];
  const count = new Map();
  const place = (room, name, x, z, yaw, y) => {
    const k = `${room}-${name}`;
    count.set(k, (count.get(k) ?? 0) + 1);
    furniture.push(prefab(name, x, z, { id: id(`${k}-${count.get(k)}`), ...(yaw ? { yaw } : {}) }, y));
  };
  for (const [f, y] of [[GROUND, F], [UPPER, U]])
    for (const r of f.rooms) for (const t of r.things.filter((q) => q.prefab)) place(r.key, t.prefab, t.at[0], t.at[1], t.yaw, y);
  // what stands with its back on a wall
  place('paint', 'booth-filter-wall', 132, 236.1, 0, F);
  place('foreman', 'notice-board', 118.2, 213.88, 180, F);

  // ------------------------------------------------------------ the bridge: its deck, waist walls, roof on posts
  const { x0, x1, z0, z1 } = BRIDGE;
  const bridge = [
    box(x0, z0 - 0.2, x1, z1 + 0.2, CEIL, U, C.steel, { id: id('bridge-deck') }),
    box(x0, z0 - 0.2, x1, z1 + 0.2, U + 2.6, U + 2.8, C.steel, { id: id('bridge-roof') }),
  ];
  for (const [k, z] of [z0 - 0.2, z1].entries()) {
    bridge.push(box(x0, z, x1, z + 0.2, U, U + 1.15, C.steel, { id: id(`bridge-wall-${k + 1}`) }));
    for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1])
      bridge.push(box(x - 0.1, z, x + 0.1, z + 0.2, U + 1.15, U + 2.6, C.steel, { id: id(`bridge-post-${k + 1}-${Math.round(x)}`) }));
  }

  return group('depot', [
    group('depot-inside', [...walls, ...trims, ...floors, ...columns]),
    group('depot-fittings', fit),
    group('depot-furniture', furniture),
    group('depot-bridge', bridge),
    group('depot-roof', sawtooth({ TOP, C, along })),
    group('depot-outside', depotExterior({ F, TOP, walls, spaces, brick: C.brick })),
  ]);
}
