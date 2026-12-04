// The Port's Customs Office (roadmap PT-5), used by gen-port.mjs. Built in map coordinates
// (the image shows it square to the map): the main block x 169.2..252, z 81..124.65, and the
// north wing x 187.2..252, z 65.25..81, as the image's L-shaped roof.
//
// - Ground floor: a double-height truck inspection bay at the west end (a drive-through,
//   open south and north, a truck in it and an inspection gantry); the public lobby on the
//   south side (two doors, the counter); a corridor along the block with offices off its
//   south side and interview rooms, a holding room and a break room off its north side.
// - The north wing: the evidence hall (its own outside door) and the seizure vault behind
//   it, one way in (a key room: the keyed-room exception, level-design.md principle 3).
// - Upstairs: an open-plan office, the director's office, records and a meeting room; the
//   meeting room opens onto the north wing's roof, a parapeted terrace with rooftop units,
//   an exposed perch over the lot and the north road.
// - Two stairwells (west and east), walled along their flights, so neither floor is a trap.
// - A breach in the bay's west wall (the user's call): a route to and from the Radar Tower,
//   ragged brick round it (wall-breach, as d2's substation entrance) and rubble either side.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });

const X0 = 169.2;
const X1 = 252;
const Z0 = 81; // the main block's north wall, the wing's south
const Z1 = 124.65;
const WX0 = 187.2;
const WZ0 = 65.25;
const G = 4.2; // ground floor's ceiling
const U = 4.4; // the upper floor (and the terrace)
const UT = 8.2; // the upper floor's ceiling
const BAY = 190; // the inspection bay's east wall
/** Where the breach in the bay's west wall is (z): between the bench and the gantry. */
const BREACH_Z = 101;
/** Upstairs starts clear of the bay's wall, which runs on up to the roof. */
const UB = 190.2;
const COR = [98, 102]; // the corridor (z)
const STAIRS = [
  { id: 'west', room: [190, 81, 197, 98], lane: [190.4, 192.4], side: 192.4 },
  { id: 'east', room: [245, 81, 252, 98], lane: [249.6, 251.6], side: 249.6 },
];

