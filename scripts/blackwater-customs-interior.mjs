// Blackwater Customs' insides (HB-2, after the bones): lays each room's furniture from the plan
// sheet's own list (blackwater-customs-plan.mjs, `things`), so the sheet and the rooms can't drift
// apart, with the placing code the Dorms use (blackwater-dorms-interior.mjs). Used by gen-blackwater.mjs.
//
// - A piece stands centered on its plan rectangle, its back to the nearest wall; chairs go to the
//   desks and tables by themselves (the plan doesn't draw them).
// - Pieces come from the shared props and Customs' own kit (blackwater-customs-kit.mjs).
// - What the containers and the loose spots roll: blackwater-customs-loot.mjs.
// - Also here: the roller door's stuck curtain, and the cold store's panel lining and cooling unit.
import { FLOOR, FLOORS } from './blackwater-customs-plan.mjs';
import { onWall, piece, row, settle, TURNS } from './blackwater-dorms-interior.mjs';
import { drawn, prefab, r2 } from './mapkit/nodes.mjs';
import { FLOOR_TOP } from './mapkit/rooms.mjs';

/** Left out: the Long Room holds nothing for now (the user's call). */
const EMPTY = (name, r) => name === 'seized goods case' && r.name === 'Long Room';
/** The rest the bones or the grounds build. */
const ELSEWHERE = new Set(['(column)', 'wall stub', 'grille']);
const long = ([x0, z0, x1, z1]) => Math.max(x1 - x0, z1 - z0);
const mid = ([x0, z0, x1, z1]) => [(x0 + x1) / 2, (z0 + z1) / 2];
const at = (x, z, w, d = w) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2];

/** Plan names that are one prefab, or one row of them along the rectangle. */
const ONE = {
  arch: 'metal-detector-arch', vending: 'vending-machine', filing: 'filing-cabinet', 'bunker-generator': 'bunker-generator',
  'battery-rack': 'battery-rack', 'cable-drum': 'cable-drum', 'x-ray': 'baggage-xray', 'exam table': 'exam-table',
  'reception desk': 'reception-desk', 'water cooler': 'water-cooler', rack: 'bond-shelf', crate: 'freight-crate',
  'statue plinth': 'museum-bust', 'relic crate': 'freight-crate', 'seized goods case': 'museum-vitrine', 'cataloging table': 'cataloging-table', rubble: 'rubble-heap', 'cargo pallet': 'contraband-pallet',
  workbench: 'workbench', 'tool chest': 'tool-chest', 'van panels': 'van-panels', 'haul table': 'folding-table', cabinet: 'metal-cabinet',
  toilet: 'dorm-toilet', basin: 'dorm-sink', 'counting table': 'cash-counting-table', 'cash pallet': 'cash-pallet', 'cash shelf': 'cash-shelf',
  'bag cage': 'cash-bag-cage', 'fume hood': 'fume-hood', 'map table': 'chart-table', 'equipment rack': 'radio-rack', server: 'loot-server', bookcase: 'bookcase-tall',
  barricade: 'corridor-barricade', console: 'scanner-console', 'queue rope': 'velvet-rope', plant: 'potted-plant', 'light table': 'light-table', 'ops table': 'ops-table', plotter: 'plotter', 'plan chest': 'plan-chest',
};
const ROW = {
  'forms shelf': ['file-shelf', 1.2], lockers: ['dorm-locker', 0.52], 'painting racks': ['painting-rack', 2.45], 'display case': ['museum-vitrine', 1.1],
  'lab bench': ['lab-bench', 2.45], 'chemical shelving': ['metal-shelving', 1.25], 'wire shelves': ['cold-shelf', 1.95], 'sample crates': ['sample-cooler', 0.65],
  'file shelves': ['file-shelf', 1.22], 'radio desk': ['field-radio-desk', 1.85],
};
const WALL = { 'baby-change shelf': 'baby-change-shelf', 'monitor wall': 'monitor-wall', 'case board': 'case-board', notices: 'notice-board', poster: 'wall-poster', screen: 'wall-screen', 'berth board': 'berth-board' };

