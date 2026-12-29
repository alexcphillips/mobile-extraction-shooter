// Blackwater's transit shed and its timber ground (HB-2), built from their plan (blackwater-middle-plan.mjs,
// `transit-shed` and the timber and trailers among PIECES), used by gen-blackwater.mjs in map meters,
// heights too: where goods wait for the ship, on the basin's east bank. Two halls out of line with
// each other, each under its own barrel roof, in weathered concrete with rust-red doors, and the
// tally office on their south end. The shed is the covered way from the jammed bridge to the ship;
// the timber ground is the broken one beside it. Two timber trailers wait up the berth's road, for
// whoever walks down from the rail depot. Its loot is blackwater-loot.mjs.
import { BUILDINGS, PIECES } from './blackwater-middle-plan.mjs';
import { planFurniture, planHouse, splitShared } from './blackwater-plan-house.mjs';
import { dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab, r2, r3 } from './mapkit/nodes.mjs';

const PLAN = BUILDINGS.find((b) => b.id === 'transit-shed'), T = 0.1;
/** The ground, the floor over it, the halls' walls' top, the office's height and its walls' top. */
const GROUND = 2, FLOOR = 2.12, TOP = r2(FLOOR + PLAN.h), OFFICE_H = 3.2, LOW = r2(FLOOR + OFFICE_H), RISE = 3.1;
const C = { wall: '#a39f92', pier: '#8d897e', base: '#6d6b65', door: '#8a4a38', curtain: '#94523e', roof: '#6b6f6c', gable: '#b0ab9c', trim: '#5a5f60', floor: '#85837b', inside: '#aaa698', lining: '#aca89a', ceiling: '#84857f', glass: '#bccac8', step: '#a19d92', steel: '#5b6266', word: '#8a4a38', dark: '#2f3335', white: '#d9d5c8' };
const rectOf = (name) => PLAN.rooms.find((r) => r.name === name).rect, TIMBER = rectOf('Timber hall'), PAPER = rectOf('Paper hall'), OFFICE = rectOf('Tally office'), SPLIT = TIMBER[3];
const mid = ([a, b, c, d]) => [(a + c) / 2, (b + d) / 2];
const ided = (id, nodes) => nodes.map((n, k) => ({ id: `${id}-${k + 1}`, ...n }));

/** Light over head height, down the halls' two outer long walls: nobody looks out of it. */
const HIGH = [
  ...[455.2, 461, 466.8].map((at) => ({ axis: 'x', c: TIMBER[1], at, w: 3, y: 4.9, h: 1.2 })),
  ...[458.4, 464.2].map((at) => ({ axis: 'x', c: PAPER[3], at, w: 3, y: 4.9, h: 1.2 })),
];

function outside(house) {
  const D = dresser({ id: 'transit', nodes: house.nodes, rooms: house.rooms, colors: [C.lining] });
  for (const f of D.faces) {
    D.cover(f, FLOOR + 0.6, f.yt, 0.02, C.wall, 'wall');
    D.cover(f, FLOOR, FLOOR + 0.6, 0.06, C.base, 'base');
    D.skin(f, f.a, f.b, f.yt - 0.35, f.yt, 0.1, C.pier, 'beam');
    if (f.yt > LOW && f.b - f.a > 6) D.ribs(f, FLOOR + 0.6, f.yt - 0.35, { step: 5, w: 0.5, p: 0.14, color: C.pier, clear: 0.3 });
    for (const o of f.ops) if (o.w > 4) D.shutter(f, o, { box: C.steel, curtain: C.curtain, drop: 0.6, h: 0.45 });
    D.trims(f, { color: C.trim, w: 0.14, p: 0.08 });
    D.bars(f, { color: C.trim, pane: 0.75, cross: true });
  }
  // which shed, in letters to read over the basin and from the timber ground
  const sign = (dir, c, text, z, y, cell) => D.sign(D.faces.filter((f) => f.alongZ && f.s === (dir === '+x' ? 1 : -1) && f.yt > LOW).find((f) => Math.abs(f.c - c) < 0.2 && f.a < z && f.b > z), text, z, FLOOR + y, cell, { board: C.white, color: C.word, p: 0.16 });
  sign('-x', PAPER[0], 'TRANSIT SHED', mid(PAPER)[1], 5, 0.27); sign('+x', PAPER[2], 'TRANSIT SHED', mid(PAPER)[1], 5, 0.27);
  sign('-x', TIMBER[0], 'TIMBER', mid(TIMBER)[1], 5, 0.27); sign('+x', TIMBER[2], 'TIMBER', mid(TIMBER)[1], 5, 0.27);
  D.sign(D.face('-x', FLOOR + 1, OFFICE[0]), 'TALLY', mid(OFFICE)[1], FLOOR + 2.46, 0.1, { board: C.word, color: C.white, p: 0.16 });
  return D.out;
}

