// The lockup court east of the Main Warehouse (the user's rework, 2026-12-06), used by
// gen-port.mjs. In the warehouse's frame (x west to east, z north to south; its east wall's
// face at x 55.9), placed with it, so it stands square to the warehouse and keeps the cold
// store's east door clear. Along the strip between the warehouse and the cross road:
//
// - The cold store's apron: z -7..3 from the door to the road, clear, for the reefers.
// - The builders' yard (north of the apron): site fence round it, its vehicle gate onto the
//   apron, a pedestrian gap to the alley. Two site cabins stacked (the mess under the
//   foreman's office), the office up an outside steel stair: a low perch over the yard and
//   the apron. Lumber, cement, steel stock, a skip.
// - The court (south of the apron), open to the apron and the road: five lockups of
//   different widths and heights along its west side, backs to the alley along the
//   warehouse; the motor works across its south end. The lockups' flat roofs step 0.2-0.3 m
//   from one to the next: a roof walk over the court, the alley and the apron, every edge a
//   drop within the limit. The works' mezzanine opens onto it, so the AI follows you up.
// - The motor works: the workshop (a car up on the lift, the bench, the engine stand) with a
//   steel mezzanine along its back wall; the parts store, the stair hall and the mechanics'
//   tea room behind; the works office upstairs, glazed over the workshop.
// - The quest point, the smugglers' stash: lockup 4's back shelving is a false wall. Behind
//   it, a narrow room with contraband and a weapons crate (the ledger on it). The wall opens
//   only from the isolator lever on the fuse box in the works office upstairs, across the
//   court: find the lever, then the room. One way in: the richest spot here, and a trap if
//   you're followed. A vent grille on the alley side is the tell.
//
// Loot (the stash and the lockups' rummage): scripts/port-loot.mjs.
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const G = 3.2; // the works' upper floor
const CON = '#8a8780';
const STEEL = '#3d4148';
const RAIL = '#2f3337';

// The lockups: [z0, z1, height, roof color, what's in]. Their roofs' tops step 0.2-0.3 m.
const LOCKUPS = [
  [5, 8.6, 2.9, '#4f6d8a', 'car'],
  [8.6, 12.8, 3.1, '#a08a4a', 'shut'],
  [12.8, 15.8, 2.8, '#8a4a3c', 'workshop'],
  [15.8, 20.0, 3.0, '#5e6a5a', 'stash'],
  [20.0, 24.0, 3.0, '#7a6a58', 'stock'],
];
const [RX0, RX1] = [58.2, 63.2]; // the lockups' backs and fronts
const STASH_X = 60.0; // the false wall's line in lockup 4

/** The lockups' and the motor works' rooms (the outside's dressing reads them). */
export const COURT_ROOMS = [
  ...LOCKUPS.map(([z0, z1, h]) => ({ r: [RX0, z0, RX1, z1], yb: 0, yt: h })),
  { r: [58.2, 24, 72.5, 33], yb: 0, yt: 6.4 }, // workshop
  { r: [58.2, 33, 62.5, 38], yb: 0, yt: G }, // parts store
  { r: [62.5, 33, 70, 38], yb: 0, yt: G }, // stair hall
  { r: [70, 33, 72.5, 38], yb: 0, yt: G }, // tea room
  { r: [58.2, 33, 72.5, 38], yb: G, yt: 6.4 }, // works office
];
/** The motor works' workshop, under its sawtooth roof: its walls' top and the flat roof's. */
export const WORKSHOP = { x0: 58.2, x1: 72.5, z0: 24, z1: 33, top: 6.4, roof: 6.65 };
/** The site cabins' rooms (the mess and the office over it). */
export const CABIN_ROOMS = [
  { r: [58.2, -22, 64.4, -19], yb: 0, yt: 2.7 },
  { r: [58.2, -22, 64.4, -19], yb: 2.7, yt: 5.3 },
];
export const CABIN_COLOR = '#b9b8b0';
export const COURT_COLOR = '#9a958a';