/** A desk and the chair pulled up to its front, or (`back`) turned so the sitter faces that way. */
export function desk(id, rect, room, yaw) {
  const d = piece(id, rect, room, yaw == null ? {} : { yaw });
  const [bx, bz] = TURNS.find((t) => t.yaw === d.yaw).back;
  const [cx, cz] = mid(rect);
  return [d, piece('office-chair', at(cx - bx * 0.72, cz - bz * 0.72, 0.6), room, { face: [cx, cz] })];
}

/** Chairs down both long sides of a table along x, `n` a side. */
const seats = (rect, room, n, out) =>
  [rect[1] - out, rect[3] + out].flatMap((z) =>
    Array.from({ length: n }, (_, k) => {
      const x = rect[0] + ((k + 0.5) * (rect[2] - rect[0])) / n;
      return piece('office-chair', at(x, z, 0.6), room, { face: [x, mid(rect)[1]] });
    }),
  );

/** One plan item as pieces. */
function lay({ name, rect }, r) {
  const room = r.rect;
  const [x0, z0, x1, z1] = rect;
  const [cx, cz] = mid(rect);
  if (EMPTY(name, r) || ELSEWHERE.has(name)) return [];
  if (name === 'filing' && r.name === 'Case officer') return [piece('filing-cabinet', rect, room, { yaw: 180 })];
  // the benches along the cold store: their backs to its wall, which isn't one of the lab's outer four
  if (name === 'lab bench' && x0 > 282) return [[x0, z0, cx, z1], [cx, z0, x1, z1]].map((q) => piece('lab-bench', q, room, { yaw: 180 }));
  if (ONE[name]) return [piece(ONE[name], rect, room)];
  if (ROW[name]) return row(ROW[name][0], rect, room, Math.max(1, Math.floor(long(rect) / ROW[name][1] + 0.05)));
  if (WALL[name]) return [{ ...onWall(WALL[name], rect, room), wall: true }];
  switch (name) {
    case 'vault': // a safe is always a container, with its searched look (looting.md)
      return [{ ...piece('office-safe', rect, room, { yaw: 180 }), loot: { container: 'office-safe', searched: 'office-safe-open' } }];
    case 'jewelry case': // on a desk of its own
      return [piece('metal-desk', rect, room), { ...piece('jewelry-case', rect, room), up: 0.76 }];
    case 'bench':
      return [piece(r.name === 'Security post' ? 'locker-bench' : 'mall-bench', rect, room)];
    case 'desk':
      if (r.name === 'Director') return [piece('executive-desk', rect, room, { yaw: 180 })];
      // the clerks at declarations sit with their backs to the window, facing whoever comes in
      return desk('metal-desk', rect, room, r.name === 'Declarations' ? 180 : undefined);
    case 'security desk':
      return desk('monitor-desk', rect, room);
    case 'desk block': // four desks, two and two back to back
      return [-1, 1].flatMap((s) => [-1, 1].flatMap((t) => {
        const q = at(cx + s * 0.76, cz + t * 0.39, 1.5, 0.76);
        return [piece('metal-desk', q, room, { yaw: t < 0 ? 180 : 0 }), piece('office-chair', at(cx + s * 0.76, cz + t * 1.05, 0.6), room, { face: [cx + s * 0.76, cz] })];
      }));
    case 'conference table':
      return [piece('conference-table-long', rect, room), ...seats(rect, room, 4, 0.3)];
    case 'crates':
      return row('stock-crate', rect, room, r.name === 'Inspection' ? 2 : 1).filter((_, i) => i < 2);
    case 'pallet':
      return r.name === 'Bonded store'
        ? [piece('crate-pallet', [x0, z0, x1, cz], room), piece('stock-cartons', [x0, cz, x1, z1], room)]
        : row('contraband-pallet', rect, room, 2);
    case 'evidence shelves': { // against a wall a single row; out in the room two, back to back
      if (Math.min(x1 - x0, z1 - z0) < 0.9) return row('evidence-shelf', rect, room, Math.floor(long(rect) / 1.24));
      const bays = Array.from({ length: Math.round((z1 - z0) / 1.2) }, (_, k) => k);
      return [[x0, z0, cx, z1, 90], [cx, z0, x1, z1, 270]].flatMap(([a, b, c, d, back]) =>
        bays.map((k) => piece('evidence-shelf', [a, b + ((d - b) * k) / bays.length, c, b + ((d - b) * (k + 1)) / bays.length], room, { yaw: back === 90 ? 270 : 90 })),
      );
    }
    case 'shelving':
      return row({ Archive: 'file-shelf', 'Seizure room': 'evidence-shelf', Strongroom: 'dorm-shelving' }[r.name] ?? 'metal-shelving', rect, room, Math.floor(long(rect) / 1.25));
    case 'van, half stripped': // driven in from the yard, nose east, its stripped side to the cargo
      return [piece('van-stripped', rect, room, { yaw: 90 })];
    default:
      throw new Error(`blackwater-customs-interior: no piece for plan item "${name}"`);
  }
}