/** @param {{ C: Record<string, any> }} h */
export function customsOffice({ C }) {
  const n = [];
  const steel = C.fence;
  const glass = C['ship-glass'];
  const door = (name) => ({ color: steel, name });

  // ---------------------------------------------------------------- ground floor
  const ground = [
    { r: [X0, Z0, BAY, Z1], yb: 0, yt: UT }, // the inspection bay, double height
    { r: [BAY, COR[1], 222, Z1], yb: 0, yt: G }, // lobby
    { r: [222, COR[1], 237, Z1], yb: 0, yt: G }, // office
    { r: [237, COR[1], X1, Z1], yb: 0, yt: G }, // office
    { r: [BAY, COR[0], X1, COR[1]], yb: 0, yt: G }, // corridor
    { r: STAIRS[0].room, yb: 0, yt: G },
    { r: [197, Z0, 214, COR[0]], yb: 0, yt: G }, // interview rooms
    { r: [214, Z0, 230, COR[0]], yb: 0, yt: G }, // holding room
    { r: [230, Z0, 245, COR[0]], yb: 0, yt: G }, // break room
    { r: STAIRS[1].room, yb: 0, yt: G },
    { r: [WX0, WZ0, 232, Z0], yb: 0, yt: G }, // evidence hall
    { r: [232, WZ0, X1, Z0], yb: 0, yt: G }, // seizure vault
  ];
  const groundOpenings = [
    // the bay's drive-through and its door to the corridor
    { axis: 'x', c: Z1, at: 179.6, w: 6, y: 0, h: 4.6 },
    { axis: 'x', c: Z0, at: 179.6, w: 6, y: 0, h: 4.6 },
    { axis: 'z', c: BAY, at: 100, w: 1.2, y: 0, h: 2.2, door: door('Inspection bay') },
    // the breach west, toward the Radar Tower
    { axis: 'z', c: X0, at: BREACH_Z, w: 3.4, y: 0, h: 2.9 },
    // the lobby's entrance doors, windows, and its way through to the corridor
    { axis: 'x', c: Z1, at: 200, w: 1.8, y: 0, h: 2.3, door: door('Customs entrance west') },
    { axis: 'x', c: Z1, at: 213, w: 1.8, y: 0, h: 2.3, door: door('Customs entrance east') },
    { axis: 'x', c: COR[1], at: 219, w: 1.5, y: 0, h: 2.2 },
    // offices off the corridor, windows south
    { axis: 'x', c: COR[1], at: 226, w: 1, y: 0, h: 2.1, door: door('Customs office 1') },
    { axis: 'x', c: COR[1], at: 241, w: 1, y: 0, h: 2.1, door: door('Customs office 2') },
    { axis: 'x', c: Z1, at: 230, w: 3, y: 1, h: 1.3, glass },
    { axis: 'x', c: Z1, at: 245, w: 3, y: 1, h: 1.3, glass },
    // north side of the corridor
    { axis: 'x', c: COR[0], at: 194, w: 1.2, y: 0, h: 2.2 },
    { axis: 'x', c: COR[0], at: 205, w: 1, y: 0, h: 2.1, door: door('Interview rooms') },
    { axis: 'x', c: COR[0], at: 222, w: 1, y: 0, h: 2.1, door: door('Holding room') },
    { axis: 'x', c: COR[0], at: 238, w: 1, y: 0, h: 2.1, door: door('Break room') },
    { axis: 'x', c: COR[0], at: 248.5, w: 1.2, y: 0, h: 2.2 },
    // the east end door
    { axis: 'z', c: X1, at: 100, w: 1.2, y: 0, h: 2.2, door: door('Customs east') },
    // the evidence hall: in from the interview rooms and from outside; the vault behind it
    { axis: 'x', c: Z0, at: 210, w: 1, y: 0, h: 2.1, door: door('Evidence hall') },
    { axis: 'x', c: WZ0, at: 200, w: 1.4, y: 0, h: 2.2, door: door('Evidence hall north') },
    { axis: 'z', c: 232, at: 73, w: 1.2, y: 0, h: 2.1, door: door('Seizure vault') },
  ];
  const groundWalls = roomWalls({
    floor: '#9a958a',
    rooms: ground,
    openings: groundOpenings,
    inside: C['ship-inside'],
    outside: C.customs,
  });
  // The inside wall along Z0 started 0.2 m inside the west front's end, the two in one plane
  // in two colors, and tore (coplanar-faces.mjs): it starts where the front ends, its door kept.
  for (const w of groundWalls) {
    if (w.type !== 'wall' || w.pos[2] !== Z0 || w.color !== C['ship-inside']) continue;
    const x0 = w.pos[0] - w.size[0] / 2;
    if (x0 > BAY - 0.15 && x0 < BAY + 0.05) {
      const cut = BAY + 0.1 - x0;
      w.pos = [Math.round((w.pos[0] + cut / 2) * 1000) / 1000, w.pos[1], w.pos[2]];
      w.size = [Math.round((w.size[0] - cut) * 1000) / 1000, w.size[1], w.size[2]];
      for (const o of w.openings ?? []) o.along = Math.round((o.along - cut / 2) * 1000) / 1000;
    }
  }
  n.push(...groundWalls);

  // ---------------------------------------------------------------- the upper floor
  const holes = STAIRS.map((s) => [s.lane[0], 89.5, s.lane[1], 96.5]);
  n.push(
    ...union([[BAY + 0.1, Z0, X1, Z1]], holes, G, U, C.deck).map((b, k) =>
      ided(`customs-floor-${k + 1}`, b),
    ),
  );
  const upper = [
    { r: [UB, COR[1], 237, Z1], yb: U, yt: UT }, // open-plan office
    { r: [237, COR[1], X1, Z1], yb: U, yt: UT }, // director
    { r: [UB, COR[0], X1, COR[1]], yb: U, yt: UT }, // corridor
    { r: [UB, Z0, 197, COR[0]], yb: U, yt: UT }, // the west stairwell
    { r: [197, Z0, 225, COR[0]], yb: U, yt: UT }, // records
    { r: [225, Z0, 245, COR[0]], yb: U, yt: UT }, // meeting room
    { r: STAIRS[1].room, yb: U, yt: UT },
  ];
  const upperOpenings = [
    { axis: 'x', c: COR[1], at: 205, w: 2, y: U, h: 2.2 },
    { axis: 'x', c: COR[1], at: 241, w: 1, y: U, h: 2.1, door: door('Director') },
    { axis: 'x', c: Z1, at: 205, w: 8, y: U + 1, h: 1.4, glass },
    { axis: 'x', c: Z1, at: 225, w: 8, y: U + 1, h: 1.4, glass },
    { axis: 'x', c: Z1, at: 244.5, w: 4, y: U + 1, h: 1.4, glass },
    { axis: 'x', c: COR[0], at: 194, w: 1.2, y: U, h: 2.2 },
    { axis: 'x', c: COR[0], at: 211, w: 1, y: U, h: 2.1, door: door('Records') },
    { axis: 'x', c: COR[0], at: 235, w: 1, y: U, h: 2.1, door: door('Meeting room') },
    { axis: 'x', c: COR[0], at: 248.5, w: 1.2, y: U, h: 2.2 },
    // the meeting room out onto the terrace, a window over it from records
    { axis: 'x', c: Z0, at: 238, w: 1.2, y: U, h: 2.2, door: door('Terrace') },
    { axis: 'x', c: Z0, at: 211, w: 6, y: U + 1, h: 1.2, glass },
  ];
  n.push(
    ...roomWalls({ rooms: upper, openings: upperOpenings, inside: C.offices, outside: C.customs }),
  );
  n.push(
    ided('customs-roof', box(X0 - 0.3, Z0 - 0.3, X1 + 0.3, Z1 + 0.3, UT, UT + 0.3, C.customs)),
  );

  // ---------------------------------------------------------------- the terrace
  n.push(ided('terrace-slab', box(WX0 - 0.1, WZ0 - 0.1, X1 + 0.1, Z0 - 0.1, G, U, C.deck)));
  const parapet = (id, a, b, c, d) => n.push(ided(id, box(a, b, c, d, U, U + 1.0, C.customs)));
  parapet('terrace-parapet-n', WX0 - 0.1, WZ0 - 0.1, X1 + 0.1, WZ0 + 0.2);
  parapet('terrace-parapet-w', WX0 - 0.1, WZ0 + 0.2, WX0 + 0.2, Z0 - 0.1);
  parapet('terrace-parapet-e', X1 - 0.2, WZ0 + 0.2, X1 + 0.1, Z0 - 0.1);
  for (const [k, x, z] of [
    [1, 196, 72],
    [2, 214, 70],
    [3, 226, 75],
  ])
    n.push(ided(`terrace-unit-${k}`, box(x - 1.5, z - 1, x + 1.5, z + 1, U, U + 1.8, C.fence)));

  // ---------------------------------------------------------------- stairs
  for (const s of STAIRS) {
    const [l0, l1] = s.lane;
    n.push({
      type: 'stairs',
      id: `customs-stairs-${s.id}`,
      color: steel,
      pos: [(l0 + l1) / 2, 0, 93],
      yaw: 180,
      size: [l1 - l0, U, 7],
    });
    // its open side walled at ground level, railed upstairs round the hole
    const wx = s.side === l1 ? [l1, l1 + 0.1] : [l0 - 0.1, l0];
    n.push(ided(`customs-stairs-${s.id}-wall`, box(wx[0], 89.5, wx[1], 96.5, 0, G, steel)));
    n.push(ided(`customs-stairs-${s.id}-rail`, box(wx[0], 89.5, wx[1], 96.6, U, U + 1.1, C.crane)));
    n.push(ided(`customs-stairs-${s.id}-rail-s`, box(l0, 96.5, l1, 96.6, U, U + 1.1, C.crane)));
  }

  // ---------------------------------------------------------------- the corridors' stubs
  // A wall stub across each corridor from opposite sides, on both floors: you weave past,
  // and no line runs the 62 m corridor (level-design principle 5).
  for (const [y0, y1, f] of [
    [0, G, 'g'],
    [U, UT, 'u'],
  ]) {
    n.push(
      ided(
        `customs-stub-${f}-1`,
        box(209.9, COR[0] + 0.1, 210.1, COR[0] + 2.2, y0, y1, C['ship-inside']),
      ),
    );
    n.push(
      ided(
        `customs-stub-${f}-2`,
        box(231.9, COR[1] - 2.2, 232.1, COR[1] - 0.1, y0, y1, C['ship-inside']),
      ),
    );
    n.push(
      ided(
        `customs-stub-${f}-3`,
        box(199.9, COR[1] - 2.2, 200.1, COR[1] - 0.1, y0, y1, C['ship-inside']),
      ),
    );
    n.push(
      ided(
        `customs-stub-${f}-4`,
        box(242.9, COR[0] + 0.1, 243.1, COR[0] + 2.2, y0, y1, C['ship-inside']),
      ),
    );
    for (const [k, x, north] of [
      [5, 226.5, true],
      [6, 215, false],
    ])
      n.push(
        ided(
          `customs-stub-${f}-${k}`,
          box(
            x - 0.1,
            north ? COR[0] + 0.1 : COR[1] - 2.2,
            x + 0.1,
            north ? COR[0] + 2.2 : COR[1] - 0.1,
            y0,
            y1,
            C['ship-inside'],
          ),
        ),
      );
  }

  // ---------------------------------------------------------------- furnishings (no loot)
  // The inspection bay: a truck in for inspection, the gantry over the lane, a bench.
  n.push(prefab('container-truck', 179.6, 104, { id: 'customs-bay-truck' }));
  for (const [k, x] of [
    [1, 175.4],
    [2, 183.8],
  ])
    n.push(ided(`customs-gantry-leg-${k}`, box(x - 0.3, 113.7, x + 0.3, 114.3, 0, 5.6, C.crane)));
  n.push(ided('customs-gantry-beam', box(175.1, 113.6, 184.1, 114.4, 5.6, 6.2, C.crane)));
  n.push(ided('customs-bay-bench', box(170, 86, 172, 96, 0, 0.9, C.fence)));
  // the breach: its ragged brick, rubble inside to the north of it and outside to the south
  n.push(prefab('wall-breach', X0, BREACH_Z, { id: 'customs-breach', yaw: 90 }));
  n.push(
    prefab('ceiling-debris', X0 + 3.3, BREACH_Z + 3.8, { id: 'customs-breach-rubble-in', yaw: 90 }),
  );
  n.push(
    prefab('ceiling-debris', X0 - 2.2, BREACH_Z - 4, { id: 'customs-breach-rubble-out', yaw: 80 }),
  );
  // The lobby: the counter across its back, benches.
  n.push(ided('customs-counter', box(BAY + 0.4, 104.5, 216.5, 105.5, 0, 1.1, C.offices)));
  n.push(ided('customs-bench-1', box(197, 116, 203, 116.6, 0, 0.45, C.fence)));
  n.push(ided('customs-bench-2', box(207, 116, 213, 116.6, 0, 0.45, C.fence)));
  // Offices.
  for (const [k, x, z, yaw] of [
    [1, 229, 112, 0],
    [2, 244, 112, 0],
    [3, 200, 113, 0],
    [4, 210, 113, 0],
    [5, 220, 113, 0],
    [6, 230, 113, 0],
    [7, 244.5, 110, 0],
  ])
    n.push(prefab('metal-desk', x, z, { id: `customs-desk-${k}`, yaw }, k > 2 ? U : 0));
  n.push(prefab('locker-bank', 240, 97.5, { id: 'customs-break-lockers', yaw: 180 }));
  n.push(prefab('metal-shelving', 199, 86, { id: 'customs-records-shelf-1', yaw: 90 }, U));
  n.push(prefab('metal-shelving', 199, 90, { id: 'customs-records-shelf-2', yaw: 90 }, U));
  n.push(ided('customs-meeting-table', box(231, 86, 239, 89, U, U + 0.75, C.offices)));
  // The holding room's bench; the evidence hall's shelving; the vault's racks.
  n.push(ided('customs-holding-bench', box(215, 82, 229, 82.6, 0, 0.45, C.fence)));
  for (const [k, z] of [
    [1, 69],
    [2, 73],
    [3, 77],
  ])
    n.push(prefab('metal-shelving', 222, z, { id: `customs-evidence-shelf-${k}` }));
  n.push(prefab('warehouse-rack-stocked-6', 242, 67, { id: 'customs-vault-rack-1' }));
  n.push(prefab('warehouse-rack', 247, 67, { id: 'customs-vault-rack-2' }));
  // Strip lights in the bay, drawn (out of reach).
  n.push(ided('customs-bay-light', drawn(177, 95, 182, 95.3, 7.6, 7.7, C.superstructure)));
  return n;
}
