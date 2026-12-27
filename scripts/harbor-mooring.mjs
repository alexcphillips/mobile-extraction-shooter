// Harbor's mooring gang's store (HB-2), built from its plan (harbor-middle-plan.mjs, `mooring-store`),
// used by gen-harbor.mjs in map meters, heights too: the mess and the gear store of the gang that
// ties the ships up, on the quay between the lock and the berth. Tarred weatherboard on a stone
// base, white trim and a rusty iron roof, unlike the lock's brick across the road. It hides the
// spawn south of it from the north, so its south wall has no window. Not yet: loot.
import { BUILDINGS } from './harbor-middle-plan.mjs';
import { onWall, piece, settle } from './harbor-dorms-interior.mjs';
import { buildingKit } from './mapkit/building.mjs';
import { cornersOf, dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const PLAN = BUILDINGS.find((b) => b.id === 'mooring-store');
/** The ground, the paving's top at the doors, the floor over it, the walls' top. */
const GROUND = 2, FLOOR = 2.16, TOP = r2(FLOOR + PLAN.h), T = 0.1, PITCH = 32;
const C = { board: '#33373a', lap: '#3d4245', stone: '#8f8b7f', white: '#d3d0c4', roof: '#7a4a3a', ridge: '#643c30', door: '#a5803c', floor: '#7f7a6e', inside: '#a89f8a', lining: '#aba28d', ceiling: '#8d8570', glass: '#c2cdc8', step: '#a5a196' };
const [X0, Z0, X1, Z1] = PLAN.rooms.reduce((a, { rect: r }) => [Math.min(a[0], r[0]), Math.min(a[1], r[1]), Math.max(a[2], r[2]), Math.max(a[3], r[3])], [Infinity, Infinity, -Infinity, -Infinity]);
const RECT = [X0, Z0, X1, Z1], OUT = [X0 - T, Z0 - T, X1 + T, Z1 + T];
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));

function bones() {
  const openings = [], doors = [], steps = [];
  for (const d of PLAN.doors) {
    openings.push({ axis: 'z', c: d.x, at: d.z, w: d.w, y: FLOOR, h: 2.2 });
    doors.push({ type: 'door', pos: [d.x, FLOOR, d.z], yaw: 90, size: [r2(d.w - 0.04), 2.18], color: C.door });
    if (d.style !== 'outside') continue;
    const [a, b] = d.x === X0 ? [OUT[0] - 0.6, OUT[0]] : [OUT[2], OUT[2] + 0.6];
    steps.push(box(a, d.z - d.w / 2 - 0.2, b, d.z + d.w / 2 + 0.2, GROUND, FLOOR - 0.03, C.step));
  }
  for (const r of PLAN.rooms) for (const [x, z0, , z1] of r.windows) openings.push({ axis: 'z', c: x, at: r3((z0 + z1) / 2), w: r2(z1 - z0), y: r2(FLOOR + 1), h: 1.1, glass: C.glass });
  const seg = (axis, c, a, b) => ({ axis, c, a, b, yb: FLOOR, yt: TOP }), wall = PLAN.rooms[0].rect[2];
  return [
    ...ided('mooring-floor', union([OUT], [], GROUND, FLOOR, C.floor)),
    ...roomWalls({ rooms: [{ r: RECT, yb: FLOOR, yt: TOP }], segs: [seg('x', Z0, X0, X1), seg('x', Z1, X0, X1), seg('z', X0, Z0, Z1), seg('z', X1, Z0, Z1), seg('z', wall, Z0, Z1)], openings, inside: C.inside, outside: C.lining }),
    ...ided('mooring-door', doors), ...ided('mooring-step', steps),
    { id: 'mooring-ceiling', ...box(...OUT, TOP, TOP + 0.12, C.ceiling) },
  ];
}

function outside(nodes) {
  const D = dresser({ id: 'mooring', nodes, rooms: [{ r: RECT, yb: FLOOR, yt: TOP }], colors: [C.lining] });
  for (const f of D.faces) {
    D.cover(f, FLOOR, FLOOR + 0.55, 0.07, C.stone, 'base');
    D.cover(f, FLOOR + 0.55, TOP, 0.02, C.board, 'tar'); // on the outside only: the walls are lined pale within
    D.laps(f, FLOOR + 0.55, TOP, { step: 0.3, p: 0.045, color: C.lap });
    D.trims(f, { color: C.white, w: 0.12, p: 0.06 });
    D.bars(f, { color: C.white, pane: 0.7, cross: true });
  }
  D.corners(cornersOf(RECT), FLOOR + 0.55, TOP, C.white);
  // its name, over the door on the lock's road and long on the wall toward the bridge
  D.sign(D.face('-x', FLOOR + 1, X0), 'MOORINGS', 408.5, FLOOR + 2.5, 0.16, { board: C.white, color: C.board, p: 0.07 });
  D.sign(D.face('-z', FLOOR + 1, Z0), 'MOORINGS', (X0 + X1) / 2, FLOOR + 1.5, 0.28, { board: C.white, color: C.board, p: 0.07 });
  const eave = r2(TOP + 0.2), { nodes: slopes, ridge } = buildingKit({ C: {} }).roof('mooring-roof', OUT[0], OUT[2], OUT[1], OUT[3], eave, PITCH, { roof: C.roof, gable: C.board }), z = (Z0 + Z1) / 2;
  return [...D.out, ...slopes, { id: 'mooring-ridge', ...drawn(OUT[0] - 0.32, z - 0.14, OUT[2] + 0.32, z + 0.14, ridge - 0.02, ridge + 0.13, C.ridge) }];
}

const KIT = { table: 'table-and-chairs', bench: 'ship-bench', 'hawser drum': 'cable-drum', 'lashing rack': 'lashing-rack', 'hoist rack': 'hoist-rack', 'splicing bench': 'ship-workbench', 'rope coils': 'rope-coil-pallet' };
const ON_WALL = { oilskins: 'coat-rack', board: 'notice-board' };
const inside = () => PLAN.rooms.flatMap((r, i) => {
  const laid = r.things.map((t) => (ON_WALL[t.name] ? { ...onWall(ON_WALL[t.name], t.rect, r.rect), wall: true } : piece(KIT[t.name], t.rect, r.rect)));
  settle(laid, r.rect);
  return laid.map((p, j) => prefab(p.id, r2(p.x), r2(p.z), { id: `mooring-room-${i + 1}-in-${j + 1}`, ...(p.yaw && { yaw: p.yaw }) }, FLOOR));
});

/** The gang's winch and a spare hawser drum behind the store, one each side of the spawn there: the
 * store hides it from the north, these from along the quay, both low enough to fire over. */
const yard = () => [
  prefab('mooring-winch', 456.6, 416.6, { id: 'mooring-winch', yaw: 90 }, GROUND),
  prefab('cable-drum', 469.6, 416.4, { id: 'mooring-drum', yaw: 90 }, GROUND),
];

export const MOORING_RECTS = [OUT];
export function mooringStore() { const n = bones(); return [...n, ...inside(), ...outside(n), ...yard()]; }
