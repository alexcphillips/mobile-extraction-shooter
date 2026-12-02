// The Port's Harbor Offices (roadmap PT-6), used by gen-port.mjs. Built in map coordinates
// (the image shows them square to the map), to the image's roofs:
//
// - The main building: a west wing x 336.6..354.6 the image's full depth (z 311.4..381.6),
//   the main block x 354.6..414.9, z 320.4..375.75, and a canopy along its south side.
//   - The atrium: the image's glass roof, a double-height entrance hall on the south side
//     with the reception, a harbor model, a kiosk and an open stair up to a gallery. Solid
//     pieces stand in it so no line runs its length.
//   - Round it, two floors: port control, the conference room and the café off the atrium;
//     offices along a corridor on the north side; the wing's lockers, canteen, kitchen,
//     toilets, first aid and the security office off its own corridor. Upstairs, the
//     harbor master's office, an open-plan office and the server room off the gallery,
//     records over the north hall, a meeting room over the café.
//   - Three ways up (the atrium's stair and two walled stairwells), so neither floor is a
//     trap; wall stubs staggered down both long corridors keep their lines short.
// - The annex (x 417.15..477.9, z 324..380.25), one storey: a garage open at both ends,
//   the harbor stores' rack rows behind it, an office and a tool room.
//
// No loot yet: loot comes last, from the user.
import { box, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

// The main building.
const WX0 = 336.6; // the wing's west wall
const WX1 = 354.6; // the wing's east wall, the main block's west
const MX1 = 414.9; // the main block's east wall
const AX1 = 400; // the atrium's east wall, the café's west
const WZ0 = 311.4; // the wing's north end
const MZ0 = 320.4; // the main block's north wall
const AZ = 350; // the atrium's north wall
const GZ = 352.5; // the gallery's edge
const MZ1 = 375.75; // the main block's south wall
const WZ1 = 381.6; // the wing's south end, the canopy's south edge
const WC = [343.6, 347.6]; // the wing's corridor (x)
const NC = [332, 336]; // the north corridor (z)
const G = 4.2; // the ground floor's ceiling
const U = 4.4; // the upper floor
const UT = 8.4; // the upper floor's ceiling, the roof
const OFFICES = [WX1, 366.6, 378.6, 390.6, 402.6, MX1]; // the north row's walls (x)
const STAIRS = [
  { id: 'west', room: [WX0, 333, WC[0], AZ], lane: [336.8, 338.8], side: 338.8 },
  { id: 'east', room: [AX1, NC[1], MX1, AZ], lane: [412.7, 414.7], side: 412.7 },
];
const FLIGHT = [341.5, 348.5]; // both flights (z), rising north
const AT_STAIR = [376, 378.4]; // the atrium's stair (x), rising north to the gallery

// The annex.
const NX0 = 417.15;
const NX1 = 477.9;
const NZ0 = 324;
const NZ1 = 380.25;
const BAYX = 445; // the garage's east wall
const NZS = 366; // the stores' south wall
const NH = 5.5;

/** @param {{ C: Record<string, any> }} h */
export function harborOffices({ C }) {
  const n = [];
  const steel = C.fence;
  const glass = C['ship-glass'];
  const inside = C['ship-inside'];
  const door = (name) => ({ color: steel, name });
  const win = (axis, c, at, w, y = 1) => ({ axis, c, at, w, y, h: 1.4, glass });

  // ---------------------------------------------------------------- ground floor
  const ground = [
    { r: [WX0, WZ0, WX1, MZ0], yb: 0, yt: G }, // the north hall
    { r: [WC[0], MZ0, WC[1], WZ1], yb: 0, yt: G }, // the wing's corridor
    { r: [WX0, MZ0, WC[0], 333], yb: 0, yt: G }, // lockers
    { r: STAIRS[0].room, yb: 0, yt: G },
    { r: [WX0, AZ, WC[0], 363], yb: 0, yt: G }, // canteen
    { r: [WX0, 363, WC[0], WZ1], yb: 0, yt: G }, // kitchen
    { r: [WC[1], MZ0, WX1, NC[0]], yb: 0, yt: G }, // toilets
    { r: [WC[1], NC[1], WX1, AZ], yb: 0, yt: G }, // first aid
    { r: [WC[1], AZ, WX1, WZ1], yb: 0, yt: G }, // security
    { r: [WC[1], NC[0], MX1, NC[1]], yb: 0, yt: G }, // the north corridor
    ...OFFICES.slice(0, -1).map((x, k) => ({ r: [x, MZ0, OFFICES[k + 1], NC[0]], yb: 0, yt: G })),
    { r: [WX1, NC[1], 378, AZ], yb: 0, yt: G }, // port control
    { r: [378, NC[1], AX1, AZ], yb: 0, yt: G }, // conference
    { r: STAIRS[1].room, yb: 0, yt: G },
    { r: [WX1, AZ, AX1, MZ1], yb: 0, yt: UT }, // the atrium, double height
    { r: [AX1, AZ, MX1, MZ1], yb: 0, yt: G }, // café
  ];
  const groundOpenings = [
    // the north hall: in from outside, through to the corridor
    { axis: 'x', c: WZ0, at: 345.6, w: 2, y: 0, h: 2.4, door: door('Harbor Offices north') },
    { axis: 'x', c: MZ0, at: 344.5, w: 1.6, y: 0, h: 2.4 },
    win('z', WX0, 316, 3),
    win('z', WX1, 316, 3),
    // the wing's rooms off its corridor, windows west
    { axis: 'z', c: WC[0], at: 326, w: 1, y: 0, h: 2.1, door: door('Lockers') },
    win('z', WX0, 326, 3),
    { axis: 'z', c: WC[0], at: 347, w: 1.2, y: 0, h: 2.2 },
    { axis: 'z', c: WC[0], at: 356, w: 1.4, y: 0, h: 2.2, door: door('Canteen') },
    win('z', WX0, 356, 4),
    { axis: 'z', c: WC[0], at: 370, w: 1, y: 0, h: 2.1, door: door('Kitchen') },
    win('z', WX0, 372, 3),
    { axis: 'z', c: WC[1], at: 326, w: 1, y: 0, h: 2.1, door: door('Toilets') },
    { axis: 'z', c: WC[1], at: 334, w: 3.6, y: 0, h: 2.6 },
    { axis: 'z', c: WC[1], at: 343, w: 1, y: 0, h: 2.1, door: door('First aid') },
    { axis: 'z', c: WC[1], at: 358, w: 1, y: 0, h: 2.1, door: door('Security office') },
    { axis: 'z', c: WX1, at: 366, w: 1.2, y: 0, h: 2.2, door: door('Security to atrium') },
    { axis: 'x', c: WZ1, at: 345.6, w: 1.8, y: 0, h: 2.4, door: door('Harbor Offices south') },
    win('x', WZ1, 351, 2.5),
    // the north offices off the north corridor, windows north
    ...OFFICES.slice(0, -1).flatMap((x, k) => [
      {
        axis: 'x',
        c: NC[0],
        at: x + 2,
        w: 1,
        y: 0,
        h: 2.1,
        door: door(`Harbor office ${k + 1}`),
      },
      win('x', MZ0, (x + OFFICES[k + 1]) / 2 + 1, 4),
    ]),
    win('z', MX1, 326, 3),
    { axis: 'z', c: MX1, at: 334, w: 1.4, y: 0, h: 2.2, door: door('Harbor Offices east') },
    // port control and the conference room: off the north corridor and the atrium
    { axis: 'x', c: NC[1], at: 360, w: 1.2, y: 0, h: 2.2, door: door('Port control') },
    { axis: 'x', c: AZ, at: 372, w: 1.6, y: 0, h: 2.2, door: door('Port control south') },
    { axis: 'x', c: NC[1], at: 383, w: 1.2, y: 0, h: 2.2, door: door('Conference room') },
    { axis: 'x', c: AZ, at: 395, w: 1.4, y: 0, h: 2.2, door: door('Conference room south') },
    // the east stairwell: from the north corridor, on to the café
    { axis: 'x', c: NC[1], at: 407, w: 1.2, y: 0, h: 2.2 },
    { axis: 'x', c: AZ, at: 404, w: 1.2, y: 0, h: 2.2 },
    // the atrium's entrances and glazing south, the café off it
    { axis: 'x', c: MZ1, at: 366, w: 2.4, y: 0, h: 2.6, door: door('Atrium west entrance') },
    { axis: 'x', c: MZ1, at: 388, w: 2.4, y: 0, h: 2.6, door: door('Atrium east entrance') },
    { axis: 'x', c: MZ1, at: 377, w: 6, y: 0.9, h: 2.4, glass },
    { axis: 'z', c: AX1, at: 362, w: 1.6, y: 0, h: 2.2 },
    { axis: 'z', c: MX1, at: 368, w: 1.4, y: 0, h: 2.2, door: door('Café') },
    win('z', MX1, 357, 3),
    win('x', MZ1, 407, 4),
    // the atrium's upper openings (its walls are one double-height run, so they're staggered
    // past the ground floor's): out onto the gallery, a door to the meeting room, glazing
    { axis: 'x', c: AZ, at: 362, w: 3, y: U, h: 2.4 },
    { axis: 'x', c: AZ, at: 382, w: 3, y: U, h: 2.4 },
    { axis: 'z', c: AX1, at: 351.3, w: 1.2, y: U, h: 2.2, door: door('Meeting room') },
    { axis: 'z', c: AX1, at: 368, w: 8, y: U + 1, h: 1.4, glass },
    win('x', MZ1, 360, 6, U + 1),
    win('x', MZ1, 370.5, 5, U + 1),
    win('x', MZ1, 383.5, 5, U + 1),
    win('x', MZ1, 395, 6, U + 1),
  ];

  // ---------------------------------------------------------------- the upper floor
  const holes = STAIRS.map((s) => [s.lane[0], FLIGHT[0], s.lane[1], FLIGHT[1]]);
  n.push(
    ...union(
      [
        [WX0, WZ0, WX1, WZ1],
        [WX1, MZ0, MX1, AZ],
        [WX1, AZ, AX1, GZ], // the gallery
        [AX1, AZ, MX1, MZ1],
      ],
      holes,
      G,
      U,
      C.deck,
    ).map((b, k) => ided(`harbor-floor-${k + 1}`, b)),
  );
  const upper = [
    { r: [WX0, WZ0, WX1, MZ0], yb: U, yt: UT }, // records
    { r: [WC[0], MZ0, WC[1], WZ1], yb: U, yt: UT }, // the wing's corridor
    { r: [WX0, MZ0, WC[0], 333], yb: U, yt: UT }, // office
    { r: STAIRS[0].room, yb: U, yt: UT },
    { r: [WX0, AZ, WC[0], 363], yb: U, yt: UT }, // office
    { r: [WX0, 363, WC[0], WZ1], yb: U, yt: UT }, // rest room
    { r: [WC[1], MZ0, WX1, NC[0]], yb: U, yt: UT }, // office
    { r: [WC[1], NC[1], WX1, AZ], yb: U, yt: UT }, // office
    { r: [WC[1], AZ, WX1, WZ1], yb: U, yt: UT }, // radio room
    { r: [WC[1], NC[0], MX1, NC[1]], yb: U, yt: UT }, // the north corridor
    { r: [WX1, MZ0, OFFICES[2], NC[0]], yb: U, yt: UT }, // the harbor master
    ...OFFICES.slice(2, -1).map((x, k) => ({
      r: [x, MZ0, OFFICES[k + 3], NC[0]],
      yb: U,
      yt: UT,
    })),
    { r: [WX1, NC[1], 388, AZ], yb: U, yt: UT }, // open-plan office
    { r: [388, NC[1], AX1, AZ], yb: U, yt: UT }, // server room
    { r: STAIRS[1].room, yb: U, yt: UT },
    { r: [AX1, AZ, MX1, MZ1], yb: U, yt: UT }, // meeting room
  ];
  const upperOpenings = [
    { axis: 'x', c: MZ0, at: 346.6, w: 1, y: U, h: 2.1, door: door('Records') },
    win('x', WZ0, 340, 4, U + 1),
    win('x', WZ0, 350, 4, U + 1),
    { axis: 'z', c: WC[0], at: 330, w: 1, y: U, h: 2.1, door: door('Wing office 1') },
    win('z', WX0, 327, 4, U + 1),
    { axis: 'z', c: WC[0], at: 337, w: 1.2, y: U, h: 2.2 },
    { axis: 'z', c: WC[0], at: 360, w: 1, y: U, h: 2.1, door: door('Wing office 2') },
    win('z', WX0, 356, 4, U + 1),
    { axis: 'z', c: WC[0], at: 374, w: 1, y: U, h: 2.1, door: door('Rest room') },
    win('z', WX0, 372, 4, U + 1),
    { axis: 'z', c: WC[1], at: 329, w: 1, y: U, h: 2.1, door: door('Wing office 3') },
    { axis: 'z', c: WC[1], at: 334, w: 3.6, y: U, h: 2.6 },
    { axis: 'z', c: WC[1], at: 347, w: 1, y: U, h: 2.1, door: door('Wing office 4') },
    { axis: 'z', c: WC[1], at: 363, w: 1, y: U, h: 2.1, door: door('Radio room') },
    win('x', WZ1, 351, 2.5, U + 1),
    win('x', WZ1, 345.6, 2.5, U + 1),
    // the harbor master's corner office and the offices along the north side
    { axis: 'x', c: NC[0], at: 360, w: 1, y: U, h: 2.1, door: door('Harbor master') },
    win('x', MZ0, 362, 5, U + 1),
    win('x', MZ0, 372, 5, U + 1),
    ...OFFICES.slice(2, -1).flatMap((x, k) => [
      {
        axis: 'x',
        c: NC[0],
        at: x + 2,
        w: 1,
        y: U,
        h: 2.1,
        door: door(`Upper office ${k + 1}`),
      },
      win('x', MZ0, (x + OFFICES[k + 3]) / 2, 5, U + 1),
    ]),
    win('z', MX1, 326, 3, U + 1),
    // the open-plan office, the server room, the east stairwell
    { axis: 'x', c: NC[1], at: 365, w: 2, y: U, h: 2.2 },
    { axis: 'x', c: NC[1], at: 381, w: 2, y: U, h: 2.2 },
    { axis: 'x', c: NC[1], at: 394, w: 1, y: U, h: 2.1, door: door('Server room') },
    { axis: 'x', c: NC[1], at: 404, w: 1.2, y: U, h: 2.2 },
    // the meeting room, windows east and south
    win('z', MX1, 362, 5, U + 1),
    win('x', MZ1, 407, 5, U + 1),
  ];
  n.push(
    ...roomWalls({
      rooms: [...ground, ...upper],
      openings: [...groundOpenings, ...upperOpenings],
      inside,
      outside: C.offices,
    }),
  );

  // ---------------------------------------------------------------- roofs
  n.push(
    ...union(
      [
        [WX0 - 0.3, WZ0 - 0.3, WX1, WZ1 + 0.3],
        [WX1, MZ0 - 0.3, MX1 + 0.3, AZ],
        [WX1, AZ, AX1, 356.85],
        [AX1, AZ, MX1 + 0.3, MZ1 + 0.3],
      ],
      [],
      UT,
      UT + 0.3,
      C.offices,
    ).map((b, k) => ided(`harbor-roof-${k + 1}`, b)),
  );
  // The atrium's glass roof (the image's), on its frames.
  n.push(ided('harbor-atrium-glass', box(WX1, 356.85, AX1, MZ1 + 0.3, UT + 0.1, UT + 0.25, glass)));
  for (let k = 0; k <= 5; k++) {
    const x = WX1 + 0.2 + (k * (AX1 - WX1 - 0.4)) / 5;
    n.push(
      ided(
        `harbor-atrium-frame-${k + 1}`,
        box(x - 0.15, 356.85, x + 0.15, MZ1, UT, UT + 0.3, steel),
      ),
    );
  }
  // The canopy along the south side, on columns.
  n.push(ided('harbor-canopy', box(WX1 + 0.1, MZ1 + 0.1, MX1 + 0.3, WZ1, G, G + 0.3, C.offices)));
  for (let k = 0; k <= 6; k++) {
    const x = WX1 + 1.5 + (k * (MX1 - WX1 - 2)) / 6;
    n.push(ided(`harbor-canopy-column-${k + 1}`, box(x - 0.2, 380.9, x + 0.2, 381.3, 0, G, steel)));
  }

  // ---------------------------------------------------------------- stairs
  for (const s of STAIRS) {
    const [l0, l1] = s.lane;
    n.push({
      type: 'stairs',
      id: `harbor-stairs-${s.id}`,
      color: steel,
      pos: [(l0 + l1) / 2, 0, (FLIGHT[0] + FLIGHT[1]) / 2],
      yaw: 180,
      size: [l1 - l0, U, FLIGHT[1] - FLIGHT[0]],
    });
    // its open side walled at ground level, railed upstairs round the hole
    const wx = s.side === l1 ? [l1, l1 + 0.1] : [l0 - 0.1, l0];
    n.push(
      ided(`harbor-stairs-${s.id}-wall`, box(wx[0], FLIGHT[0], wx[1], FLIGHT[1], 0, G, steel)),
    );
    n.push(
      ided(
        `harbor-stairs-${s.id}-rail`,
        box(wx[0], FLIGHT[0], wx[1], FLIGHT[1] + 0.1, U, U + 1.1, C.crane),
      ),
    );
    n.push(
      ided(
        `harbor-stairs-${s.id}-rail-s`,
        box(l0, FLIGHT[1], l1, FLIGHT[1] + 0.1, U, U + 1.1, C.crane),
      ),
    );
  }
  // The atrium's open stair, up to the gallery, and the gallery's rail either side of it.
  n.push({
    type: 'stairs',
    id: 'harbor-stairs-atrium',
    color: steel,
    pos: [(AT_STAIR[0] + AT_STAIR[1]) / 2, 0, GZ + 3.5],
    yaw: 180,
    size: [AT_STAIR[1] - AT_STAIR[0], U, 7],
  });
  // Its upper half walled both sides: an open side there is a 3.9 m drop.
  for (const [k, x0, x1] of [
    ['w', AT_STAIR[0] - 0.1, AT_STAIR[0]],
    ['e', AT_STAIR[1], AT_STAIR[1] + 0.1],
  ])
    n.push(ided(`harbor-stairs-atrium-side-${k}`, box(x0, GZ, x1, GZ + 4, 0, U + 1.1, steel)));
  n.push(
    ided('harbor-gallery-rail-w', box(WX1 + 0.1, GZ - 0.1, AT_STAIR[0], GZ, U, U + 1.1, C.crane)),
  );
  n.push(
    ided('harbor-gallery-rail-e', box(AT_STAIR[1], GZ - 0.1, AX1 - 0.1, GZ, U, U + 1.1, C.crane)),
  );

  // ---------------------------------------------------------------- the corridors' stubs
  // A wall stub across each long corridor from alternate sides, on both floors: you weave
  // past, and no line runs the 61 m wing corridor or the 67 m north one.
  for (const [y0, y1, f] of [
    [0, G, 'g'],
    [U, UT, 'u'],
  ]) {
    const stub = (k, b) => n.push(ided(`harbor-stub-${f}-${k}`, box(...b, y0, y1, inside)));
    stub(1, [WC[0] + 0.1, 339.9, WC[0] + 2.2, 340.1]);
    stub(2, [WC[1] - 2.2, 353.9, WC[1] - 0.1, 354.1]);
    stub(3, [WC[0] + 0.1, 366.9, WC[0] + 2.2, 367.1]);
    stub(4, [363.9, NC[0] + 0.1, 364.1, NC[0] + 2.2]);
    stub(5, [374.9, NC[1] - 2.2, 375.1, NC[1] - 0.1]);
    stub(6, [386.9, NC[0] + 0.1, 387.1, NC[0] + 2.2]);
    stub(7, [397.9, NC[1] - 2.2, 398.1, NC[1] - 0.1]);
  }

  // ---------------------------------------------------------------- furnishings (no loot)
  const put = (name, x, z, id, yaw = 0, y = 0) => n.push(prefab(name, x, z, { id, yaw }, y));
  // The north hall: the front desk.
  put('reception-desk', 345.6, 315.5, 'harbor-north-desk');
  put('potted-plant', 338, 313, 'harbor-north-plant-1');
  put('potted-plant', 353, 313, 'harbor-north-plant-2');
  // The wing.
  for (const [k, z] of [
    [1, 323],
    [2, 326],
    [3, 329.5],
  ])
    put('locker-bank', 337.3, z, `harbor-lockers-${k}`, 90);
  for (const [k, x, z] of [
    [1, 339, 353],
    [2, 339, 358],
    [3, 341.5, 355.5],
  ])
    put('table-and-chairs', x, z, `harbor-canteen-table-${k}`);
  put('vending-machine', 342.8, 361.5, 'harbor-canteen-vending', -90);
  put('kitchen-run', 337.3, 367, 'harbor-kitchen-run', 90);
  put('fridge-v2', 337.4, 377, 'harbor-kitchen-fridge', 90);
  for (const [k, x] of [
    [1, 349],
    [2, 350.5],
    [3, 352],
  ])
    put('toilet', x, 321.2, `harbor-toilet-${k}`, 180);
  put('sink-counter', 353.9, 327, 'harbor-sinks', -90);
  put('exam-bed', 351, 343, 'harbor-first-aid-bed', 90);
  put('medicine-cabinet', 354.3, 339, 'harbor-first-aid-cabinet', -90);
  put('monitor-desk', 351, 371, 'harbor-security-desk', 180);
  put('metal-cabinet', 353.9, 356, 'harbor-security-cabinet', -90);
  put('gun-wall-rack', 353.9, 376, 'harbor-security-rack', -90);
  put('water-cooler', 347.2, 345.5, 'harbor-wing-cooler');
  // The north offices.
  OFFICES.slice(0, -1).forEach((x, k) => {
    const mid = (x + OFFICES[k + 1]) / 2;
    put('metal-desk', mid + 1, 323, `harbor-office-desk-${k + 1}`);
    put('filing-cabinet', OFFICES[k + 1] - 0.7, 330.5, `harbor-office-files-${k + 1}`, 180);
  });
  // Port control: the ops table and the monitor desks along the north wall.
  put('ops-table', 366, 344, 'harbor-control-table');
  put('monitor-desk', 359, 337.2, 'harbor-control-desk-1');
  put('monitor-desk', 366, 337.2, 'harbor-control-desk-2');
  put('monitor-desk', 373, 337.2, 'harbor-control-desk-3');
  put('server-rack', 377.2, 345, 'harbor-control-rack', -90);
  // The conference room.
  n.push(ided('harbor-conference-table', box(383, 341, 395, 344, 0, 0.75, C.offices)));
  // The atrium: the reception, the harbor model in its case, a kiosk, ad columns, benches.
  put('reception-desk', 377.2, 364, 'harbor-atrium-desk');
  n.push(ided('harbor-model-plinth', box(360, 360, 368, 363, 0, 1, C.offices)));
  n.push(ided('harbor-model-case', box(360.3, 360.3, 367.7, 362.7, 1, 1.9, glass)));
  put('kiosk-booth', 392, 367, 'harbor-atrium-kiosk');
  put('ad-column', 384, 357, 'harbor-atrium-column-1');
  put('ad-column', 368.5, 370, 'harbor-atrium-column-2');
  put('mall-bench', 360, 373, 'harbor-atrium-bench-1');
  put('mall-bench', 395, 373.5, 'harbor-atrium-bench-2');
  put('potted-plant', 356, 352, 'harbor-atrium-plant-1');
  put('potted-plant', 398.5, 352, 'harbor-atrium-plant-2');
  // The café.
  put('bar-counter', 407, 352, 'harbor-cafe-counter');
  put('food-court-table', 405, 358, 'harbor-cafe-table-1');
  put('food-court-table', 410, 364, 'harbor-cafe-table-2');
  put('food-court-table', 405, 371, 'harbor-cafe-table-3');
  // Upstairs: records, the harbor master, offices, the open-plan, servers, the meeting room.
  for (const [k, x] of [
    [1, 339],
    [2, 342],
    [3, 349],
    [4, 352],
  ])
    put('metal-shelving', x, 315.5, `harbor-records-shelf-${k}`, 90, U);
  put('executive-desk', 368, 324, 'harbor-master-desk', 0, U);
  put('couch', 358, 329.5, 'harbor-master-couch', 180, U);
  put('filing-cabinet', 377.6, 322, 'harbor-master-files', -90, U);
  OFFICES.slice(2, -1).forEach((x, k) => {
    put('metal-desk', (x + OFFICES[k + 3]) / 2 + 1, 323, `harbor-upper-desk-${k + 1}`, 0, U);
  });
  for (const [k, x, z] of [
    [1, 360, 340],
    [2, 366, 340],
    [3, 372, 340],
    [4, 378, 340],
    [5, 360, 346],
    [6, 372, 346],
    [7, 378, 346],
  ])
    put('desk', x, z, `harbor-open-desk-${k}`, 0, U);
  put('server-row', 394, 340, 'harbor-servers-1', 0, U);
  put('server-row', 394, 345, 'harbor-servers-2', 0, U);
  put('ops-table', 408, 364, 'harbor-meeting-table', 90, U);
  put('desk', 351, 336.5 + 4, 'harbor-wing-desk-1', 90, U);
  put('monitor-desk', 351, 371, 'harbor-radio-desk', 180, U);
  put('couch', 340, 376, 'harbor-rest-couch', 90, U);
  put('desk', 340, 357, 'harbor-wing-desk-2', 90, U);
  put('desk', 340, 326.5, 'harbor-wing-desk-3', 90, U);

  // ---------------------------------------------------------------- the annex
  const annex = [
    { r: [NX0, NZ0, BAYX, NZ1], yb: 0, yt: NH }, // the garage
    { r: [BAYX, NZ0, NX1, NZS], yb: 0, yt: NH }, // the stores
    { r: [BAYX, NZS, 463, NZ1], yb: 0, yt: NH }, // the office
    { r: [463, NZS, NX1, NZ1], yb: 0, yt: NH }, // the tool room
  ];
  const annexOpenings = [
    // the garage: open north and south, a door west to the alley
    { axis: 'x', c: NZ0, at: 431, w: 5, y: 0, h: 4.4 },
    { axis: 'x', c: NZ1, at: 431, w: 5, y: 0, h: 4.4 },
    { axis: 'z', c: NX0, at: 334, w: 1.2, y: 0, h: 2.2, door: door('Annex west') },
    // the stores: from the garage, out east
    { axis: 'z', c: BAYX, at: 340, w: 3, y: 0, h: 3 },
    { axis: 'z', c: NX1, at: 340, w: 1.4, y: 0, h: 2.2, door: door('Harbor stores east') },
    // the office and the tool room off the stores
    { axis: 'x', c: NZS, at: 450, w: 1, y: 0, h: 2.1, door: door('Annex office') },
    win('x', NZ1, 454, 4),
    { axis: 'x', c: NZS, at: 470, w: 1, y: 0, h: 2.1, door: door('Tool room') },
    win('z', NX1, 373, 3),
  ];
  n.push(...roomWalls({ rooms: annex, openings: annexOpenings, inside, outside: C.offices }));
  n.push(
    ided('annex-roof', box(NX0 - 0.3, NZ0 - 0.3, NX1 + 0.3, NZ1 + 0.3, NH, NH + 0.3, C.offices)),
  );
  for (const [k, x, z, w, d] of [
    [1, 432, 336, 4, 3],
    [2, 452, 340, 3, 6],
    [3, 466, 356, 6, 3],
    [4, 437, 365, 3, 3],
  ])
    n.push(
      ided(
        `annex-roof-unit-${k}`,
        box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, NH + 0.3, NH + 2, C.fence),
      ),
    );
  // The garage: a truck in, a forklift, pallets.
  put('openable-truck', 437, 355, 'annex-truck', 0, 0.45);
  put('forklift', 424, 334, 'annex-forklift', 30);
  put('wood-pallet-large', 421, 370, 'annex-pallet-1');
  put('wood-pallet-boxes', 424, 374, 'annex-pallet-2', 10);
  // The stores: rack rows along x, a lane down the middle; one bay in three left empty.
  const racks = ['warehouse-rack-stocked-6', 'warehouse-rack-stocked-3', 'warehouse-rack'];
  [330, 336.5, 345, 351.5, 358].forEach((z, r) => {
    [449, 451.9, 454.8, 457.7, 465.2, 468.1, 471, 473.9].forEach((x, k) => {
      const kind = racks[(r + k) % 3];
      put(kind, x, z, `annex-rack-${r + 1}-${k + 1}`);
    });
  });
  put('metal-desk', 454, 376.5, 'annex-office-desk', 180);
  put('filing-cabinet', 446, 369, 'annex-office-files', 90);
  put('tool-chest', 476.8, 368, 'annex-tool-chest', -90);
  put('metal-desk', 470, 377, 'annex-workbench', 180);
  return n;
}
