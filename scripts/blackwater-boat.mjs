// Blackwater's pilot boat (HB-2): the map's way out in the south-east, from its plan
// (blackwater-middle-plan.mjs), used by gen-blackwater.mjs in map meters, heights too. A pontoon afloat under
// the quay wall, a brow down to it from where the wall steps back, a shelter over the wait with its
// back to the quay, so nobody on the quay looks down on whoever stands there, and the launch alongside.
import { BOAT } from './blackwater-middle-plan.mjs';
import { paint } from './mapkit/lettering.mjs';
import { box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';
import { railing, WELL_LIP } from './mapkit/railing.mjs';

const C = { deck: '#8b7657', plank: '#75624a', float: '#4b5257', pile: '#5d4d3a', board: '#80705a', steel: '#5a6166', roof: '#2f5d62', band: '#c96a2b', word: '#ecebe3' };
const QUAY = 2, AFLOAT = 0.6, H = 2.35, T = 0.12;
const ided = (id, list) => list.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));

function pontoon() {
  const [x0, z0, x1, z1] = BOAT.pontoon, [a, b, c, d] = BOAT.brow, w = r2(d - b);
  return [
    { id: 'boat-pontoon', ...box(x0, z0, x1, z1, AFLOAT - 0.22, AFLOAT, C.deck) },
    ...ided('boat-float', [[x0 + 0.3, x0 + 4.4], [x0 + 5, x1 - 5], [x1 - 4.4, x1 - 0.3]].map(([p, q]) => box(p, z0 + 0.3, q, z1 - 0.3, -0.6, AFLOAT - 0.22, C.float))),
    ...ided('boat-plank', Array.from({ length: Math.floor(x1 - x0) }, (_, i) => drawn(x0 + 0.5 + i, z0, x0 + 0.54 + i, z1, AFLOAT, AFLOAT + 0.008, C.plank))),
    // the piles it rides up and down on
    ...ided('boat-pile', [[x0 + 0.3, z1 + 0.2], [x1 + 0.22, z1 - 0.5]].map(([x, z]) => ({ type: 'cylinder', pos: [r2(x), -3, r2(z)], radius: 0.2, height: 6.2, color: C.pile, sides: 8 }))),
    // the brow, open underneath: steps drawn small, walked as a slope
    { type: 'stairs', id: 'boat-brow', color: C.steel, pos: [r3((a + c) / 2), AFLOAT, r3((b + d) / 2)], yaw: -90, size: [w, r2(QUAY - AFLOAT), r2(c - a)], steps: 10, thickness: 0.3 },
    ...railing('boat-brow-rail', [a, d - WELL_LIP], [c, d - WELL_LIP], QUAY, C.steel, AFLOAT),
    ...[x0 + 1.4, x1 - 1].map((x, k) => prefab('quay-bollard', x, z1 - 0.45, { id: `boat-bollard-${k + 1}`, scale: 0.7 }, AFLOAT)),
  ];
}
function shelter() {
  const [x0, z0, x1, z1] = BOAT.shelter, [y0, y1] = [AFLOAT, AFLOAT + H];
  return [
    { id: 'boat-shelter-back', ...box(x0, z0, x1, z0 + T, y0, y1, C.board) }, { id: 'boat-shelter-e', ...box(x1 - T, z0 + T, x1, z1, y0, y1, C.board) }, { id: 'boat-shelter-w', ...box(x0, z0 + T, x0 + T, z0 + 1.9, y0, y1, C.board) },
    ...ided('boat-shelter-post', [[x0, z1 - T], [(x0 + x1) / 2, z1 - T]].map(([x, z]) => box(x, z, x + T, z + T, y0, y1, C.pile))),
    { id: 'boat-shelter-roof', ...box(x0 - 0.3, z0 - 0.1, x1 + 0.2, z1 + 0.3, y1, y1 + 0.12, C.roof) },
    { id: 'boat-shelter-bench', ...box(x0 + 1, z0 + T, x1 - 1, z0 + 0.52, y0 + 0.4, y0 + 0.46, C.plank) }, ...ided('boat-shelter-leg', [x0 + 1.2, x1 - 1.3].map((x) => box(x, z0 + T, x + 0.1, z0 + 0.46, y0, y0 + 0.4, C.pile))),
  ];
}
/** The board at the brow's head, read from the quay road: how anyone knows it's a way out. */
function board() {
  const [x, z] = BOAT.board, w = 2.6;
  return [
    ...ided('boat-board-post', [x - w / 2 + 0.1, x + w / 2 - 0.2].map((p) => box(p, z - 0.05, p + 0.1, z + 0.05, QUAY - 0.2, QUAY + 2.5, C.steel))),
    { id: 'boat-board', ...box(x - w / 2, z - 0.09, x + w / 2, z - 0.05, QUAY + 1.5, QUAY + 2.45, C.roof) },
    ...ided('boat-board-word', paint('PILOT BOAT', { at: [x, QUAY + 1.76, z - 0.09], out: [0, -1], cell: 0.066, color: C.word, off: 0.004, depth: 0.012, fine: true })),
    prefab('flood-light', ...BOAT.light, { id: 'boat-flood', yaw: 160 }, QUAY),
  ];
}
/** Her side deck away from the pontoon, filled: fenders stowed at both ends of it, so nobody waits behind the wheelhouse. */
function fenders() {
  const x = (BOAT.launch[0] + BOAT.launch[2]) / 2, z = (BOAT.launch[1] + BOAT.launch[3]) / 2 + 1.05, y = 0.81;
  return [
    ...ided('boat-fender-rack', [-1.9, 1.3].map((a) => box(x + a, z, x + a + 0.6, z + 0.44, y, y + 0.95, C.steel))),
    ...ided('boat-fender', [-1.75, -1.45, 1.45, 1.75].map((a) => ({ type: 'cylinder', pos: [r2(x + a), r2(y + 0.95), r2(z + 0.22)], radius: 0.13, height: 0.4, color: C.band, sides: 8 }))),
    { id: 'boat-side-deck', ...box(x - 1.3, z, x + 1.3, z + 0.52, y, y + 2, C.steel, { invisible: true }) },
    ...ided('boat-side-rail', [0.5, 0.95].map((h) => box(x - 1.3, z + 0.38, x + 1.3, z + 0.42, y + h - 0.04, y + h, C.steel))),
  ];
}
export const pilotBoat = () => [...pontoon(), ...shelter(), ...board(), ...fenders(), prefab('pilot-launch', (BOAT.launch[0] + BOAT.launch[2]) / 2, (BOAT.launch[1] + BOAT.launch[3]) / 2, { id: 'boat-launch' }, -0.85)];
/** The way out: the pontoon past the brow's foot. Always open. */
export const boatZone = () => {
  const [a, b, c, d] = BOAT.zone;
  return { id: 'pilot-boat', name: 'Pilot boat', points: [[a, b], [c, b], [c, d], [a, d]], extraction: { y: AFLOAT, height: 2.4 } };
};
