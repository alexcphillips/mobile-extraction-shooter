// The Port's car park (the user's call: the empty lot east of the Maintenance Facility, at the
// junction of the long avenue, the center road and the south road), used by gen-port.mjs.
// Shared parking for the facility, the Ferry Terminal and the Back Lane, built as a one-level
// deck that fills the lot from the facility's alley to the south road, so the lot stops being
// an open square and the junction gets a fight beside it:
//
// - The ground floor is a low hall of columns and parked cars, walled on all sides: two drive
//   aisles either side of a double row, a row along each long wall. The walls to the avenue
//   (north) and the facility's alley (west) have slits at chest height to peek through. Ways
//   in: the vehicle entrance off the south road, the vehicle exit to the south, a walk-through
//   gap facing the facility's east door, the cash van's hole, and the stair cores' doors.
// - The cash van is crashed into the north wall (port-coast.mjs, placed by gen-port): its nose
//   through a hole into the east aisle, rear doors to the junction. The hole is wider than the
//   van, so a gap beside its nose is a way into the hall right at the loot.
// - Three ways up, so the roof is never a trap: a walled stair core at the north-west corner
//   (reached from the hall only), another at the south-west corner (its door toward the
//   Back Lane), and the car ramp along the east wall, open to the hall below.
// - The roof deck is open, at 3.2 m (a drop you can take), behind a waist-high parapet: an
//   exposed perch over the junction and the facility's alley, seen from three roads. The core
//   huts, parked cars and a sandbag nest facing the junction are its cover. The huts' roofs
//   are out of reach from the parapet and the cars.
// - The alley between the deck and the facility is a service alley: a skip against the deck
//   (where the user put it) and a drum rack against the facility, staggered, so no line runs
//   its length. The facility's east door and the deck's walk-through gap face each other
//   across it, offset round the skip, so it's a way between the two with no line through.
// - The barrier line (the user's call): tall T-walls from the dorms' south wall across the
//   long avenue to the deck's north wall, and two across the alley's north end. The avenue
//   no longer runs through here: its long line is cut, and the way west from the junction is
//   through the deck and the facility, round the Back Lane, or round the dorms. The T-walls
//   are too tall to climb from anything beside them (the deck's parapet included).
//
// Built in its own frame: x east, z south (the map's axes), origin at the deck's middle on
// the ground. Loot: scripts/port-loot.mjs.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

/**
 * The deck's half extents (x, z), the alley's clear width from the deck's west wall to the
 * facility's east wall, the van's hole in the north wall (its middle along x and width), and
 * the barrier line: where the T-walls run (x, from the dorms' south wall face at z `from`
 * to the deck), in the map.
 */
export const CARPARK = {
  HX: 17.5,
  HZ: 13.75,
  ALLEY: 3.33,
  HOLE: { at: 6.3, w: 5.2 },
  BARRIER: { x: 197.7, from: 199.6 },
};
const TWALL = 1.5; // a t-wall section's length
const ROOF = 3.2;
const SLAB = 0.3;
const PARAPET = ROOF + 1.1;
// The cores' huts stand 3 m over the roof: out of reach from the parapet (a 4.3 m top) or a
// car on the roof, so nobody stands on one over a 6 m drop.
const CORE = ROOF + 3;
const RISE_GOING = 1.6; // stairs: run per meter of rise
const RAMP_GOING = 6; // the car ramp, 1:6

/**
 * The car park's own look (the user's call: not the facility's style): precast concrete,
 * blue and white parking signs, yellow and black only where a real car park has it.
 */
const PRECAST = {
  wall: '#a8a296', // the panels
  column: '#bdb7ab', // the expressed columns, a shade lighter
  slab: '#86817a', // the slab edge's band
  coping: '#cbc6ba',
  brick: '#7b4b3b', // the stair towers
  glass: '#5d7b8c',
  sign: '#2f5fa8',
  white: '#eeece6',
  yellow: '#e3b72b',
  black: '#26282b',
  line: '#e6e3da', // bay lines
  light: '#efeee4',
  exit: '#3e9a5a',
};
const VENT = [2.15, 2.7]; // the vent band's sill and head: over head height, under the slab
const MOD = 5.6; // the facade's module