export function lockupCourt({ C }) {
  const n = [];
  const door = (name) => ({ color: C.fence, name });
  const glass = C['ship-glass'];
  const put = (name, x, z, id, yaw = 0, y = 0, extra = {}) =>
    n.push(prefab(name, x, z, { id: `court-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y));

  // ---------------------------------------------------------------- the lockups and the works
  const rooms = COURT_ROOMS;

  n.push(
    ...roomWalls({
      floor: CON,
      rooms,
      openings: [
        // the lockups' doors onto the court; lockup 2 shut behind its door
        ...LOCKUPS.map(([z0, z1, , , what]) => ({
          axis: 'z',
          c: RX1,
          at: (z0 + z1) / 2,
          w: 2.6,
          y: 0,
          h: 2.3,
          ...(what === 'shut' ? { door: door('Lockup 2') } : {}),
        })),
        // the workshop: its doors onto the court and the road, the back door to the alley,
        // high windows; upstairs the door out onto the lockups' roofs
        { axis: 'x', c: 24, at: 67, w: 4, y: 0, h: 4 },
        { axis: 'x', c: 24, at: 59.8, w: 1, y: G, h: 2.1, door: door('Roof door') },
        { axis: 'x', c: 24, at: 70.5, w: 1.6, y: 4, h: 1.2, glass },
        { axis: 'z', c: 72.5, at: 28.5, w: 4, y: 0, h: 4 },
        { axis: 'z', c: 72.5, at: 31.8, w: 1.6, y: 4, h: 1, glass },
        { axis: 'z', c: 58.2, at: 30, w: 1.2, y: 0, h: 2.1, door: door('Works back') },
        // the back rooms into the workshop; upstairs the office's door onto the mezzanine
        // and its window over the workshop
        { axis: 'x', c: 33, at: 61.5, w: 1, y: 0, h: 2.1, door: door('Parts store') },
        { axis: 'x', c: 33, at: 64.5, w: 1.2, y: 0, h: 2.1 },
        { axis: 'x', c: 33, at: 71.2, w: 0.9, y: 0, h: 2.1 },
        { axis: 'x', c: 33, at: 59.8, w: 1, y: G, h: 2.1, door: door('Mezzanine') },
        { axis: 'x', c: 33, at: 67.5, w: 2.4, y: G + 0.9, h: 1.2, glass },
        // between the back rooms; the tea room's and the hall's doors out
        { axis: 'z', c: 62.5, at: 35, w: 0.9, y: 0, h: 2.1 },
        { axis: 'z', c: 70, at: 35, w: 0.9, y: 0, h: 2.1 },
        { axis: 'z', c: 72.5, at: 36, w: 1, y: 0, h: 2.1, door: door('Tea room') },
        { axis: 'x', c: 38, at: 66, w: 1.2, y: 0, h: 2.1, door: door('Works south') },
        { axis: 'x', c: 38, at: 71.2, w: 0.8, y: 1.2, h: 0.9, glass },
        // the office's windows: over the road, the avenue side and the alley
        { axis: 'z', c: 72.5, at: 34.2, w: 1.4, y: G + 1, h: 1.2, glass },
        { axis: 'x', c: 38, at: 60.5, w: 1.6, y: G + 1, h: 1.2, glass },
        { axis: 'x', c: 38, at: 68.5, w: 1.6, y: G + 1, h: 1.2, glass },
        { axis: 'z', c: 58.2, at: 35.5, w: 1.2, y: G + 1, h: 1.2, glass },
      ],
      inside: C['ship-inside'],
      outside: COURT_COLOR,
    }),
  );
  // The lockups' roofs: flat slabs, each to its own height, short of the walls between them.
  LOCKUPS.forEach(([z0, z1, h, col], k) => {
    const a = k ? z0 + 0.1 : z0 - 0.2;
    const b = k < LOCKUPS.length - 1 ? z1 - 0.1 : z1 - 0.1;
    n.push(ided(`court-lockup-${k + 1}-roof`, box(RX0 - 0.1, a, RX1 + 0.3, b, h, h + 0.2, col)));
  });
  // The works: its upper floor (the stair's hole cut), the roofs, the mezzanine.
  // The rail stands in its north strip, beside the stair (on it, it cuts into the treads); the
  // floor fills that strip at the head, where the rail is clear above it, so no slit at floor
  // height looks down beside the top step (map-voids.mjs).
  const holes = [
    [64, 36.5, 68.7, 36.6],
    [63.3, 36.6, 68.7, 37.9],
  ];
  n.push(
    ...union([[58.2, 33, 72.5, 38]], holes, G - 0.2, G, '#7d7a74').map((b, k) =>
      ided(`court-works-floor-${k + 1}`, b),
    ),
  );
  n.push(ided('court-works-roof', box(58.1, 23.9, 72.6, 38.1, 6.4, 6.65, '#5d5b57')));
  n.push({
    type: 'stairs',
    id: 'court-works-stairs',
    color: STEEL,
    // to the hole's south edge, its head at its west edge: short of them it left slits onto
    // the drop (map-voids.mjs)
    pos: [65.95, 0, 37.25],
    yaw: -90,
    size: [1.3, G, 5.3],
  });
  n.push(
    ided(
      'court-works-stairs-rail',
      along(
        [68.6, 1, 36.55],
        [63.4, G + 1, 36.55],
        0.1,
        Math.round(Math.cos(Math.atan2(G, 5.2)) * 100) / 100,
        STEEL,
        { collide: true },
      ),
    ),
  );
  n.push(
    ided('court-works-hole-wall-n', box(63.3, 36.3, 68.7, 36.45, G, G + 1.05, C['ship-inside'])),
  );
  n.push(
    ided('court-works-hole-wall-e', box(68.75, 36.45, 68.9, 37.9, G, G + 1.05, C['ship-inside'])),
  );
  n.push(ided('court-mezz-deck', box(58.3, 24.1, 61.3, 32.9, G - 0.2, G, STEEL)));
  for (const z of [24.3, 28.5, 32.7])
    n.push(
      ided(
        `court-mezz-post-${Math.round(z)}`,
        box(61.1, z - 0.1, 61.3, z + 0.1, 0, G - 0.2, STEEL),
      ),
    );
  n.push(...railing('court-mezz-rail-1', [61.35, 24.25], [61.35, 27.8], G, RAIL));
  n.push(...railing('court-mezz-rail-2', [61.35, 29.3], [61.35, 32.85], G, RAIL));

  // ---------------------------------------------------------------- the stash
  // Lockup 4's back: the false shelf wall (a door drawn as shelving, opened only by the
  // isolator lever upstairs), the fixed pieces either side of it and over it.
  const [s0, s1] = [LOCKUPS[3][0] + 0.1, LOCKUPS[3][1] - 0.1];
  const sh = LOCKUPS[3][2];
  const mid = (s0 + s1) / 2;
  n.push({
    type: 'door',
    id: 'court-stash-wall',
    name: 'Shelving',
    pos: [STASH_X + 0.22, 0, mid],
    yaw: 90,
    size: [3.4, 2.6],
    thickness: 0.45,
    look: 'false-shelf-wall',
    color: STEEL,
  });
  n.push(
    ided(
      'court-stash-jamb-n',
      box(STASH_X, s0, STASH_X + 0.45, mid - 1.7, 0, sh, C['ship-inside']),
    ),
  );
  n.push(
    ided(
      'court-stash-jamb-s',
      box(STASH_X, mid + 1.7, STASH_X + 0.45, s1, 0, sh, C['ship-inside']),
    ),
  );
  n.push(
    ided(
      'court-stash-header',
      box(STASH_X, mid - 1.7, STASH_X + 0.45, mid + 1.7, 2.6, sh, C['ship-inside']),
    ),
  );
  // behind it: contraband, the weapons crate with the ledger on it
  put('contraband-pallet', 59.1, s0 + 0.65, 'stash-cases', 90);
  put('weapon-crate', 59.1, s1 - 1.35, 'stash-guns');
  put('clipboard', 59.1, s1 - 1.0, 'stash-ledger', 0, 0.34);
  // the quest's spots (QC-4): the room itself, between the pallet and the crate, and the
  // ledger on the crate, to copy (a hold, "interact")
  n.push({ type: 'questMarker', id: 'court-quest-stash', pos: [59.6, 0, mid - 0.4] });
  n.push({ type: 'questMarker', id: 'court-quest-ledger', pos: [59.1, 0, s1 - 0.6] });
  // the tell: a vent grille high on the alley side
  n.push(
    ided('court-stash-vent', drawn(RX0 - 0.13, mid - 0.4, RX0 - 0.1, mid + 0.4, 2.0, 2.4, STEEL)),
  );
  // the lever: the works office's old fuse box, its isolator opens the shelving
  put('fuse-box-lever', 58.3, 36.6, 'stash-lever', 90, G + 1.1, {
    switch: { name: 'Isolator', useTime: 2, rows: [{ opens: 'court-stash-wall' }] },
  });

  // ---------------------------------------------------------------- the lockups' contents
  put('covered-car', 60.7, 6.8, 'lockup-1-car', 90);
  put('wood-pallet-boxes', 59.0, 9.5, 'lockup-2-boxes');
  put('metal-cabinet', 59.0, 12.1, 'lockup-2-cabinet', 90);
  put('metal-shelving', 61.4, 9.0, 'lockup-2-shelf');
  put('workbench', 58.75, 14.3, 'lockup-3-bench', 90);
  put('tool-chest', 61.0, 13.25, 'lockup-3-tools');
  put('metal-shelving', 61.6, 19.55, 'lockup-4-shelf', 180);
  put('steel-barrel', 62.6, 16.3, 'lockup-4-drum');
  put('cardboard-bale', 62.2, 18.3, 'lockup-4-bale');
  put('stock-cartons', 59.2, 20.9, 'lockup-5-cartons-1');
  put('stock-cartons', 59.2, 22.2, 'lockup-5-cartons-2', 90);
  put('flat-pack-stack', 61.4, 23.3, 'lockup-5-flats');

  // ---------------------------------------------------------------- the motor works' contents
  put('car-lift', 66.0, 28.0, 'lift');
  put('car', 69.8, 30.5, 'works-car');
  put('workbench', 58.65, 26.0, 'works-bench', 90);
  put('tool-chest', 58.5, 27.6, 'works-tools-1', 90);
  put('tool-chest', 58.5, 28.5, 'works-tools-2', 90);
  put('engine-stand', 62.5, 31.5, 'works-engine');
  put('tire-stack', 63.6, 32.3, 'works-tires');
  put('steel-barrel', 71.8, 24.7, 'works-drum');
  // the mezzanine: tires and stock along the wall
  put('tire-stack', 58.8, 26.4, 'mezz-tires-1', 0, G);
  put('tire-stack', 58.8, 27.1, 'mezz-tires-2', 0, G);
  put('metal-shelving', 58.55, 30.0, 'mezz-shelf', 90, G);
  // the parts store, the hall, the tea room
  put('metal-shelving', 58.55, 34.6, 'parts-shelf-1', 90);
  put('metal-shelving', 58.55, 36.4, 'parts-shelf-2', 90);
  put('battery-rack', 60.8, 37.4, 'parts-batteries', 180);
  put('notice-board', 64.5, 33.15, 'hall-board', 0);
  put('folding-table', 71.3, 34.2, 'tea-table', 90);
  put('water-cooler', 70.4, 37.5, 'tea-water');
  // the works office
  put('desk-with-lamp', 66.0, 33.7, 'office-desk', 0, G);
  put('office-chair', 66.0, 34.6, 'office-chair', 180, G);
  put('filing-cabinet', 71.9, 37.4, 'office-files-1', -90, G);
  put('notice-board', 62.0, 37.85, 'office-board', 180, G);

  // ---------------------------------------------------------------- the court
  put('car', 67.5, 9.5, 'court-car');
  put('skip-bin', 69.8, 16.0, 'court-skip', 90);
  put('tire-stack', 69.6, 21.4, 'court-tires-1');
  put('tire-stack', 70.3, 20.8, 'court-tires-2');
  put('steel-barrel', 64.8, 4.4, 'court-drum');

  // ---------------------------------------------------------------- the builders' yard
  n.push(...buildersYard({ C, put }));
  // the alley behind: bins and empties against one side and then the other, each leaving
  // over a meter to pass
  put('wheelie-bin', 56.35, 9.0, 'alley-bin-1', 90);
  put('wheelie-bin', 56.35, 19.0, 'alley-bin-2', 90);
  put('pallet-stack-empty', 57.55, 26.6, 'alley-pallets', 90);
  return n;
}

/** The builders' yard north of the cold store's apron, in the warehouse's frame. */
function buildersYard({ C, put }) {
  const n = [];
  const [Y0, Y1, Z0, Z1] = [57.6, 66.6, -22.5, -8.3];
  // the site fence, in its own panels, with the gates
  const SEG = 3.7;
  const run = (side, from, to, at, alongZ, gaps) => {
    const k = Math.floor((to - from) / SEG);
    const pad = (to - from - k * SEG) / 2;
    for (let i = 0; i < k; i++) {
      if (gaps.includes(i)) continue;
      const t = from + pad + SEG * (i + 0.5);
      put(
        'site-fence',
        alongZ ? at : t,
        alongZ ? t : at,
        `yard-fence-${side}-${i + 1}`,
        alongZ ? 90 : 0,
      );
    }
  };
  run('s', Y0, Y1, Z1, false, [1]); // the vehicle gate onto the apron
  run('n', Y0, Y1, Z0, false, []);
  run('w', Z0 + 0.3, Z1 - 0.3, Y0, true, [2]); // the gap to the alley
  run('e', Z0 + 0.3, Z1 - 0.3, Y1, true, []);
  // the site cabins, stacked: the mess below, the foreman's office above
  const [cx0, cx1, cz0, cz1] = [58.2, 64.4, -22, -19];
  n.push(
    ...roomWalls({
      rooms: CABIN_ROOMS,
      openings: [
        {
          axis: 'x',
          c: cz1,
          at: 60,
          w: 0.9,
          y: 0,
          h: 2.1,
          door: { color: C.fence, name: 'Mess cabin' },
        },
        { axis: 'x', c: cz1, at: 62.5, w: 1.2, y: 1, h: 1, glass: C['ship-glass'] },
        { axis: 'x', c: cz1, at: 61.3, w: 1.6, y: 3.6, h: 1, glass: C['ship-glass'] },
        // the office's doorway off the landing: no leaf (it's hooked open), as a swinging door
        // would fill the narrow landing
        { axis: 'z', c: cx1, at: -21.2, w: 0.9, y: 2.7, h: 2.1 },
      ],
      inside: '#d8d4c8',
      outside: CABIN_COLOR,
    }),
  );
  n.push(ided('court-cabin-floor', box(cx0, cz0, cx1, cz1, 2.5, 2.7, '#7d7a74')));
  n.push(
    ided('court-cabin-roof', box(cx0 - 0.1, cz0 - 0.1, cx1 + 0.1, cz1 + 0.1, 5.3, 5.45, '#8a8780')),
  );
  // the outside stair up the east side to the office's landing
  n.push({
    type: 'stairs',
    id: 'court-cabin-stairs',
    color: STEEL,
    pos: [65.2, 0, -18.0],
    yaw: 180,
    size: [1.2, 2.7, 5.2],
    thickness: 0.2,
  });
  n.push(ided('court-cabin-landing', box(64.5, -22.0, 65.9, -20.6, 2.5, 2.7, STEEL)));
  n.push(ided('court-cabin-landing-post', box(65.75, -21.9, 65.85, -21.8, 0, 2.5, STEEL)));
  n.push(...railing('court-cabin-stairs-rail', [65.85, -15.45], [65.85, -20.6], 0, RAIL, 2.7));
  n.push(...railing('court-cabin-landing-rail-e', [65.9, -20.6], [65.9, -21.95], 2.7, RAIL));
  n.push(...railing('court-cabin-landing-rail-n', [65.9, -21.97], [64.5, -21.97], 2.7, RAIL));
  // inside: the mess, the office
  // the mess: a table against the east end, a chair either end of its free side, coats by the door
  put('folding-table', 63.85, -20.5, 'mess-table', 90);
  put('folding-chair', 63.1, -20.95, 'mess-chair-1', 90);
  put('folding-chair', 63.1, -20.05, 'mess-chair-2', 90);
  put('coat-rack', 58.3, -20.6, 'mess-coats', 90);
  put('desk-with-lamp', 60.0, -21.4, 'site-desk', 0, 2.7);
  put('filing-cabinet', 62.25, -21.65, 'site-files', 0, 2.7);
  put('notice-board', 61.5, -21.85, 'site-plans', 0, 2.7);
  // the yard's stock: lumber, cement, steel, the skip
  put('lumber-stack-tall', 61.5, -13.0, 'yard-lumber');
  put('concrete-bag-pallet-1', 59.4, -10.4, 'yard-cement');
  put('steel-stock-rack', 59.0, -16.0, 'yard-steel', 90);
  return n;
}
