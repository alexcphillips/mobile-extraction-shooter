// Calder's bank (roadmap EV-0), built for scripts/gen-calder.mjs from the plan the user approved
// (scripts/calder-bank-plan.mjs: its rooms, ways through and every piece are read from there, so
// change the plan, not this builder). Two buildings on East Avenue with the truck court between,
// joined only underground:
// - the old hall in the south: a double-height banking hall with a gallery over the tellers, offices
//   north of it, the marble stair down to the vaults;
// - the secure wing in the north: screening, the cash hall, the guards, and its own stair down;
// - the vault level under both, in terrain holes: its walls run up to the street, its ceilings fill
//   between them, and the block slab above is open only over the three stairs (`bankOpenings`).
// The second vault is shut in every raid until the bank job event is built (EV-1): the drill the plan
// shows isn't placed, and the round door fills the doorway its wall already has.
// The outside is scripts/calder-bank-exterior.mjs. No loot here (scripts/calder-loot.mjs). Map meters.
import { BANK, FEATURE, FOOT, SECURE, STAFF, WEST } from './calder-bank-plan.mjs';
import { bankExterior } from './calder-bank-exterior.mjs';
import { fitting } from './calder-lights.mjs';
import { DEPOSIT_KEY } from './calder-loot.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { wallTrims } from './mapkit/trims.mjs';

const C = {
  stone: '#b3ada0',
  concrete: '#8f918d',
  inside: '#d6cebc',
  wingInside: '#c4c8c4',
  dado: '#5f5a4e',
  wingDado: '#5d6b70',
  floor: '#b9b09d',
  wingFloor: '#84878a',
  tile: '#a9b0ae',
  carpet: '#5a4a42',
  ceiling: '#cbc5b6',
  beam: '#b9b2a2',
  vault: '#8b9094',
  vaultFloor: '#6f7376',
  marble: '#c3beb3',
  steel: '#565c61',
  bronze: '#6b5638',
  brass: '#b08d45',
  wood: '#4f3a2a',
  door: '#4d5f63',
  walnut: '#553a2a',
  panel: '#674938',
  vaultDado: '#4f6068',
  lamp: '#f3efdf',
  asphalt: '#4a4d50',
  line: '#c9a53a',
  iron: '#2f3438',
  glass: '#c2cdc8',
};
const [STREET, GALLERY, VAULT] = BANK.floors;
const out = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];
const roomAt = (f, key) => f.rooms.find((r) => r.key === key);
const COURT = roomAt(STREET, 'court').rect;
const HALL = roomAt(STREET, 'hall').rect;
const MANAGER = roomAt(GALLERY, 'manager').rect;
/** The two buildings' outlines on the street. */
export const WING = [FOOT[0], FOOT[1], FOOT[2], COURT[1]];
export const OLD = [FOOT[0], COURT[3], FOOT[2], FOOT[3]];
/** The vault floor, below the block slab's top. */
export const RISE = 4;
/** The vault level's rooms and stairwells: the terrain is dug out under these only. */
const BELOW = VAULT.rooms.filter((r) => r.kind !== 'sealed').map((r) => r.rect);
const WELLS = [SECURE, STAFF, FEATURE];

/** Where the vault's stairs open in the street slab. */
export const bankOpenings = () => WELLS.map((r) => ({ r }));

/** Terrain cells under the bank to leave out: every one a vault room reaches into. */
export function bankHoles(origin, cell) {
  const cells = new Set();
  for (const [x0, z0, x1, z1] of BELOW)
    for (let i = Math.floor((x0 - origin[0]) / cell); i * cell + origin[0] < x1; i++)
      for (let j = Math.floor((z0 - origin[1]) / cell); j * cell + origin[1] < z1; j++) cells.add(`${i},${j}`);
  return [...cells].map((k) => k.split(',').map(Number));
}