/**
 * The north, south and east walls' facade layout, in the deck's frame: each side's line,
 * its outer face, the spans along it that are the stair cores' (left to the brick), the
 * pilasters' places and the vent slots between them, clear of every opening.
 */
function facadeSides({ HX, HZ, CW, RAMP_FOOT, openings }) {
  const spec = [
    // the east wall's vents only over the ramp's low end, where it's under 0.35 m
    { id: 'n', axis: 'x', c: -HZ, out: -1, a: -HX + CW, b: HX, ventFrom: -Infinity },
    { id: 's', axis: 'x', c: HZ, out: 1, a: -HX + CW, b: HX, ventFrom: -Infinity },
    { id: 'e', axis: 'z', c: HX, out: 1, a: -HZ, b: HZ, ventFrom: RAMP_FOOT - 0.35 * RAMP_GOING },
  ];
  return spec.map((sd) => {
    const ops = openings
      .filter((o) => o.axis === sd.axis && Math.abs(o.c - sd.c) < 1e-6)
      .map((o) => [o.at - o.w / 2, o.at + o.w / 2, o.y, o.y + o.h]);
    const len = sd.b - sd.a;
    const n = Math.max(1, Math.round(len / MOD));
    const marks = Array.from({ length: n + 1 }, (_, k) => sd.a + (len * k) / n);
    const pilasters = marks
      .slice(1, -1)
      .filter((m) => !ops.some(([p, q]) => m > p - 0.5 && m < q + 0.5));
    const vents = [];
    for (let k = 0; k < n; k++) {
      // the module less the openings (any height: openings on a line may not overlap along it)
      let free = [[Math.max(marks[k] + 0.6, sd.ventFrom), marks[k + 1] - 0.6]];
      for (const [p, q] of ops)
        free = free.flatMap(([u, v]) =>
          [
            [u, Math.min(v, p - 0.4)],
            [Math.max(u, q + 0.4), v],
          ].filter(([x, y]) => y - x > 0),
        );
      const best = free.sort((f, g) => g[1] - g[0] - (f[1] - f[0]))[0];
      if (best && best[1] - best[0] >= 1.8) {
        const w = Math.min(3.2, best[1] - best[0]);
        const m = (best[0] + best[1]) / 2;
        vents.push([m - w / 2, m + w / 2]);
      }
    }
    return { ...sd, face: sd.c + sd.out * 0.1, ops, pilasters, vents };
  });
}