/** A barrel roof along x over a hall: one solid arched block, its gable faces a shade paler, and a vent down its crown. */
function barrel(id, [a, b, c, d]) {
  const z = (b + d) / 2, half = (d - b) / 2, y = r2(TOP + 0.12), N = 8;
  const arc = (k) => Array.from({ length: N + 1 }, (_, i) => { const u = -1 + (2 * i) / N; return [r3(u * half * k), r3(RISE * k * (1 - u * u))]; });
  const block = (x0, x1, k) => { const x = (x0 + x1) / 2, h = (x1 - x0) / 2; return { type: 'hull', pos: [r3(x), y, r3(z)], points: [-h, h].flatMap((q) => arc(k).map(([v, w]) => [r3(q), w, v])) }; };
  return [
    { id: `${id}-roof`, ...block(a - 0.3, c + 0.3, 1), color: C.roof },
    ...[[a - 0.33, a - 0.3], [c + 0.3, c + 0.33]].map(([p, q], i) => ({ id: `${id}-gable-${i + 1}`, ...block(p, q, 0.93), color: C.gable })),
    // the gable's louver, and the crown's vent (drawn: nothing gets up there)
    ...ided(`${id}-louver`, [a - 0.36, c + 0.33].flatMap((x) => [0, 1, 2, 3].map((k) => drawn(x, z - 1.4, x + 0.03, z + 1.4, y + 0.7 + k * 0.3, y + 0.86 + k * 0.3, C.dark)))),
    { id: `${id}-vent`, ...drawn(a + 2, z - 0.7, c - 2, z + 0.7, y + RISE - 0.2, y + RISE + 0.45, C.trim) }, { id: `${id}-vent-cap`, ...drawn(a + 1.8, z - 0.95, c - 1.8, z + 0.95, y + RISE + 0.45, y + RISE + 0.57, C.roof) },
  ];
}

function roofs() {
  const [a, b, c, d] = [OFFICE[0] - T, OFFICE[1] + T, OFFICE[2] + T, OFFICE[3] + T], y = r2(LOW + 0.12), w = 0.2;
  return [
    ...barrel('transit-timber', [TIMBER[0] - T, TIMBER[1] - T, TIMBER[2] + T, SPLIT]), ...barrel('transit-paper', [PAPER[0] - T, SPLIT, PAPER[2] + T, PAPER[3] + T]),
    // the office: a flat roof in a low parapet, and the hall's wall over it, which is pale inside paint underneath
    ...ided('transit-office-parapet', [[a, b, a + w, d], [c - w, b, c, d], [a + w, d - w, c - w, d]].map((r) => box(...r, y, y + 0.35, C.pier))),
    { id: 'transit-office-back', ...drawn(a, b, c, b + 0.02, y, TOP - 0.35, C.wall) }, { id: 'transit-office-beam', ...drawn(a, b, c + 0.1, b + 0.1, TOP - 0.35, TOP, C.pier) },
  ];
}

/** Roof trusses' bottom chords across each hall, and a row of lamps down it. */
const overhead = () => ided('transit-over', [TIMBER, PAPER].flatMap(([a, b, c, d]) => [
  ...[1, 2, 3].map((k) => a + ((c - a) * k) / 4).flatMap((x) => [drawn(x - 0.1, b + T, x + 0.1, d - T, TOP - 0.4, TOP - 0.28, C.steel), drawn(x - 0.06, b + T, x + 0.06, d - T, TOP - 0.1, TOP, C.steel), ...[1, 2, 3, 4, 5].map((q) => b + ((d - b) * q) / 6).map((z) => drawn(x - 0.04, z - 0.04, x + 0.04, z + 0.04, TOP - 0.28, TOP - 0.1, C.steel))]),
]));

const KIT = { timber: ['timber-package-stack', 1, 2], 'paper reels': ['paper-reel-pair', 3, 2], desk: 'metal-desk', shelf: ['metal-shelving', 2], 'tally counter': 'tally-counter', pigeonholes: 'mail-pigeonholes', chair: 'office-chair', scale: 'platform-scale' };

/** A third pack on every stack of two: three high can't be climbed, and two can, for a look over everything. */
const third = (nodes) => nodes.flatMap((n) => (n.prefab === 'timber-package-stack' ? [n, prefab('timber-package', n.pos[0], n.pos[2], { id: `${n.id}-top`, ...(n.yaw && { yaw: n.yaw }) }, r2(n.pos[1] + 2.09))] : [n]));

/** The timber ground's blocks, each three stacks of two packs side by side, and the trailers. */
function ground() {
  const east = PIECES.filter((t) => t.rect[0] > 440), packs = [];
  for (const { rect: [a, b, c, d] } of east.filter((t) => t.name === 'timber')) for (const s of [-1, 1]) packs.push([(a + c) / 2 + s * 0.625, (b + d) / 2]);
  // eased apart along the course: a pack is a hair wider than half a stack
  const at = (x, k) => r2(x + ((k % 6) - 2.5) * 0.04);
  return [
    ...packs.map(([x, z], k) => prefab('timber-package-stack', at(x, k), r2(z), { id: `transit-timber-pack-${k + 1}`, yaw: 90 }, GROUND)),
    ...east.filter((t) => t.name === 'trailer').map(({ rect }, k) => { const [x, z] = mid(rect); return prefab('timber-trailer', r2(x), r2(z), { id: `transit-trailer-${k + 1}` }, GROUND); }),
  ];
}

export const TRANSIT_RECTS = PLAN.rooms.map(({ rect: [a, b, c, d] }) => [a - T, b - T, c + T, d + T]);
export function transitShed() {
  const house = planHouse({ plan: PLAN, id: 'transit', ground: GROUND, floor: FLOOR, colors: C, high: HIGH, heights: { 'Tally office': OFFICE_H }, cartH: 4.2 });
  return [...splitShared(house), ...third(planFurniture({ plan: PLAN, id: 'transit', floor: FLOOR, kit: KIT, walls: { notices: 'notice-board' } })), ...outside(house), ...roofs(), ...overhead()];
}
export const timberGround = () => third(ground());