/** `street`: the block slab's top. */
export function bank(street) {
  const F = street;
  const V = F - RISE;
  const U = F + 3.6; // the gallery's floor
  const CEIL = U - 0.3;
  const TOP = U + 3.4; // the manager's ceiling
  const HALL_TOP = F + 8;
  const ROOF = 10.6;
  const WING_TOP = F + 3.9;
  const id = (s) => `bank-${s}`;
  const op = (axis, c, at, w, y, h, extra = {}) => ({ axis, c, at, w, y, h, ...extra });
  const line = (d) => (d.axis === 'x' ? [d.z, d.x] : [d.x, d.z]);
  const inside = (d, [x0, z0, x1, z1]) => d.x > x0 - 0.1 && d.x < x1 + 0.1 && d.z > z0 - 0.1 && d.z < z1 + 0.1;

  // ------------------------------------------------------------ the street floor and the gallery
  /** Taller ways through, by their place on the plan: the front, the side doors, the dock. */
  const HIGH = { '258,190.5': 3.4, '248,196': 2.9, '240,160': 3.2, '244.6,168': 2.7 };
  const through = (d, y) => {
    const [c, at] = line(d);
    const high = y === F && HIGH[`${d.x},${d.z}`];
    if (high) return op(d.axis, c, at, d.w, y, high);
    if (d.style !== 'door') return op(d.axis, c, at, d.w, y, d.w > 2 ? 2.6 : 2.4);
    return op(d.axis, c, at, d.w, y, 2.2, { door: { color: d.z < COURT[1] ? C.door : C.wood } });
  };
  const glass = (axis, c, at, w, y, h) => op(axis, c, at, w, y, h, { glass: C.glass });
  const ground = STREET.rooms.filter((r) => r.kind !== 'sealed' && r.key !== 'court');
  const wingRooms = ground.filter((r) => r.rect[3] <= COURT[1]).map((r) => ({ r: r.rect, yb: F, yt: WING_TOP }));
  const oldRooms = [
    ...ground
      .filter((r) => r.rect[1] >= COURT[3])
      .map((r) => ({ r: r.rect, yb: F, yt: r.key === 'hall' ? HALL_TOP : r.kind === 'stairwell' ? TOP : CEIL })),
    { r: MANAGER, yb: U, yt: TOP },
  ];
  const isStaff = (d) => d.x === (STAFF[0] + STAFF[2]) / 2 && d.z === HALL[1];
  const streetDoors = STREET.doors.filter((d) => !(inside(d, COURT) && d.axis === 'z')); // the gates: below
  const windows = STREET.windows.map((w) => {
    const [c, at] = line(w);
    // the hall's stand tall; the guards' looks onto the court
    const tall = inside(w, HALL);
    return glass(w.axis, c, at, w.w, F + 1.1, tall ? 4 : 1.6);
  });
  const wingWalls = roomWalls({
    rooms: wingRooms,
    openings: [...streetDoors.filter((d) => inside(d, WING)).map((d) => through(d, F)), ...windows.filter((_, k) => inside(STREET.windows[k], WING))],
    inside: C.wingInside,
    outside: C.concrete,
  }).map((n, k) => ({ id: id(`wing-wall-${k + 1}`), ...n }));
  const oldWalls = roomWalls({
    rooms: oldRooms,
    openings: [
      // the staff stair's way in from behind the tellers and its way out on the gallery stand over
      // each other in one wall: one tall opening, the gallery's floor filled across it below
      ...streetDoors.filter((d) => inside(d, OLD)).map((d) => (isStaff(d) ? op('x', d.z, d.x, d.w, F, U - F + 2.5) : through(d, F))),
      ...GALLERY.doors.filter((d) => !isStaff(d) && d.w < 10).map((d) => through(d, U)),
      ...windows.filter((_, k) => inside(STREET.windows[k], OLD)),
      ...GALLERY.windows.map((w) => glass(w.axis, ...line(w), w.w, U + 0.9, 1.7)),
      // high over the hall, where the street's windows leave room
      glass('z', HALL[2], 194.2, 1.6, F + 4.6, 2.2),
      glass('z', HALL[2], 188, 1.4, F + 4.6, 2.2),
      glass('x', HALL[3], 245, 2, F + 4.6, 2.2),
      glass('x', HALL[3], 238, 1.6, F + 4.6, 2.2),
    ],
    inside: C.inside,
    outside: C.stone,
  }).map((n, k) => ({ id: id(`wall-${k + 1}`), ...n }));
  const trims = [
    ...wallTrims({ walls: wingWalls, spaces: wingRooms, ground: F, id: id('wing-trim'), dado: C.wingDado, trim: C.wingDado }),
    ...wallTrims({ walls: oldWalls, spaces: oldRooms, ground: F, id: id('trim'), dado: C.dado, trim: C.dado }),
  ].filter((n) => n.color === C.dado || n.color === C.wingDado);

  // ------------------------------------------------------------ floors, ceilings, the solid over them
  const shells = [];
  const lay = (name, rects, holes, y0, y1, color, extra = {}) =>
    shells.push(...union(rects, holes, y0, y1, color, extra).map((n, k) => ({ id: id(`${name}-${k + 1}`), ...n })));
  const flat = { collide: false };
  const wc = STREET.rooms.filter((r) => r.kind === 'restroom').map((r) => r.rect);
  lay('floor', [out(OLD, 0.1)], [...WELLS, ...wc], F, F + 0.04, C.floor, flat);
  lay('tile', wc, [], F, F + 0.04, C.tile, flat);
  lay('wing-floor', [out(WING, 0.1)], WELLS, F, F + 0.04, C.wingFloor, flat);
  lay('court', [[COURT[0] - 0.1, COURT[1] + 0.1, COURT[2] + 0.1, COURT[3] - 0.1]], [], F, F + 0.02, C.asphalt, flat);
  const wells = STREET.rooms.filter((r) => r.kind === 'stairwell' && r.rect[1] >= COURT[3]).map((r) => out(r.rect, 0.1));
  lay('slab', [out(OLD, 0.1)], [out(HALL, 0.1), ...wells], CEIL, U, C.ceiling);
  lay('upper', [out(OLD, 0.1)], [out(HALL, 0.1), ...wells, out(MANAGER, 0.1)], U, TOP, C.stone);
  lay('over', [out(OLD, 0.1)], [out(HALL, 0.1)], TOP, ROOF, C.stone);
  shells.push(
    box(...out(HALL, 0.1), HALL_TOP, ROOF, C.ceiling, { id: id('hall-ceiling') }),
    box(...out(WING, 0.1), WING_TOP, ROOF + 1.6, C.concrete, { id: id('wing-mass') }),
  );
  // the gallery: its floor over the tellers' backs, its stone parapet, and the sill of the staff stair's way out
  const edge = roomAt(GALLERY, 'gallery').rect[3];
  const [gx0, gx1] = [HALL[0] + 0.1, HALL[2] - 0.1];
  shells.push(
    box(gx0, HALL[1] + 0.1, gx1, edge + 0.1, CEIL, U, C.ceiling, { id: id('gallery-floor') }),
    box(gx0, edge - 0.1, gx1, edge + 0.1, U, U + 1, C.marble, { id: id('gallery-parapet') }),
    drawn(gx0, edge - 0.14, gx1, edge + 0.16, U + 1, U + 1.08, C.bronze, { id: id('gallery-rail') }),
    drawn(gx0, edge + 0.1, gx1, edge + 0.15, CEIL - 0.05, U + 0.08, C.beam, { id: id('gallery-band') }),
    box(STAFF[0] + 0.2, STAFF[3], STAFF[2] - 0.2, HALL[1] + 0.1, CEIL, U, C.ceiling, { id: id('gallery-sill') }),
  );
  // the hall's pillars, where the plan stands them, and the beams they carry
  const pillars = roomAt(STREET, 'hall').things.filter((t) => !t.prefab && !t.name).map((t) => t.rect);
  pillars.forEach(([x0, z0, x1, z1], k) =>
    shells.push(
      box(x0, z0, x1, z1, F, HALL_TOP, C.marble, { id: id(`pillar-${k + 1}`) }),
      drawn(x0 - 0.07, z0 - 0.07, x1 + 0.07, z1 + 0.07, F, F + 0.55, C.dado, { id: id(`pillar-${k + 1}-foot`) }),
      drawn(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, HALL_TOP - 0.75, HALL_TOP - 0.4, C.brass, { id: id(`pillar-${k + 1}-head`) }),
    ),
  );
  for (const [k, z] of [187, 193].entries()) shells.push(drawn(gx0, z - 0.25, gx1, z + 0.25, HALL_TOP - 0.4, HALL_TOP, C.beam, { id: id(`hall-beam-${k + 1}`) }));
  for (const [k, x] of [243.4, 250].entries()) shells.push(drawn(x - 0.24, HALL[1] + 0.1, x + 0.24, HALL[3] - 0.1, HALL_TOP - 0.36, HALL_TOP, C.beam, { id: id(`hall-cross-${k + 1}`) }));

  // ------------------------------------------------------------ the vault level
  const below = roomWalls({
    rooms: BELOW.map((r) => ({ r, yb: V, yt: 0 })),
    openings: VAULT.doors.map((d) => {
      const [c, at] = line(d);
      if (d.style !== 'locked') return op(d.axis, c, at, d.w, V, 2.4);
      // the key's door; the other is the second vault's, filled by its round door
      return d.z > COURT[3]
        ? op(d.axis, c, at, d.w, V, 2.2, { door: { color: C.bronze, name: 'Safe deposit room', key: DEPOSIT_KEY } })
        : op(d.axis, c, at, d.w, V, 2.2);
    }),
    inside: C.vault,
    outside: C.vault,
  }).map((n, k) => ({ id: id(`vault-wall-${k + 1}`), ...n }));
  const vault = [
    ...below,
    // the floors out to the walls' middles, so two meet in the doorway between them
    ...BELOW.map((r, k) => box(...r, V - 0.4, V, C.vaultFloor, { id: id(`vault-floor-${k + 1}`) })),
    ...union(BELOW.map((r) => out(r, -0.1)), WELLS, V + 2.9, 0, C.vault).map((n, k) => ({ id: id(`vault-ceiling-${k + 1}`), ...n })),
    // solid under the wing stair's head: no pocket to get shut in
    box(FOOT[0] + 0.1, SECURE[1], SECURE[0], SECURE[3], V, V + 2.9, C.vault, { id: id('wing-stair-end') }),
  ];
  const flight = (name, [x0, z0, x1, z1], y, rise, yaw, color, extra = {}) => ({
    id: id(name),
    type: 'stairs',
    pos: [(x0 + x1) / 2, y, (z0 + z1) / 2],
    size: yaw % 180 ? [z1 - z0, rise, x1 - x0] : [x1 - x0, rise, z1 - z0],
    ...(yaw ? { yaw } : {}),
    steps: Math.round(rise / 0.18),
    color,
    ...extra,
  });
  vault.push(
    flight('wing-stair', SECURE, V, RISE, -90, C.steel),
    flight('staff-stair-down', STAFF, V, RISE, 0, C.vault),
    flight('marble-stair', FEATURE, V, RISE, 0, C.marble),
  );
  const stairs = [
    // over the flight down: a slab, open under it
    flight('staff-stair-up', STAFF, F, U - F, 0, C.marble, { thickness: 0.35 }),
    flight('west-stair', WEST, F, U - F, 90, C.marble),
  ];
  const [fx0, fz0, fx1, fz1] = FEATURE;
  const belowTrims = wallTrims({ walls: below, spaces: BELOW.map((r) => ({ r, yb: V, yt: 0 })), ground: V, id: id('vault-trim'), dado: C.vaultDado, trim: C.vaultDado });
  const rails = [
    ...railing(id('rail-marble-w'), [fx0 - WELL_LIP, fz0 - WELL_LIP], [fx0 - WELL_LIP, fz1], F, C.brass),
    ...railing(id('rail-marble-e'), [fx1 + WELL_LIP, fz0 - WELL_LIP], [fx1 + WELL_LIP, fz1], F, C.brass),
    ...railing(id('rail-marble-n'), [fx0 + 0.02, fz0 - WELL_LIP], [fx1 - 0.02, fz0 - WELL_LIP], F, C.brass),
  ];

  // ------------------------------------------------------------ the truck court: walls and gates to the street and the alley
  const court = [];
  const gates = STREET.doors.filter((d) => inside(d, COURT) && d.axis === 'z');
  for (const g of gates) {
    const side = g.x === FOOT[0] ? 'w' : 'e';
    const inward = side === 'w' ? 1 : -1;
    const [a, b] = [g.z - g.w / 2, g.z + g.w / 2];
    for (const [k, [z0, z1]] of [[COURT[1] + 0.1, a], [b, COURT[3] - 0.1]].entries()) {
      court.push(
        box(g.x - 0.1, z0, g.x + 0.1, z1, F, F + 3, C.concrete, { id: id(`court-wall-${side}-${k + 1}`) }),
        drawn(g.x - 0.16, z0, g.x + 0.16, z1, F + 3, F + 3.14, C.stone, { id: id(`court-coping-${side}-${k + 1}`) }),
      );
      // the gate's leaf, folded back against the court's side: iron bars
      const z = k ? b + 0.06 : a - 0.06;
      const x = (u) => g.x + inward * (0.16 + u);
      const bar = (u0, u1, y0, y1, w, name) => court.push(box(Math.min(x(u0), x(u1)), z - w, Math.max(x(u0), x(u1)), z + w, F + y0, F + y1, C.iron, { id: id(`gate-${side}-${k + 1}-${name}`) }));
      for (const [n, y] of [[1, 0.12], [2, 1.35], [3, 2.5]]) bar(0, 2.4, y, y + 0.09, 0.03, `rail-${n}`);
      for (let i = 0; i <= 10; i++) bar(i * 0.234, i * 0.234 + 0.06, 0.05, 2.75, 0.02, `bar-${i + 1}`);
    }
    court.push(drawn(g.x - 0.12, a, g.x + 0.12, b, F + 0.02, F + 0.03, C.iron, { id: id(`gate-track-${side}`) }));
  }
  // the dock's edge and the trucks' lane, painted
  const mark = (name, x0, z0, x1, z1) => court.push(drawn(x0, z0, x1, z1, F + 0.02, F + 0.028, C.line, { id: id(`court-${name}`) }));
  mark('dock', 238, 160.2, 242, 160.4);
  mark('lane-1', 230.8, 161.55, 241, 161.67);
  mark('lane-2', 230.8, 164.35, 241, 164.47);

  // ------------------------------------------------------------ what's overhead, and the signs
  const fit = [];
  const put = (name, n) => fit.push({ id: id(`fit-${name}-${fit.length + 1}`), ...n });
  const lamp = (x, z, y, long = 'x', len = 2.4) => {
    const [w, d] = long === 'z' ? [0.14, len / 2] : [len / 2, 0.14];
    put('lamp', drawn(x - w, z - d, x + w, z + d, y - 0.1, y, C.steel));
    put('lamp', fitting([x - w + 0.03, z - d + 0.03, x + w - 0.03, z + d - 0.03], y - 0.1, C.lamp, F));
  };
  for (const [x, z] of [[240.4, 151.4], [246, 151.4], [240.4, 156.4], [246, 156.4], [254, 152], [254, 156.4], [232, 155.6]]) lamp(x, z, WING_TOP);
  for (const [x, z, l] of [[243, 170.4], [243, 174.6], [254.4, 173, 'z'], [233, 175.2], [230.4, 169.8, 'z'], [235.4, 169.8, 'z'], [232, 184.4], [232, 192], [242, 180.4], [252, 180.4]]) lamp(x, z, CEIL, l);
  lamp(254.4, 173, TOP);
  const DEEP = V + 2.9;
  for (const [x, z, l] of [[239.4, 151], [245.4, 151.6], [239.4, 157], [245.6, 157], [252, 152.8], [243, 160.8], [243, 164.5], [243, 168.3], [243, 172.6], [240.4, 178.4], [245.8, 178.4], [240.4, 182.6], [253, 179.6], [253, 183], [253, 186.6]]) lamp(x, z, DEEP, l);
  const say = (text, x, z, y, to, cell = 0.07, color = C.brass) => paint(text, { at: [x, y, z], out: to, cell, color, off: 0, depth: 0.02 }).forEach((n) => put('sign', n));
  say('SAFE DEPOSIT', 247.9, 181.4, V + 2.42, [-1, 0], 0.05);
  say('LEDGERS', 245.6, 176.1, V + 2.5, [0, 1], 0.05);
  say('VAULTS', 229.2, 151.1, F + 2.6, [0, 1], 0.07, C.steel);
  say('ACCOUNTS', 236.1, 184, F + 2.85, [1, 0], 0.08);
  say('CASH', 236.1, 190, F + 2.85, [1, 0], 0.08);
  say('LOANS', 255.4, 178.1, F + 2.45, [0, 1], 0.06);
  // the marble stair's name, by its head: on the south wall's bare stretch, clear of the window
  say('VAULTS', 237.75, 195.9, F + 2.4, [0, -1], 0.07);
  put('carpet', drawn(243.7, 176.2, 247.9, 184.8, V, V + 0.02, C.carpet));
  // a runner from the front doors to the tellers' queue
  put('runner', drawn(244.4, 189.4, 257.8, 191.6, F + 0.04, F + 0.05, C.carpet));

  // ------------------------------------------------------------ furniture (no loot: calder-loot)
  // every piece is the plan's, named bank-<room>-<prefab>-<n>
  const furniture = [];
  const deep = [];
  const count = new Map();
  for (const [f, y, list] of [[STREET, F, furniture], [GALLERY, U, furniture], [VAULT, V, deep]])
    for (const r of f.rooms)
      for (const t of r.things.filter((q) => q.prefab)) {
        // only in a raid whose event is the bank job (EV-1)
        if (t.prefab === 'vault-drill') continue;
        const k = `${r.key}-${t.prefab}`;
        count.set(k, (count.get(k) ?? 0) + 1);
        const name = id(`${k}-${count.get(k)}`);
        // the viewing booths' screens: the bank's own joinery, up to a head's height and over
        if (r.key === 'lobby' && t.prefab === 'display-partition') {
          const [a, b, c, d] = t.rect;
          const x = (a + c) / 2;
          list.push(
            box(x - 0.06, b, x + 0.06, d, y, y + 2.3, C.walnut, { id: name }),
            drawn(x - 0.09, b, x + 0.09, d, y + 2.3, y + 2.36, C.brass, { id: `${name}-cap` }),
            drawn(x - 0.08, b, x + 0.08, d, y, y + 0.14, C.bronze, { id: `${name}-foot` }),
          );
          // raised panels, each side
          for (const i of [0, 1, 2]) {
            const z = b + ((i + 0.5) * (d - b)) / 3;
            list.push(drawn(x - 0.075, z - 0.4, x + 0.075, z + 0.4, y + 0.35, y + 2, C.panel, { id: `${name}-panel-${i + 1}` }));
          }
          continue;
        }
        list.push(prefab(t.prefab, t.at[0], t.at[1], { id: name, ...(t.yaw ? { yaw: t.yaw } : {}) }, y));
      }
  // and the one between the two booths
  for (const t of roomAt(VAULT, 'lobby').things.filter((q) => !q.prefab)) {
    const [a, b, c, d] = t.rect;
    deep.push(box(a, b, c, d, V, V + 2.3, C.walnut, { id: id('booth-divider') }), drawn(a, b - 0.03, c, d + 0.03, V + 2.3, V + 2.36, C.brass, { id: id('booth-divider-cap') }));
  }
  furniture.push(prefab('chandelier', 249.6, 190, { id: id('hall-chandelier') }, HALL_TOP - 0.36));
  put('lamp', fitting([249.45, 189.85, 249.75, 190.15], HALL_TOP - 0.36 - 1.33, C.lamp, F, 4));
  const [key, second] = [VAULT.doors.find((d) => d.style === 'locked' && d.z > COURT[3]), VAULT.doors.find((d) => d.style === 'locked' && d.z < COURT[1])];
  deep.push(
    prefab('vault-door-frame', key.x, key.z, { id: id('deposit-frame'), yaw: -90 }, V),
    prefab('vault-door-round', second.x - 0.1, second.z, { id: id('second-vault-door'), yaw: -90 }, V),
  );

  return group('bank', [
    group('bank-wing', [...wingWalls]),
    group('bank-ground', [...oldWalls, ...trims, ...shells, ...stairs, ...rails]),
    group('bank-court', court),
    group('bank-vault', [...vault, ...belowTrims, ...deep]),
    group('bank-fittings', fit),
    group('bank-furniture', furniture),
    group('bank-outside', bankExterior({ F, ROOF, WING, OLD, wing: { walls: wingWalls, spaces: wingRooms, color: C.concrete }, old: { walls: oldWalls, spaces: oldRooms, color: C.stone } })),
  ]);
}