/** The car park deck: walls, roof slab, stairs, ramp, dressing and the alley's. */
export function carPark({ C, at }) {
  const { HX, HZ, ALLEY, HOLE, BARRIER } = CARPARK;
  const concrete = '#8f8d87';
  const inside = '#7b7a75';
  const steel = C.fence;
  const out = [];

  // ------------------------------------------------------------ the shell
  // Stair cores: 2.2 m wide along the west wall, at both ends. Each flight is straight, its
  // foot at the outer end (by the south core's outside door) and its top on a landing at the core's inner
  // end, where a door opens onto the roof.
  const CW = 2.2;
  const CL = 9;
  const RUN = ROOF * RISE_GOING;
  const cores = [
    { id: 'n', r: [-HX, -HZ, -HX + CW, -HZ + CL], dir: 1 }, // foot north, climbs south
    { id: 's', r: [-HX, HZ - CL, -HX + CW, HZ], dir: -1 }, // foot south, climbs north
  ];
  // The ramp: along the east wall, its foot at the south end, climbing north to the roof.
  const RAMP_W = 3.9;
  const RX = [HX - 0.1 - RAMP_W, HX - 0.1];
  const RAMP_FOOT = HZ - 1.5;
  const RAMP_TOP = RAMP_FOOT - ROOF * RAMP_GOING;

  const openings = [
    // north wall (the avenue): two chest-high slits, the van's hole
    { axis: 'x', c: -HZ, at: -9, w: 3, y: 1.1, h: 0.8 },
    { axis: 'x', c: -HZ, at: -1.5, w: 3, y: 1.1, h: 0.8 },
    { axis: 'x', c: -HZ, at: HOLE.at, w: HOLE.w, y: 0, h: ROOF - SLAB },
    // east wall (the south road): the vehicle entrance, north of the ramp
    { axis: 'z', c: HX, at: -10.5, w: 5, y: 0, h: 2.6 },
    // south wall: the south core's outside door, the vehicle exit
    { axis: 'x', c: HZ, at: -HX + CW / 2, w: 1.1, y: 0, h: 2.1, door: { color: steel } },
    { axis: 'x', c: HZ, at: 7, w: 5, y: 0, h: 2.6 },
    // west wall (the alley): a walk-through gap just south of the facility's east door, past
    // the skip, and a slit. The north core has no outside door (the user's call): it's
    // reached from the hall.
    { axis: 'z', c: -HX, at: 3.4, w: 2.2, y: 0, h: 2.6 },
    { axis: 'z', c: -HX, at: -2.6, w: 2.2, y: 1.1, h: 0.8 },
    // the cores' doors into the hall (at their feet) and onto the roof (at their tops)
    { axis: 'z', c: -HX + CW, at: -HZ + 0.9, w: 1.1, y: 0, h: 2.1, door: { color: steel } },
    { axis: 'z', c: -HX + CW, at: HZ - 0.9, w: 1.1, y: 0, h: 2.1, door: { color: steel } },
    { axis: 'x', c: -HZ + CL, at: -HX + CW / 2, w: 1.1, y: ROOF, h: 2.1, door: { color: steel } },
    { axis: 'x', c: HZ - CL, at: -HX + CW / 2, w: 1.1, y: ROOF, h: 2.1, door: { color: steel } },
  ];
  // The facade's module: pilasters at most MOD apart along the north, south and east walls
  // (the west faces the alley), where no opening is; between them, a vent slot high under
  // the ceiling (over head height, so the hall's sightlines don't change) wherever the wall
  // is free, as an open car park's ventilation band.
  const sides = facadeSides({ HX, HZ, CW, RAMP_FOOT, openings });
  for (const sd of sides)
    for (const [a, b] of sd.vents)
      openings.push({
        axis: sd.axis,
        c: sd.c,
        at: (a + b) / 2,
        w: b - a,
        y: VENT[0],
        h: VENT[1] - VENT[0],
      });
  out.push(
    ...roomWalls({
      floor: inside,
      inside: concrete,
      outside: PRECAST.wall,
      rooms: [
        { r: [-HX, -HZ, HX, HZ], yb: 0, yt: PARAPET },
        ...cores.map((c) => ({ r: c.r, yb: 0, yt: CORE })),
      ],
      openings,
    }),
  );

  // The roof slab, less the ramp's opening and the cores' stair holes.
  const holes = [[RX[0], RAMP_TOP, HX, HZ]];
  for (const c of cores) {
    const [x0, z0, x1, z1] = c.r;
    holes.push(c.dir > 0 ? [x0, z0, x1, z0 + 1.5 + RUN] : [x0, z1 - 1.5 - RUN, x1, z1]);
  }
  out.push(
    ...union([[-HX, -HZ, HX, HZ]], holes, ROOF - SLAB, ROOF, inside).map((n, k) =>
      ided(`carpark-roof-${k + 1}`, n),
    ),
  );
  // The cores' roofs.
  for (const c of cores)
    out.push(
      ided(
        `carpark-core-${c.id}-roof`,
        box(c.r[0] - 0.1, c.r[1] - 0.1, c.r[2] + 0.1, c.r[3] + 0.1, CORE, CORE + 0.2, steel),
      ),
    );

  // Columns along both edges of the middle double row (x −5.5 to 4.5), between the aisles.
  const COL_X = [-5.6, 4.6];
  const COL_Z = [-9.5, -2.5, 4.5, 11];
  for (const x of COL_X)
    for (const z of COL_Z)
      out.push(
        ided(
          `carpark-column-${x < 0 ? 'w' : 'e'}${COL_Z.indexOf(z) + 1}`,
          box(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, ROOF - SLAB, concrete),
        ),
      );

  // ------------------------------------------------------------ the ways up
  for (const c of cores) {
    const [x0, z0, x1, z1] = c.r;
    const foot = c.dir > 0 ? z0 + 1.5 : z1 - 1.5;
    const top = foot + c.dir * RUN;
    out.push({
      type: 'stairs',
      id: `carpark-stairs-${c.id}`,
      color: steel,
      pos: [(x0 + x1) / 2, 0, (foot + top) / 2],
      ...(c.dir < 0 ? { yaw: 180 } : {}),
      size: [CW - 0.2, ROOF, RUN],
    });
    // the landing at the top, solid down to the ground (no sealed pocket under it); the
    // roof slab lies over it
    const [la, lb] = c.dir > 0 ? [top, z1 - 0.11] : [z0 + 0.11, top];
    out.push(
      ided(`carpark-landing-${c.id}`, box(x0 + 0.11, la, x1 - 0.11, lb, 0, ROOF - SLAB, inside)),
    );
  }
  out.push({
    type: 'ramp',
    id: 'carpark-ramp',
    color: inside,
    pos: [(RX[0] + RX[1]) / 2, 0, (RAMP_FOOT + RAMP_TOP) / 2],
    yaw: 180,
    size: [RAMP_W, ROOF, RAMP_FOOT - RAMP_TOP],
  });

  // ------------------------------------------------------------ the ground floor
  // Rows: along the west wall (between the cores' hall doors), the middle double row, and
  // along the ramp's side. The bays are filled unevenly so no row is a wall. A car abandoned
  // across the west aisle and the pay station with its cones in the east aisle break the
  // aisles' lines; the east aisle's north end stays clear behind the van's hole.
  const car = (id, x, z, yaw, y = 0, extra = {}) =>
    prefab('car', x, z, { id: `carpark-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y);
  out.push(
    car('car-w1', -12.9, -8.2, 90),
    car('car-w2', -12.9, -2.6, 90),
    car('car-w3', -13.0, 6.4, 86),
    car('car-m1', -3.0, -6.0, 90),
    car('car-m2', -3.0, 2.0, 90),
    car('car-m3', -3.1, 7.4, 95),
    car('car-m4', 2.0, -0.8, -90),
    car('car-m5', 2.0, 9.6, -90),
    car('car-e1', 11.4, -2.4, -90),
    car('car-e2', 11.3, 5.6, -94),
    car('car-aisle', -8.0, 1.0, 28),
    prefab('ticket-machine', 4.6, 0.6, { id: 'carpark-pay' }),
    prefab('traffic-cone', 6.6, 2.8, { id: 'carpark-cone-1' }),
    prefab('traffic-cone', 7.6, 3.6, { id: 'carpark-cone-2' }),
    prefab('skip-bin', 7.0, 8.4, { id: 'carpark-skip', yaw: 70 }),
    // the van's hole: broken wall inside it, kept clear of the gaps beside the van's nose
    ided('carpark-rubble-1', box(1.9, -13.1, 2.9, -12.4, 0, 0.35, concrete)),
    ided('carpark-rubble-2', box(9.6, -12.9, 10.4, -12.2, 0, 0.3, concrete)),
    ided('carpark-rubble-3', box(5.4, -11.2, 6.2, -10.6, 0, 0.25, concrete)),
  );

  // ------------------------------------------------------------ the roof
  out.push(
    car('roof-car-1', -11.4, -1.0, 90, ROOF),
    car('roof-car-2', -3.0, 4.0, 96, ROOF),
    car('roof-car-3', -1.5, -8.5, 180, ROOF),
    car('roof-car-4', 6.0, 3.0, -90, ROOF),
    car('roof-car-5', 7.4, 10.2, 0, ROOF),
    // the nest in the north-east corner, facing the junction
    prefab('sandbag-wall', 11.8, -12.9, { id: 'carpark-nest-n' }, ROOF),
    prefab('sandbag-wall', 8.6, -10.6, { id: 'carpark-nest-w', yaw: 90 }, ROOF),
    prefab('ac-condenser', -6.0, 12.2, { id: 'carpark-plant-1' }, ROOF),
    prefab('street-lamp', -4.0, -13.2, { id: 'carpark-lamp-n' }, ROOF),
    prefab('street-lamp', 3.0, 13.2, { id: 'carpark-lamp-s' }, ROOF),
    prefab('street-lamp', -14.2, 1.2, { id: 'carpark-lamp-w' }, ROOF),
    prefab('street-lamp', 12.6, -1.5, { id: 'carpark-lamp-e' }, ROOF),
  );

  // ------------------------------------------------------------ the alley
  // The facility's east wall face is ALLEY off the deck's west wall face. The skip against
  // the deck (the user's spot) and the drum rack against the facility overlap across the
  // alley, clear of the facility's east door and its breach further south.
  const AX = -HX - 0.1 - ALLEY;
  out.push(
    prefab('skip-bin', -HX - 1.1, 0.5, { id: 'carpark-alley-skip', yaw: 90 }, 0.03),
    prefab('drum-rack', AX + 0.78, 7.2, { id: 'carpark-alley-drums' }),
  );

  out.push(...carParkLook({ HX, HZ, CW, CL, cores, sides, RAMP_TOP, openings }));

  // ------------------------------------------------------------ the barrier line
  // T-walls (faces ±x, so yaw 90 runs a line along z) from the dorms' south wall face to the
  // deck's north wall face, spread to fill it exactly: the joints open by a centimeter or
  // two, far too narrow to pass. Its x is east of the deck's north-west corner, so the line
  // closes on the deck's wall, not beside it.
  const bx = BARRIER.x - at[0];
  const [z0, z1] = [BARRIER.from - at[1], -HZ - 0.1];
  const n = Math.floor((z1 - z0) / TWALL);
  const step = n > 1 ? (z1 - z0 - TWALL) / (n - 1) : 0;
  for (let k = 0; k < n; k++)
    out.push(prefab('t-wall', bx, z0 + TWALL / 2 + k * step, { id: `barrier-${k + 1}`, yaw: 90 }));
  // Across the alley's north end, south of the facility's north-east corner: two sections
  // filling the alley's width with the joints at the walls a few centimeters wide.
  const ZA = -7.95;
  const pad = (ALLEY - 2 * TWALL) / 2;
  for (let k = 0; k < 2; k++)
    out.push(
      prefab('t-wall', AX + pad + TWALL / 2 + k * TWALL, ZA, { id: `barrier-alley-${k + 1}` }),
    );
  return out;
}

/**
 * The car park's dressing, in its frame: the precast facade (expressed columns, the slab
 * edge's band, coping), the stair towers in brick with glass strips, the signs (a pylon P at
 * the junction corner, the entrance's board and its height bar), and inside, bay lines,
 * column guards, ceiling lights and exit signs; bay lines on the roof. Drawn, except the
 * columns (they look structural) and the pylon's post.
 */
function carParkLook({ HX, HZ, CW, cores, sides, RAMP_TOP, openings }) {
  const out = [];
  let k = 0;
  const put = (node) => out.push({ id: `carpark-look-${++k}`, ...node });
  const d = (x0, z0, x1, z1, y0, y1, col, extra) => put(drawn(x0, z0, x1, z1, y0, y1, col, extra));
  // a skin on a side's outer face over [a, b] along it, [y0, y1] up, standing off by p
  const skin = (sd, a, b, y0, y1, p, col, extra = {}) => {
    const [f0, f1] = sd.out > 0 ? [sd.face, sd.face + p] : [sd.face - p, sd.face];
    if (sd.axis === 'x') d(a, f0, b, f1, y0, y1, col, extra);
    else d(f0, a, f1, b, y0, y1, col, extra);
  };
  const clear = (sd, a, b, y0, y1) => {
    let runs = [[a, b]];
    for (const [p, q, oy0, oy1] of sd.ops)
      if (oy0 < y1 && oy1 > y0)
        runs = runs.flatMap(([u, v]) =>
          [
            [u, Math.min(v, p - 0.05)],
            [Math.max(u, q + 0.05), v],
          ].filter(([x, y]) => y - x > 0.05),
        );
    return runs;
  };

  // ---- the facade
  for (const sd of sides) {
    for (const [a, b] of clear(sd, sd.a, sd.b, 2.75, 3.25))
      skin(sd, a, b, 2.75, 3.25, 0.06, PRECAST.slab);
    skin(sd, sd.a, sd.b, PARAPET, PARAPET + 0.08, 0.05, PRECAST.coping);
    for (const m of sd.pilasters)
      skin(sd, m - 0.22, m + 0.22, 0, PARAPET, 0.12, PRECAST.column, { collide: true });
  }
  // the parapet's coping on its inner side too, over the deck
  d(-HX + CW, -HZ + 0.1, HX - 0.1, -HZ + 0.15, PARAPET, PARAPET + 0.08, PRECAST.coping);
  d(-HX + CW, HZ - 0.15, HX - 0.1, HZ - 0.1, PARAPET, PARAPET + 0.08, PRECAST.coping);

  // ---- the stair towers: brick on every face that shows, a glass strip up the outer end
  for (const c of cores) {
    const [x0, z0, x1, z1] = c.r;
    const outer = c.dir > 0 ? z0 : z1; // the end on the deck's outer wall
    const inner = c.dir > 0 ? z1 : z0;
    const so = c.dir > 0 ? -1 : 1;
    const B = 0.04;
    // the outer end, full height, round the south tower's door
    const door = openings.find(
      (o) => o.axis === 'x' && Math.abs(o.c - outer) < 1e-6 && o.at > x0 && o.at < x1,
    );
    const fo = outer + so * 0.1;
    const [o0, o1] = so < 0 ? [fo - B, fo] : [fo, fo + B];
    if (door) {
      d(x0 - 0.1, o0, door.at - door.w / 2, o1, 0, CORE, PRECAST.brick);
      d(door.at + door.w / 2, o0, x1 + 0.1, o1, 0, CORE, PRECAST.brick);
      d(door.at - door.w / 2, o0, door.at + door.w / 2, o1, door.h, CORE, PRECAST.brick);
    } else d(x0 - 0.1, o0, x1 + 0.1, o1, 0, CORE, PRECAST.brick);
    const [g0, g1] = so < 0 ? [fo - B - 0.03, fo - B] : [fo + B, fo + B + 0.03];
    d(
      (x0 + x1) / 2 - 0.3,
      g0,
      (x0 + x1) / 2 + 0.3,
      g1,
      door ? 2.6 : 0.9,
      CORE - 0.4,
      PRECAST.glass,
    );
    // the west face (the alley), round the north tower's door
    const wdoor = openings.find(
      (o) =>
        o.axis === 'z' &&
        Math.abs(o.c + HX) < 1e-6 &&
        o.at > Math.min(z0, z1) &&
        o.at < Math.max(z0, z1),
    );
    const wx = [-HX - 0.1 - B, -HX - 0.1];
    if (wdoor) {
      d(wx[0], z0, wx[1], wdoor.at - wdoor.w / 2, 0, CORE, PRECAST.brick);
      d(wx[0], wdoor.at + wdoor.w / 2, wx[1], z1, 0, CORE, PRECAST.brick);
      d(wx[0], wdoor.at - wdoor.w / 2, wx[1], wdoor.at + wdoor.w / 2, wdoor.h, CORE, PRECAST.brick);
    } else d(wx[0], z0, wx[1], z1, 0, CORE, PRECAST.brick);
    // the hut's faces over the deck: the east side, and the inner end round the roof door
    d(x1 + 0.1, z0, x1 + 0.1 + B, z1, ROOF, CORE, PRECAST.brick);
    const fi = inner - so * 0.1;
    const [i0, i1] = so < 0 ? [fi, fi + B] : [fi - B, fi];
    const rd = -HX + CW / 2;
    d(x0, i0, rd - 0.55, i1, ROOF, CORE, PRECAST.brick);
    d(rd + 0.55, i0, x1, i1, ROOF, CORE, PRECAST.brick);
    d(rd - 0.55, i0, rd + 0.55, i1, ROOF + 2.1, CORE, PRECAST.brick);
    // the exit sign over the tower's hall door, inside
    const hz = c.dir > 0 ? -HZ + 0.9 : HZ - 0.9;
    d(x1 + 0.1, hz - 0.3, x1 + 0.16, hz + 0.3, 2.3, 2.52, PRECAST.exit);
  }

  // ---- the signs
  // A white P on a sign's face: `face` maps (u to the viewer's right, v up) to a drawn box
  // on that face; the stem on the left, the bowl at the top right. h is its height.
  const letterP = (face, u0, v0, h) => {
    const t = h * 0.18;
    const w = h * 0.62;
    face(u0, u0 + t, v0, v0 + h); // the stem
    face(u0 + t, u0 + w, v0 + h - t, v0 + h); // the bowl's top
    face(u0 + w - t, u0 + w, v0 + h * 0.45, v0 + h - t); // its side
    face(u0 + t, u0 + w - t, v0 + h * 0.45, v0 + h * 0.45 + t); // its foot
  };
  // the pylon at the junction corner: a post and a blue board facing north and south (the
  // junction and the south road), a white P on each face
  const [px, pz] = [HX + 1.3, -HZ - 1.3];
  put({
    type: 'cylinder',
    pos: [px, 0, pz],
    radius: 0.09,
    height: 5.2,
    color: PRECAST.black,
    sides: 8,
  });
  // thicker than the post, which else shows through its faces
  d(px - 0.75, pz - 0.12, px + 0.75, pz + 0.12, 3.6, 5.1, PRECAST.sign);
  for (const s of [1, -1]) {
    // the viewer's right on the south face (s 1) is +x, on the north face −x
    const f = pz + s * 0.12;
    const [z0, z1] = s > 0 ? [f, f + 0.01] : [f - 0.01, f];
    letterP(
      (u0, u1, v0, v1) => {
        const [xa, xb] = [px + s * u0, px + s * u1].sort((p, q) => p - q);
        d(xa, z0, xb, z1, v0, v1, PRECAST.white);
      },
      -0.33,
      3.85,
      1.0,
    );
  }
  // the entrance: a blue board on the parapet over it (on the east face, the viewer's right
  // is −z), a P and two lines of lettering after it; the height bar hung outside it
  const ent = openings.find((o) => o.axis === 'z' && Math.abs(o.c - HX) < 1e-6 && o.y === 0);
  const ef = HX + 0.1;
  d(ef + 0.06, ent.at - 2.6, ef + 0.16, ent.at + 2.6, 3.35, 4.2, PRECAST.sign);
  const east = (u0, u1, v0, v1) =>
    d(ef + 0.16, ent.at - u1, ef + 0.17, ent.at - u0, v0, v1, PRECAST.white);
  letterP(east, -2.35, 3.5, 0.55);
  east(-1.5, 2.2, 3.85, 3.95);
  east(-1.5, 1.2, 3.6, 3.7);
  const bar = [ef + 0.45, ef + 0.6];
  for (let j = 0; j < 10; j++) {
    const a = ent.at - 2.5 + j * 0.5;
    d(bar[0], a, bar[1], a + 0.5, 2.25, 2.4, j % 2 ? PRECAST.black : PRECAST.yellow);
  }
  for (const z of [ent.at - 2.3, ent.at + 2.3])
    d(ef, z - 0.03, bar[1], z + 0.03, 2.4, 2.45, PRECAST.black);

  // ---- inside: column guards, ceiling lights, bay lines
  for (const x of [-5.6, 4.6])
    for (const z of [-9.5, -2.5, 4.5, 11]) {
      d(x - 0.27, z - 0.27, x + 0.27, z + 0.27, 0.06, 0.9, PRECAST.yellow);
      d(x - 0.28, z - 0.28, x + 0.28, z + 0.28, 0.42, 0.58, PRECAST.black);
    }
  for (const x of [-8, 7.5])
    for (let z = -11; z <= 11; z += 5.5)
      d(
        x - 0.15,
        z - 0.7,
        x + 0.15,
        z + 0.7,
        ROOF - SLAB - 0.05,
        ROOF - SLAB - 0.01,
        PRECAST.light,
      );
  const lines = (x0, x1, zs, y) => {
    for (const z of zs) d(x0, z - 0.05, x1, z + 0.05, y, y + 0.012, PRECAST.line);
  };
  const FL = 0.05; // over the drawn floor's top
  const zs = [-11.7, -9.1, -6.5, -3.9, -1.3, 1.3, 3.9, 6.5, 9.1];
  lines(
    -15.2,
    -11,
    zs.filter((z) => z > -4.6 && z < 4.6),
    FL,
  ); // along the west wall, between the towers
  lines(-5.3, -0.6, zs, FL);
  lines(-0.4, 4.3, zs, FL);
  d(-0.55, -12, -0.45, 10.5, FL, FL + 0.012, PRECAST.line); // the double row's spine
  lines(
    9.6,
    13.3,
    zs.filter((z) => z > RAMP_TOP + 0.5),
    FL,
  );
  // on the roof: the same rows, over the slab's top
  const RY = ROOF + 0.01;
  lines(
    -15,
    -10.6,
    zs.filter((z) => z > -4.4 && z < 4.4),
    RY,
  );
  lines(-5.3, -0.6, zs, RY);
  lines(-0.4, 4.3, zs, RY);
  lines(4.6, 9.2, zs, RY);
  return out;
}

/**
 * The low wall along the bus apron's south edge, where the car park's paving meets the open
 * grass toward the harbor street (the user's call), in map coordinates. Waist-high, so it's
 * cover you crouch behind and vault, not a climb; gaps for the AI. The parked bus's nose
 * stands out over the edge in a break in it, the gap beside its flank a hidden crossing. It starts east of the smokehouse's back gap so that route stays clear,
 * and stops short of the south road's verge. The paving runs out to it and under it.
 */
export function carParkEdgeWall({ color, top }) {
  const out = [];
  const Z0 = 273.2;
  const Z1 = 273.5;
  // the apron's paving carried out past the wall, from the smokehouse's yard to the south
  // road, level with the map's own (it ends at z 272) so no seam shows; deep enough that the
  // bus in the break stands on it
  for (const [k, [x0, x1]] of [
    [207.1, 226],
    [226, 234],
  ].entries())
    out.push({
      id: `carpark-edge-paving-${k + 1}`,
      ...box(x0, 272, x1, 276.6, 0, top, color, { collide: false }),
    });
  for (const [k, [x0, x1]] of [
    [209, 216.3],
    [220.6, 226.5],
    [228.3, 232.6],
  ].entries()) {
    out.push({ id: `carpark-edge-wall-${k + 1}`, ...box(x0, Z0, x1, Z1, 0, 0.9, '#a8a398') });
    out.push({
      id: `carpark-edge-wall-${k + 1}-coping`,
      ...drawn(x0 - 0.04, Z0 - 0.04, x1 + 0.04, Z1 + 0.04, 0.9, 0.97, '#8c8780'),
    });
  }
  return out;
}
