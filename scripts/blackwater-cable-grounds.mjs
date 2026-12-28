// The cable landing station's grounds (HB-2), from its plan (blackwater-cable-plan.mjs), used by
// gen-blackwater.mjs in map meters, heights too. It builds:
// - The fenced yard at the top, its hard standing, gate, fallen panel and plant.
// - The terrace below it, the steps down the bank to it, the chamber the cable comes up through.
// - The jetty: its gate, let go from the control room (blackwater-cable-interior.mjs), mesh down both
//   sides to where the water is too deep to wade, and past it the map's way out in the west.
// - The culvert that carries the track over the gully.
import { ided, LOOK } from './blackwater-cable.mjs';
import { LIVERY } from './blackwater-cable-exterior.mjs';
import { GATE_ID } from './blackwater-cable-interior.mjs';
import { BEACON, EXTRACT, FENCE, GAPS, GATE, HOUSE, JETTY, PIECES, SHELTER, STEPS, TERRACE, YARD } from './blackwater-cable-plan.mjs';
import PLAN from './blackwater-plans/c.mjs';
import { piece } from './blackwater-dorms-interior.mjs';
import { fenceRun } from './mapkit/fence.mjs';
import { along, box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';
import { union } from './mapkit/rooms.mjs';

const C = { slab: '#a5a298', line: '#8d8a80', deck: '#8b7657', plank: '#75624a', pile: '#5d4d3a', board: '#80705a', cable: '#26282a', steel: '#5a6166', warn: '#d9a62c', word: '#26282a' };
export const YARD_Y = 3.86, YARD_TOP = 3.96, LOW_TOP = 0.96, DECK = 1;
const [X0, Z0, X1] = YARD;
const gap = (side) => { const [, at, w] = GAPS.find((g) => g[0] === side); return [at - w / 2, at + w / 2]; };
const ground = (x, z) => PLAN.heightAt(x, z);

function yard() {
  const [g0, g1] = gap('e'), [n0] = gap('n'), T = 0.1;
  const slabs = [[24, 286.4, 50, HOUSE[1] - T], [50, g0, X1 + 0.6, g1], [HOUSE[0] - 2.4, 303, HOUSE[0] - T, 306.2], [HOUSE[2] + T, HOUSE[1] - T, 49.8, 309]];
  return [
    ...ided('cable-yard-slab', union(slabs, [], YARD_Y - 0.4, YARD_TOP, C.slab)),
    ...ided('cable-yard-joint', [30.5, 37, 43.5].map((x) => drawn(x - 0.03, 286.5, x + 0.03, HOUSE[1] - 0.2, YARD_TOP, YARD_TOP + 0.01, C.line))),
    ...FENCE.flatMap(([a, b, c, d], k) => fenceRun(`cable-fence-${k + 1}`, [a, b], [c, d], { panel: 'palisade-fence', y: YARD_Y })),
    prefab('palisade-fence-down', n0 + 1.5, Z0, { id: 'cable-fence-down' }, YARD_Y),
    // the fence's last meter to the house, and the gate slid back along the fence inside
    { id: 'cable-wing', ...box(HOUSE[2] + T, 309.85, HOUSE[2] + 1, 310.15, 2.6, YARD_Y + 2.2, LOOK.outside) },
    ...[g0, g1].map((z, k) => ({ id: `cable-gate-pier-${k + 1}`, ...box(X1 - 0.2, z - 0.2 + (k ? 0.2 : -0.2), X1 + 0.2, z + 0.2 + (k ? 0.2 : -0.2), YARD_Y - 0.4, YARD_Y + 2.7, LOOK.outside) })),
    prefab('depot-gate-leaf', X1 - 0.45, g1 + 2.7, { id: 'cable-gate-leaf', yaw: 90 }, YARD_Y),
    prefab('flood-light', 21.2, 285.2, { id: 'cable-flood-1', yaw: 45 }, YARD_Y),
  ];
}

function terrace() {
  const [x0, z0, x1, z1] = TERRACE, [a, b, c, d] = STEPS, w = 0.06;
  return [
    ...ided('cable-terrace', union([[26, z0 + 0.1, x1, z1], [x0, d, 26, z1], [JETTY[0], z1, JETTY[2], z1 + 0.6]], [], 0.3, LOW_TOP, C.slab)),
    ...ided('cable-terrace-joint', [32.5, 38.4].map((x) => drawn(x - 0.03, z0 + 0.6, x + 0.03, z1 - 0.1, LOW_TOP, LOW_TOP + 0.01, C.line))),
    { type: 'stairs', id: 'cable-steps', color: C.slab, pos: [r3((a + c) / 2), LOW_TOP, r3((b + d) / 2)], yaw: 180, size: [r2(c - a), r2(YARD_TOP - LOW_TOP), r2(d - b)] },
    ...ided('cable-steps-head', [box(a, b - 1.2, c, b, YARD_Y - 0.4, YARD_TOP, C.slab)]),
    ...[a - w, c + w].flatMap((x, k) => railing(`cable-steps-rail-${k + 1}`, [x, b], [x, d], YARD_TOP, C.steel, LOW_TOP)),
    prefab('flood-light', 43.4, 311.2, { id: 'cable-flood-2', yaw: -45 }, LOW_TOP),
    prefab('cable-beacon', ...BEACON, { id: 'cable-beacon' }, r2(ground(...BEACON) - 0.1)),
    // the sea cable: out of the vault, through the chamber, down the beach beside the jetty into the cove
    ...ided('cable-sea', [[[30.5, 1.05, 308], [30.5, 1.05, 312.7]], [[30.5, 1.05, 314.3], [30.5, 1.05, 318]], ...[318, 321, 324, 327].map((z) => [[30.5, r2((z === 318 ? 1 : ground(30.5, z)) + 0.05), z], [30.5, r2(ground(30.5, z + 3) + 0.05), z + 3]])].map(([p, q]) => along(p, q, 0.12, 0.12, C.cable))),
  ];
}

/** The mesh runs to where nobody can wade: from the gate this far out. */
const MESH = 327;
function jetty() {
  const [x0, z0, x1, z1] = JETTY, n = [], H = 2.38, W = 1.8, m = (x0 + x1) / 2, side = (x1 - x0 - W) / 2;
  n.push({ id: 'jetty-deck', ...box(x0, z0 + 0.6, x1, z1, DECK - 0.22, DECK, C.deck) });
  n.push(...ided('jetty-plank', Array.from({ length: 16 }, (_, i) => drawn(x0, z0 + 1.6 + i, x1, z0 + 1.64 + i, DECK, DECK + 0.008, C.plank))));
  for (let z = z0 + 2; z <= z1; z += 3.2) for (const x of [x0 + 0.2, x1 - 0.2]) n.push({ id: `jetty-pile-${n.length}`, type: 'cylinder', pos: [x, -2.6, r2(Math.min(z, z1 - 0.2))], radius: 0.16, height: 2.6 + DECK - 0.22, color: C.pile, sides: 8 });
  // the gate: a steel frame across the deck, solid either side of the mesh leaf, its housing over it
  for (const [k, a, b] of [[1, x0 - 0.3, x0 + side], [2, x1 - side, x1 + 0.3]]) n.push({ id: `jetty-frame-${k}`, ...box(a, GATE - 0.08, b, GATE + 0.08, 0.2, DECK + H, C.steel) });
  n.push({ id: 'jetty-frame-top', ...box(x0 - 0.3, GATE - 0.16, x1 + 0.3, GATE + 0.16, DECK + H, DECK + H + 0.42, LIVERY.teal) });
  n.push(...ided('jetty-warn', [[x0 - 0.2, x0 + side - 0.1], [x1 - side + 0.1, x1 + 0.2]].map(([a, b]) => drawn(a, GATE - 0.1, b, GATE - 0.08, DECK + 1.2, DECK + 1.6, C.warn))));
  n.push({ type: 'door', id: GATE_ID, name: 'Jetty gate', pos: [m, DECK, GATE], yaw: 180, size: [W, H], thickness: 0.06, color: C.steel, look: 'cage-gate', rollUp: true, lamp: { pos: [0, H + 0.48, 0], size: [0.26, 0.12, 0.2] } });
  for (const [k, x] of [x0 + 0.01, x1 - 0.01].entries()) for (let z = GATE + 0.58, i = 1; z < MESH; z++, i++) n.push(prefab('cage-panel', x, r2(z), { id: `jetty-mesh-${k + 1}-${i}`, yaw: 90 }, DECK));
  // past it, a rail to the shelter; open where the workboat lies
  n.push(...railing('jetty-rail-w', [x0 + WELL_LIP, MESH + 0.3], [x0 + WELL_LIP, SHELTER.west[1] - 0.1], DECK, C.steel));
  n.push(...shelter());
  for (const [k, z] of [328.2, 335.2].entries()) n.push(prefab('quay-bollard', x1 - 0.45, z, { id: `jetty-bollard-${k + 1}`, scale: 0.7 }, DECK));
  return n;
}

/** The landing shelter at the end: boards on posts, a lean roof of sheet falling to the west. */
function shelter() {
  const { west, south, east } = SHELTER, H = 2.3, n = [], [x0, z0, x1, z1] = [west[0], west[1], south[2], south[3]], P = 0.12;
  n.push({ id: 'jetty-shelter-w', ...box(...west, DECK, DECK + H, C.board) }, { id: 'jetty-shelter-s', ...box(...south, DECK, DECK + H, C.board) }, { id: 'jetty-shelter-e', ...box(...east, DECK, DECK + H, C.board) });
  n.push(...ided('jetty-shelter-post', [[x0 + 0.12, z0], [x1 - P, z0], [x1 - P, east[1] - P]].map(([x, z]) => box(x, z, x + P, z + P, DECK, DECK + H, C.pile))));
  n.push(...ided('jetty-shelter-rail', [[x0 - 0.03, z0, x0, z1], [x0, z1, x1, z1 + 0.03]].flatMap((r) => [0.35, 1.7].map((y) => drawn(...r, DECK + y, DECK + y + 0.12, C.pile)))));
  n.push({ id: 'jetty-shelter-roof', ...box(x0 - 0.25, z0 - 0.25, x1 + 0.15, z1 + 0.25, DECK + H, DECK + H + 0.1, LIVERY.teal) });
  n.push({ id: 'jetty-shelter-bench', ...box(x0 + 0.12, 331.4, x0 + 0.5, 334.6, DECK + 0.4, DECK + 0.46, C.plank) }, ...ided('jetty-shelter-leg', [331.6, 334.3].map((z) => box(x0 + 0.16, z, x0 + 0.46, z + 0.08, DECK, DECK + 0.4, C.pile))));
  return n;
}

const THING = { van: ['cargo-van', 90, { colors: { paint: '#c9ccc4', band: '#2f5d62' } }], 'cable drum trailer': ['cable-drum-trailer', 90], generator: ['bunker-generator', 90], 'fuel tank': ['diesel-tank', 0], 'cable drum': ['cable-drum', 90], 'beach chamber': ['beach-chamber', 0], 'cable winch': ['cable-winch', 0], workboat: ['inshore-boat', 180] };
/** Where the workboat rides: its model's keel is at 0. */
const KEEL = -0.35;
const things = () => PIECES.map(({ name, rect }, k) => {
  const [id, yaw, extra] = THING[name], [x, z] = [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2];
  const p = ['cable-drum-trailer'].includes(id) ? { x, z } : piece(id, rect, YARD, { yaw });
  const y = name === 'workboat' ? KEEL : name === 'cable winch' ? DECK : rect[1] > HOUSE[3] ? LOW_TOP : YARD_TOP;
  return prefab(id, r2(p.x), r2(p.z), { id: `cable-out-${k + 1}-${id}`, ...(yaw && { yaw }), ...extra }, y);
});

/** The ground as the terrain draws it, between the corners of its 2 m cells. */
const drawnGround = (x, z) => {
  const [i, j] = [Math.floor(x / 2) * 2, Math.floor(z / 2) * 2], [u, v] = [(x - i) / 2, (z - j) / 2];
  return (ground(i, j) * (1 - u) + ground(i + 2, j) * u) * (1 - v) + (ground(i, j + 2) * (1 - u) + ground(i + 2, j + 2) * u) * v;
};
/** The pipe's two mouths where the track crosses the gully. */
const culvert = () => [[70, 284, 180], [70, 292.4, 0]].map(([x, z, yaw], k) => prefab('culvert-end', x, z, { id: `track-culvert-${k + 1}`, ...(yaw && { yaw }) }, r2(Math.min(...[-1.75, 0, 1.75].flatMap((dx) => [-0.4, 0].map((dz) => drawnGround(x + dx, z + (yaw ? -dz : dz))))))));

export const cableGrounds = () => [...yard(), ...terrace(), ...jetty(), ...things(), ...culvert()];
/** The way out on the jetty's far end, past the gate. */
export const jettyZone = () => ({ id: 'cable-jetty', name: 'Cable jetty', points: [[EXTRACT[0], EXTRACT[1]], [EXTRACT[2], EXTRACT[1]], [EXTRACT[2], EXTRACT[3]], [EXTRACT[0], EXTRACT[3]]], extraction: { y: DECK, height: 2.5 } });
