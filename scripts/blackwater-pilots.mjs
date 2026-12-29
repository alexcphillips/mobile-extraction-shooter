// Blackwater's pilots' office (HB-2), built from its plan (blackwater-middle-plan.mjs, `pilots`), used by
// gen-blackwater.mjs in map meters, heights too: where the harbor's pilots wait for a ship to bring in.
// The smallest house of the row, set furthest back from the road: blue-gray boards and white trim
// under a hipped roof, a signal mast over it, the pilot flag by its door. Behind it one of their
// launches stands ashore on a cradle, square across the back lane, which goes round her bow. She is
// the same boat as the way out off the south quay (blackwater-boat-kit.mjs). Its loot is blackwater-loot.mjs.
import { CRADLE_H } from './blackwater-boat-kit.mjs';
import { hip } from './blackwater-lock.mjs';
import { BUILDINGS, PIECES, outline } from './blackwater-middle-plan.mjs';
import { planFurniture, planHouse } from './blackwater-plan-house.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { drawn, prefab, r2 } from './mapkit/nodes.mjs';

const PLAN = BUILDINGS.find((b) => b.id === 'pilots'), T = 0.1;
/** The ground, the floor over it, the walls' top. */
const GROUND = 2, FLOOR = 2.14, TOP = r2(FLOOR + PLAN.h);
const C = { board: '#7f929b', lap: '#889ba4', base: '#6e6c66', white: '#dcd9cc', door: '#9a4a34', floor: '#7a6d5a', inside: '#b7b5a6', lining: '#b9b7a9', ceiling: '#97968a', glass: '#c2d0d4', step: '#a5a196', roof: '#484e53', steel: '#8b9296', red: '#a83c32', dark: '#2d3338', word: '#26394a' };
const RECT = outline(PLAN), [X0, Z0, X1, Z1] = RECT;
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));

/** Light in the chart room, over head height: toward the road it would look down on whoever stops in the bay. */
const HIGH = [{ axis: 'z', c: X1, at: 307.4, w: 2.4, y: 2.4, h: 0.6 }];

function outside(house) {
  const D = dresser({ id: 'pilots', nodes: house.nodes, rooms: house.rooms, colors: [C.lining] });
  for (const f of D.faces) {
    D.cover(f, FLOOR + 0.4, TOP, 0.02, C.board, 'board');
    D.cover(f, FLOOR, FLOOR + 0.4, 0.07, C.base, 'base');
    D.laps(f, FLOOR + 0.4, TOP - 0.18, { step: 0.26, p: 0.045, color: C.lap });
    D.skin(f, f.a, f.b, TOP - 0.18, TOP, 0.08, C.white, 'frieze');
    D.trims(f, { color: C.white, w: 0.13, p: 0.07 });
    D.bars(f, { color: C.white, pane: 0.7, cross: true });
  }
  D.corners(cornersOf(RECT), FLOOR + 0.4, TOP - 0.18, C.white);
  D.sign(D.face('+x', FLOOR + 1, X1), 'PILOTS', 303.9, FLOOR + 2.35, 0.15, { board: C.word, color: C.white, p: 0.08 });
  D.sign(D.face('-x', FLOOR + 1, X0), 'PILOTS', 302.2, FLOOR + 1.7, 0.2, { board: C.word, color: C.white, p: 0.08 });
  return D.out;
}

/** The hipped roof, and the signal mast on it: a yard, two stays' worth of flags, the pilots' white over red lamps. */
function roof() {
  const x = (X0 + X1) / 2, z = (Z0 + Z1) / 2, y = r2(TOP + 0.12), rise = 1.9, m = r2(y + 0.16 + rise - 0.1), n = hip('pilots-roof', RECT, y, rise, C.roof);
  n.push(
    { id: 'pilots-mast', ...drawn(x - 0.07, z - 0.07, x + 0.07, z + 0.07, m, m + 5.4, C.white) }, { id: 'pilots-yard', ...drawn(x - 0.04, z - 1.7, x + 0.04, z + 1.7, m + 3.4, m + 3.48, C.white) },
    ...ided('pilots-lamp', [[4.9, C.white], [4.55, C.red]].map(([h, c]) => drawn(x + 0.07, z - 0.12, x + 0.3, z + 0.12, m + h, m + h + 0.22, c))),
    // the pilot flag: white by the mast, red outside it, one at each end of the yard
    ...ided('pilots-flag', [-1.6, 0.6].flatMap((o) => [drawn(x - 0.02, z + o + 0.5, x + 0.02, z + o + 1, m + 2.55, m + 3.3, C.white), drawn(x - 0.02, z + o, x + 0.02, z + o + 0.5, m + 2.55, m + 3.3, C.red)])),
  );
  return n;
}

const KIT = { 'duty desk': 'metal-desk', chair: 'office-chair', settle: 'ship-bench', 'chart table': 'chart-table', 'radio desk': 'ship-radio-desk', 'plan chest': 'plan-chest' };

/** The launch ashore, on her cradle, bow to the lane. */
function yard() {
  const [a, b, c, d] = PIECES.find((t) => t.name === 'cutter').rect, x = r2((a + c) / 2), z = r2((b + d) / 2);
  return [prefab('launch-cradle', x, z, { id: 'pilots-cradle' }, GROUND), prefab('pilot-launch', x, z, { id: 'pilots-launch' }, r2(GROUND + CRADLE_H))];
}

export const PILOTS_RECTS = PLAN.rooms.map(({ rect: [a, b, c, d] }) => [a - T, b - T, c + T, d + T]);
export function pilotsOffice() {
  const house = planHouse({ plan: PLAN, id: 'pilots', ground: GROUND, floor: FLOOR, colors: C, high: HIGH });
  return [...house.nodes, ...planFurniture({ plan: PLAN, id: 'pilots', floor: FLOOR, kit: KIT, walls: { 'tide board': 'notice-board' }, yaws: { 'duty desk': 270 } }), ...outside(house), ...roof(), ...yard()];
}
