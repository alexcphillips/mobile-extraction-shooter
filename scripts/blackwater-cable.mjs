// Blackwater's cable landing station (HB-2, m2), built from its plan (blackwater-cable-plan.mjs): the bones
// only. Used by gen-blackwater.mjs, in map meters, heights too. It builds:
// - The upper floor, level with the yard: the transmission, control and power rooms.
// - The cable vault under its west half, opening onto the terrace; under its east half, solid ground.
// - The stair between them in its own walled bay.
// The ground under the whole house is open (CABLE_CELLS), so its walls and floors stand in for it.
// The furniture is blackwater-cable-interior.mjs, the outside blackwater-cable-exterior.mjs, the yard, the
// terrace and the jetty blackwater-cable-grounds.mjs. Its loot is blackwater-loot.mjs.
import { FLOORS, HOUSE, LOW, STAIR, TOP, VAULT } from './blackwater-cable-plan.mjs';
import { box, r2, r3 } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

export const ROOF = r2(TOP + 3.2); // the roof's underside
export const UNDER = r2(TOP - 0.2); // the vault's ceiling
const BOTTOM = 0.3, T = 0.1;
export const LOOK = { inside: '#b7bbb2', outside: '#cbc4b2', concrete: '#8f8c83', cellar: '#74756f', floor: '#7f8480', vault: '#86847c', roof: '#6b7072', steel: '#5a6166', door: '#2f5d62', glass: '#c2cdc8', stair: '#98978f' };

export const grow = ([a, b, c, d], by) => [a - by, b - by, c + by, d + by];
export const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));
const seg = (axis, c, a, b, yb, yt) => ({ axis, c, a, b, yb, yt });
const outline = ([a, b, c, d], yb, yt) => [seg('x', b, a, c, yb, yt), seg('x', d, a, c, yb, yt), seg('z', a, b, d, yb, yt), seg('z', c, b, d, yb, yt)];

/** A plan floor's doors, openings and windows. The vault's way out is a shutter left up, no door. */
function ways(id, floor, y) {
  const openings = [], doors = [];
  for (const d of floor.doors) {
    const [c, at] = d.axis === 'x' ? [d.z, d.x] : [d.x, d.z], shutter = d.w >= 3, solid = d.style === 'outside';
    const h = shutter ? 2.5 : d.style === 'open' ? 2.5 : solid ? 2.3 : 2.1;
    openings.push({ axis: d.axis, c, at, w: d.w, y, h });
    if (d.style === 'open' || shutter) continue;
    doors.push({ type: 'door', pos: d.axis === 'x' ? [at, y, c] : [c, y, at], ...(d.axis === 'z' && { yaw: 90 }), size: [r2(d.w - 0.04), r2(h - 0.02)], color: solid ? LOOK.steel : LOOK.door });
  }
  for (const r of floor.rooms) for (const [x0, z0, x1, z1] of r.windows ?? []) {
    const o = z0 === z1 ? { axis: 'x', c: z0, at: r3((x0 + x1) / 2), w: r2(x1 - x0) } : { axis: 'z', c: x0, at: r3((z0 + z1) / 2), w: r2(z1 - z0) };
    openings.push({ ...o, y: r2(y + 1), h: 1.3, glass: LOOK.glass });
  }
  return { openings, doors: ided(`${id}-door`, doors) };
}

const [SX0, SZ0, SX1, SZ1] = STAIR, HEAD = SZ0 + 0.9, FOOT = SZ1 - 1.3;

export function cableBones() {
  const [a, b, c, d] = HOUSE, up = ways('cable-up', FLOORS.upper, TOP), low = ways('cable-low', FLOORS.lower, LOW);
  const well = [SX0 + T, HEAD, SX1 - T, SZ1 - T];
  return [
    // the vault: its floor runs out under its walls and the stair bay's
    ...ided('cable-vault-floor', union([grow(VAULT, T), grow(STAIR, T)], [], BOTTOM, LOW, LOOK.vault)),
    ...roomWalls({ rooms: [VAULT, STAIR].map((r) => ({ r, yb: LOW, yt: UNDER })), segs: [...outline(VAULT, LOW, UNDER), seg('x', SZ1, SX0, SX1, LOW, UNDER), seg('x', SZ0, SX0, SX1, LOW, UNDER), seg('z', SX1, SZ0, SZ1, LOW, UNDER)], openings: low.openings, inside: LOOK.cellar, outside: LOOK.concrete }), ...low.doors,
    // under the east half, solid to the hill
    ...[[BOTTOM, LOW], [LOW, UNDER]].flatMap(([y0, y1], k) => ided(`cable-base-${k + 1}`, union([[VAULT[2] + T, b - T, c + T, SZ0 - T], [SX1 + T, SZ0 - T, c + T, d + T]], [], y0, y1, LOOK.concrete))),
    { type: 'stairs', id: 'cable-stair', color: LOOK.stair, pos: [r3((SX0 + SX1) / 2), LOW, r3((HEAD + FOOT) / 2)], yaw: 180, size: [r3(SX1 - SX0 - 2 * T), TOP - LOW, r3(FOOT - HEAD)] },
    ...ided('cable-floor', union([grow(HOUSE, T)], [well], UNDER, TOP, LOOK.floor)),
    ...roomWalls({ rooms: [{ r: HOUSE, yb: TOP, yt: ROOF }], segs: [...outline(HOUSE, TOP, ROOF), seg('z', VAULT[2], b, d, TOP, ROOF), seg('x', SZ0, SX0, c, TOP, ROOF), seg('z', SX1, SZ0, d, TOP, ROOF)], openings: up.openings, inside: LOOK.inside, outside: LOOK.outside }), ...up.doors,
    ...ided('cable-roof', union([grow(HOUSE, 0.3)], [], ROOF, ROOF + 0.3, LOOK.roof)),
  ];
}

/** The outline paving stops at, and the terrain's cells (2 m) opened under the house. */
export const CABLE_RECTS = [grow(HOUSE, T)];
export function cableCells(cell = 2) {
  const out = [], [x0, z0, x1, z1] = HOUSE;
  for (let j = z0 / cell; j < z1 / cell; j++) for (let i = x0 / cell; i < x1 / cell; i++) out.push([i, j]);
  return out;
}