/** The cold store's insulated panels over its walls, a strip apart at the joints, and its cooling unit. Drawn: the walls behind are what stops you. */
function coldStore(r) {
  const [x0, z0, x1, z1] = [r.rect[0] + 0.1, r.rect[1] + 0.1, r.rect[2] - 0.1, r.rect[3] - 0.1];
  const door = FLOORS[1].doors.find((d) => d.x === r.rect[0] && d.z > r.rect[1] && d.z < r.rect[3]);
  const [d0, d1] = [door.z - door.w / 2 - 0.02, door.z + door.w / 2 + 0.02];
  const [y, h, t] = [FLOOR, 3.3, 0.03];
  const n = [];
  const panel = (...a) => n.push({ id: `customs-cold-panel-${n.length + 1}`, ...drawn(...a, '#c3c9c7') });
  const run = (a, b, put) => {
    const k = Math.max(1, Math.round((b - a) / 1.2));
    for (let i = 0; i < k; i++) put(a + ((b - a) * i) / k + 0.006, a + ((b - a) * (i + 1)) / k - 0.006);
  };
  run(x0 + t, x1 - t, (a, b) => (panel(a, z0, b, z0 + t, y, y + h), panel(a, z1 - t, b, z1, y, y + h)));
  run(z0, z1, (a, b) => panel(x1 - t, a, x1, b, y, y + h));
  run(z0, d0, (a, b) => panel(x0, a, x0 + t, b, y, y + h));
  run(d1, z1, (a, b) => panel(x0, a, x0 + t, b, y, y + h));
  panel(x0, d0, x0 + t, d1, y + 2.12, y + h);
  n.push(prefab('cooling-unit', x1 - t - 0.002, mid(r.rect)[1], { id: 'customs-cooling-unit', yaw: -90 }, FLOOR));
  return n;
}

/** The strongroom's barred grille: fixed panels to the east wall, its gate slid open behind them on a track across the room. */
function grille(r) {
  const [x0, , x1] = r.things.find((t) => t.name === 'grille').rect;
  const z = 408.7;
  return [
    ...[x0 + 0.5, x1 - 0.5].map((x, k) => prefab('cage-panel', x, z, { id: `customs-grille-${k + 1}` }, FLOOR)),
    prefab('cage-gate', x0 + 0.91, z - 0.08, { id: 'customs-grille-gate' }, FLOOR),
    { id: 'customs-grille-track', ...drawn(r.rect[0] + 0.1, z - 0.12, x1, z - 0.04, FLOOR + 2.4, FLOOR + 2.48, '#4a5058') },
  ];
}

/** Customs' furniture, both buildings and the bridge, in map coordinates with the ground at y 0. */
export function customsInterior() {
  const out = [];
  FLOORS.forEach((f, k) => {
    const y = k ? FLOOR : FLOOR_TOP;
    f.rooms.forEach((r, i) => {
      if (r.kind === 'yard') return;
      const laid = r.things.flatMap((t) => lay(t, r));
      settle(laid, r.rect);
      const tag = (r.name || r.kind).toLowerCase().replace(/[^a-z0-9]+/g, '-');
      laid.forEach((p, j) => out.push(prefab(p.id, p.x, p.z, { id: `customs-${k + 1}-${tag}-${i + 1}-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }), ...(p.loot && { loot: p.loot }) }, y + (p.up ?? 0))));
      if (r.name === 'Cold store') out.push(...coldStore(r));
      if (r.name === 'Strongroom') out.push(...grille(r));
    });
  });
  out.push(prefab('roller-door-stuck', 312, 407.6, { id: 'customs-roller-door', yaw: 90 }, 0));
  return out.map((n) => ({ ...n, pos: n.pos.map(r2) }));
}
