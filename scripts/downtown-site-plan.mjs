// Downtown's construction site, its plan: the yard and the three floors you can walk, as a sheet for
// review (docs/features/maps/downtown.md). The builder will read it, so change the plan, not the builder.
// A concrete office block that stopped at its third deck when the city emptied. Who uses it:
// - crew: in by the street gate, the canteen, the tool store, and up the concrete stair in the core;
// - materials: by lorry to the crane's laydown yard, up by crane or by the hoist on the north face;
// - and the night it stopped: a load came off the crane and took a bay of the second deck down with it.
// Three ways up to the second deck, one from each side a player comes from: the scaffold stair (west, from the
// north start), the fallen bay (east, from the northeast start), the core stair (south, from the street).
// Two up to the third: the core, and a scaffold stair off the east terrace. Ways down are everywhere: each
// deck is smaller than the one under it, so any edge is one storey's drop onto the next.
// The hoist stands loaded at the third deck. Its gates are locked while it has no power, as a real hoist's
// are; the switch is on the ground, in the site power room on the west side, and frees them for the rest of the raid.
// Map meters, north up.
//
//   node scripts/downtown-site-plan.mjs [floors.png] [yard.png]
//   node scripts/downtown-site-plan.mjs --watch     who can watch what, and how far each way is, instead
import { resolve } from 'node:path';
import { D, P, placer, row, space, walls } from './calder-office-plan.mjs';
import { sheet } from './mapkit/plan-sheet.mjs';
import { walk, watcher } from './mapkit/plan-watch.mjs';

export const FOOT = [280, 22, 328, 58];
/** The third deck: smaller, so the second is a terrace on three sides of it. */
export const TOP = [288, 22, 320, 46];
export const STAIR = [300, 36, 304.2, 46];
/** The lift shaft, no lift yet: planks across it at each deck, each set over from the last. A way down only. */
export const SHAFT = [304.2, 36, 308, 46];
/** The bay that fell, as a slope up from the ground to the second deck: foot at its north end. */
export const FALLEN = [314, 24.5, 318, 33];
/** The materials hoist on the north face, its car stopped at the third deck. */
export const HOIST = [302, 17.6, 306, 21.9];
/** The fence along the street, in runs with the two gates left out, and the one on the northeast corner. */
export const FENCE = [[[263, 74.2], [290, 80.2]], [[300, 82.2], [348, 92.4]], [[355.6, 94], [361, 95.1]], [[358.1, 43.2], [361.4, 91.4]], [[328, 12], [356.6, 39.2]]];
/** The scaffold stairs, outside the frame: ground to second deck, and second to third. */
export const SCAFFOLD_WEST = [278.3, 41.2, 279.9, 47.6];
export const SCAFFOLD_EAST = [320.15, 32.4, 321.75, 38.3];
const STARTS = { north: [240, 40], northeast: [355, 49.6] };

const T = placer({
  'rebar-stack': [5.9, 1.3], 'lumber-stack': [4.8, 1.3], 'concrete-bag-pallet-1': [1.2, 1], 'pallet-stack-double': [1.2, 1, true], 'skip-bin': [3.6, 1.9, true], 'mini-excavator': [2, 4.2, true], 'spoil-heap': [7.5, 6.4], 'crane-mast-section': [6.2, 2, true], 'cable-drum': [2.8, 1.8], 'pipe-spool': [3.2, 1.1, true],
  'tool-chest': [1, 0.6], workbench: [2.4, 0.9], 'metal-shelving': [1.2, 0.5, true], 'metal-desk': [1.5, 0.76], 'office-chair': [0.62, 0.65], 'plan-chest': [1.3, 1.34], 'folding-table-set': [1.84, 2.03], 'locker-bench': [1.9, 0.42], 'vending-machine': [1, 0.81, true], 'bunker-generator': [3.7, 1.7, true], 'ups-cabinet': [1.2, 0.86, true], 'fab-table': [2.4, 1.2], 'pipe-bender': [1.4, 0.8],
});
const zone = (z, s) => ({ ...s, zone: z });
const box = (name, [a, b, c, d], tall) => P(name, a, b, c - a, d - b, tall);
/** The frame's columns, every 8 m by 9 m, left out where a wall or the core takes their place. */
const columns = ([x0, z0, x1, z1], skip = () => false) => [284, 292, 300, 308, 316, 324].flatMap((x) => [26.5, 35.5, 44.5, 53.5].map((z) => [x, z])).filter(([x, z]) => x > x0 + 0.5 && x < x1 - 0.5 && z > z0 + 0.5 && z < z1 - 0.5 && !skip(x, z)).map(([x, z]) => P('', x - 0.35, z - 0.35, 0.7, 0.7, true));
/** New pieces this plan needs, by size: steel props under fresh concrete, blocks, glass on its frame, ducts, column cages. */
const props = (x, z) => P('props', x - 1.5, z - 0.15, 3, 0.3);
const blocks = (x, z) => P('blocks', x - 0.6, z - 0.5, 1.2, 1, true);
const glass = (x, z) => P('glass', x - 1.2, z - 0.6, 2.4, 1.2, true);
const ducts = (x, z) => P('ducts', x - 1.5, z - 0.6, 3, 1.2, true);
const cage = (x, z) => P('form', x - 0.4, z - 0.4, 0.8, 0.8, true);
const boards = (x, z) => P('boards', x - 1.2, z - 0.6, 2.4, 1.2);
const inFallen = (x, z) => x > FALLEN[0] - 0.6 && x < FALLEN[2] + 0.6 && z > FALLEN[1] - 0.6 && z < FALLEN[3] + 2.5;
const core = (up) => [space('', 'stairwell', STAIR, { things: [box(up, [300.15, 37.8, 302, 44.4]), box('', [302.2, 37.8, 304.05, 44.4])] }), space('Shaft', 'hall', SHAFT, { label: [306.1, 40], things: [box('down: planks', [304.4, 41.5, 307.8, 43.6])] })];

export const GROUND = {
  name: 'Ground, under the decks',
  foot: FOOT, edge: FOOT,
  context: [['', HOIST], ['', SCAFFOLD_WEST], ['Laydown yard, the crane', [272, 22, 277.4, 40]], ['Street gate', [290, 58.3, 312, 62]], ['East yard, the footings', [328.3, 22, 333, 58]]],
  flows: [
    ['crew', [[301, 61], [301, 54], [301.9, 47.6], [301.9, 45.2]]], ['crew', [[301, 54], [310, 53], [314, 50]]],
    ['materials', [[274, 31], [283, 31], [298, 33.2], [304, 29], [304, 20]]], ['materials', [[331, 42], [324, 42], [314, 42], [314, 48]]],
  ],
  doors: [
    D(280, 29, 4, 'z', 'outside'), D(280, 36.5, 3, 'z', 'outside'), D(280, 54.4, 1.6, 'z', 'outside'), // props hall, canteen
    D(302, 58, 5, 'x', 'outside'), D(314, 58, 3, 'x', 'outside'), // the lobby to be; the tool store's shutter
    D(304, 22, 4, 'x', 'outside'), D(312, 22, 3.4, 'x', 'outside'), D(328, 29, 5, 'z', 'outside'), D(328, 42, 4, 'z', 'outside'), D(328, 54, 1.6, 'z', 'outside'),
    D(300, 33.6, 3.6, 'z', 'open'), D(296, 40, 4, 'x', 'open'), D(285, 40, 1.4, 'x'), D(290, 46, 1.4, 'z'),
    D(292.6, 49, 2, 'x', 'open'), D(296, 56, 2, 'z', 'open'),
    D(301.9, 46, 1.8, 'x', 'open'), D(306.1, 46, 1.8, 'x', 'open'),
    D(308, 26.4, 4, 'z', 'open'), D(320, 38, 5, 'x', 'open'),
    D(311, 46, 1.8, 'x', 'gate'), D(308, 53, 1.8, 'z', 'gate'), D(320, 55, 1.4, 'z'), D(324, 46, 1.6, 'x'),
  ],
  windows: [],
  rooms: [
    zone('works', space('Props hall', 'room', [280, 22, 300, 40], { key: 'props', why: 'the deck over it was poured last: steel props in rows hold it up', loot: 'little: hand tools', label: [290, 24.4], things: [...[24.8, 27.4, 31.6, 34.2, 36.8].flatMap((z, k) => [283.6, 287.8, 292, 296.2].filter((_, i) => (i + k) % 4 !== 3).map((x) => props(x, z)))] })),
    zone('crew', space('Site office', 'room', [320, 46, 328, 58], { key: 'office', why: 'drawings, deliveries, the day\'s sheet', loot: 'plans, a laptop', label: [323.6, 54], things: [T('plan-chest', 321.2, 50.6, 90, 'plans'), T('metal-desk', 327.5, 48.6, -90, 'desk'), T('office-chair', 326.6, 48.6, 90), T('metal-desk', 327.5, 51, -90), T('office-chair', 326.6, 51, 90), T('fab-table', 323.6, 57.2, 0, 'drawings')] })),
    zone('crew', space('Canteen', 'room', [280, 49, 296, 58], { key: 'canteen', why: 'coats, boots and lunch', loot: 'JACKETS, lunch', label: [288, 51.6], things: [...row(3, 3.4, (o) => T('folding-table-set', 283.6 + o, 55.4, 0, 'table')), T('locker-bench', 283.4, 49.6, 0, 'bench'), T('locker-bench', 286.4, 49.6, 0), T('vending-machine', 295.4, 50.2, -90)] })),
    zone('crew', space('Lobby to be', 'hall', [296, 49, 308, 58], { key: 'lobby', label: [302, 55.6], things: [] })),
    space('', 'hall', [290, 40, 300, 49], { things: columns([290, 40, 300, 49]) }), space('', 'hall', [300, 46, 308, 49]),
    zone('stores', space('Hoist foot', 'hall', [300, 22, 308, 36], { key: 'hoistfoot', label: [304, 33], things: [T('pallet-stack-double', 301, 24, 0), T('pallet-stack-double', 301, 25.4, 0)] })),
    ...core('up'),
    zone('works', space('Fallen bay', 'room', [308, 22, 328, 38], { key: 'fallen', why: 'a load came off the crane and took the deck down with it', loot: 'what the load was: copper', label: [323, 33.6], things: [box('up: fallen slab', FALLEN), T('cable-drum', 323.4, 25, 0, 'copper'), T('cable-drum', 319.8, 34.6, 90), P('beams', 309.2, 33.6, 3.4, 1)] })),
    zone('stores', space('Block store', 'room', [308, 38, 328, 46], { key: 'blocks', why: 'off the lorry, straight to the block layers', loot: 'building stock', label: [314, 40.6], things: [...row(3, 1.7, (o) => blocks(309.4 + o, 43)), ...row(2, 1.7, (o) => blocks(316.4 + o, 43)), ...row(2, 1.7, (o) => blocks(324.6 + o, 39.3))] })),
    zone('stores', space('Tool store', 'room', [308, 46, 320, 58], { key: 'tools', hot: true, why: 'meshed in, signed for, and left open', loot: 'BUSY ROOM: power tools', label: [314.6, 52], things: [T('tool-chest', 308.6, 48.4, 90), T('tool-chest', 308.6, 49.6, 90), ...row(3, 1.24, (o) => T('metal-shelving', 315.4 + o, 46.5, 0)), T('workbench', 319.3, 50, -90, 'bench'), T('metal-shelving', 309.4, 57.5, 180), T('metal-shelving', 310.64, 57.5, 180), T('fab-table', 313.8, 54, 0, 'sign out')] })),
    zone('machines', space('Site power', 'room', [280, 40, 290, 49], { key: 'power', why: 'the generator, and the switch for the hoist', loot: 'fuel, electrical', label: [285.6, 44.4], things: [T('bunker-generator', 282.6, 47.8, 180, 'generator'), T('ups-cabinet', 287.8, 48.4, 180), P('HOIST SWITCH', 280.2, 41.6, 0.4, 1.4)] })),
  ],
};
export const SECOND = {
  name: 'Second deck, 3.2 m up',
  foot: FOOT, edge: TOP,
  context: [['', HOIST], ['', SCAFFOLD_WEST]],
  flows: [['crew', [[278.6, 41.4], [281.6, 40.6], [290, 41], [297, 47], [301.9, 47.4]]], ['crew', [[316, 34.4], [318, 41], [323.4, 41], [323.4, 30.4], [321, 30.4], [321, 33]]]],
  doors: [
    D(301.9, 46, 1.8, 'x', 'open'), D(306.1, 46, 1.8, 'x', 'open'),
    D(288, 33, 3, 'z', 'open'), D(296, 34, 2.4, 'x', 'open'), D(300, 27, 2.4, 'z', 'open'),
    D(288, 40.5, 3, 'z', 'open'), D(294, 46, 3, 'x', 'open'), D(300, 35, 1.8, 'z', 'open'),
    D(308, 29, 3, 'z', 'open'), D(311.5, 46, 3, 'x', 'open'), D(320, 41, 3, 'z', 'open'), D(320, 27.5, 3, 'z', 'open'),
  ],
  windows: [],
  rooms: [
    zone('works', space('Ductwork', 'room', [288, 22, 300, 34], { key: 'ducts', why: 'the first pipes and ducts going in', loot: 'PUMPS, FANS, COPPER', label: [294, 28.4], things: [ducts(290.6, 24), ducts(290.6, 25.8), T('pipe-spool', 297, 23.4, 0, 'pipes'), T('pipe-bender', 292.4, 31.6, 0), T('fab-table', 295.4, 30.6, 0, 'cutting')] })),
    zone('works', space('Wiring', 'room', [288, 34, 300, 46], { key: 'wiring', why: 'cable pulled through to every floor', loot: 'electrical', label: [293.6, 41.4], things: [T('cable-drum', 291, 44.4, 0, 'cable'), T('cable-drum', 291, 36, 0), T('metal-shelving', 299.5, 40.4, -90), T('metal-shelving', 299.5, 41.64, -90), T('fab-table', 297, 43.8, 0)] })),
    zone('works', space('', 'hall', [300, 22, 308, 36], { key: 'north2', things: [boards(304.6, 23.4), boards(304.6, 25)] })),
    ...core('up'),
    zone('works', space('Open bay', 'room', [308, 22, 320, 46], { key: 'hole', why: 'the deck stops at the hole', loot: 'little', label: [313.2, 40], things: [box('down: fallen slab', FALLEN), P('steel mats', 309, 36.4, 4.8, 2.4), T('rebar-stack', 312.4, 43.4, 0, 'rebar')] })),
    zone('open', space('West terrace', 'hall', [280, 22, 288, 58], { key: 'west2', label: [284, 51], things: [...[25, 27.4, 29.8].map((z) => blocks(283, z)), ...[34.4, 36.8].map((z) => blocks(285.4, z)), blocks(281.2, 45.6), blocks(287, 49.4), blocks(281.2, 53), blocks(284.2, 55.6)] })),
    zone('open', space('Glass deck', 'hall', [288, 46, 312, 58], { key: 'glass2', label: [301, 56.6], things: [...[290.4, 296, 304.2, 309.8].map((x, i) => glass(x, [53.6, 51, 52.4, 51][i])), glass(290.2, 47.1), glass(299, 56.2), glass(298.4, 48.6), P('scaffold', 311.25, 49.6, 1.5, 3, true), P('scaffold', 311.25, 52.62, 1.5, 3, true)] })),
    zone('open', space('East terrace', 'hall', [320, 22, 328, 46], { key: 'east2', label: [325, 41], things: [box('up', SCAFFOLD_EAST), ...[25, 27.4].map((z) => blocks(325.6, z)), ...[33, 35.4].map((z) => blocks(325.6, z))] })),
    zone('open', space('Boards and plaster', 'hall', [312, 46, 328, 58], { key: 'boards2', label: [320, 48.4], things: [glass(316.6, 47.3), glass(324.4, 49), glass(313.6, 56.9), ...row(4, 3.3, (o) => boards(315 + o, 51)), ...row(3, 3.3, (o) => boards(315 + o, 54.6)), glass(325, 54.4)] })),
  ],
};
export const THIRD = {
  name: 'Third deck, 6.4 m up',
  foot: FOOT, edge: TOP,
  outside: [],
  context: [['Hoist', HOIST], ['Drop to the west terrace', [280, 22, 287.7, 46]], ['Drop to the glass deck', [288, 48.9, 320, 52]], ['Drop to the east terrace', [320.3, 37.4, 328, 46]]],
  flows: [['crew', [[301.9, 47], [298, 44], [298, 33], [304, 30], [304, 23]]], ['crew', [[321.2, 36.4], [318.6, 38.4], [311, 34], [304, 30]]]],
  doors: [
    D(301.9, 46, 1.8, 'x', 'open'), D(306.1, 46, 1.8, 'x', 'open'), D(304, 22, 2, 'x', 'gate'), // the hoist's gate
    D(320, 37.6, 2, 'z', 'open'), { ...D(294, 46, 8, 'x', 'open'), full: true }, { ...D(314, 46, 8, 'x', 'open'), full: true }, // the scaffold stair; the south side has only a rail
    D(288, 42, 3, 'z', 'open'), D(320, 31, 3, 'z', 'open'), // gaps left in the blockwork, over the terraces
    D(300, 28, 2.4, 'z', 'open'), D(293, 32, 2.4, 'x', 'open'),
  ],
  windows: [],
  rooms: [
    zone('crew', space('Surveyors', 'room', [288, 22, 300, 32], { key: 'survey', why: 'set out every column from here; boarded in against the wind', loot: 'SURVEY KIT: lasers, optics', label: [293, 26.6], things: [T('fab-table', 290, 30.4, 0, 'drawings'), T('metal-desk', 290, 22.7, 0, 'desk'), T('office-chair', 290, 23.6, 180), P('level', 295.4, 23.4, 1, 1)] })),
    zone('works', space('Carpenters', 'hall', [288, 32, 300, 46], { key: 'carp', label: [292, 42.4], things: [T('lumber-stack', 290.8, 35, 0, 'timber'), T('lumber-stack', 290.8, 37, 0), T('workbench', 297.4, 40.4, 90, 'bench')] })),
    zone('works', space('', 'hall', [300, 22, 308, 36], { key: 'landing3', things: [] })),
    space('', 'hall', [300, 46, 308, 48.9]),
    ...core('down'),
    zone('works', space('Steel fixers', 'hall', [308, 22, 320, 46], { key: 'steel', label: [314, 43], things: [...[25, 29, 33].flatMap((z, k) => row(3, 3.6, (o) => cage(311 + (k % 2) * 1.2 + o, z))), T('rebar-stack', 313, 39.4, 0, 'rebar')] })),
  ],
};
export const SITE_PLAN = { name: 'Downtown construction site, the building', scale: 19, floors: [GROUND, SECOND, THIRD] };

/** The yard, one drawing: what comes off a lorry, in rows under the crane; the next block's footings in the east. */
export const YARD = {
  name: 'Downtown construction site, the yard', scale: 13,
  floors: [{
    name: 'The whole lot', foot: [233.5, 11.2, 361.5, 94], edge: FOOT,
    outside: [[233.5, 48.4, 261, 66], [276, 77.5, 288, 81], [312, 83.6, 319, 86], [340, 22, 358, 25.6], [346, 25.6, 358, 31], [352, 31, 358, 37]],
    context: [['', HOIST], ['', SCAFFOLD_WEST], ['Main street', [262, 84, 296, 94]]],
    flows: [['materials', [[294.2, 86], [294.2, 76], [294.2, 69], [290, 67.4], [272, 60], [272, 36], [276, 31], [281, 31]]], ['crew', [[306, 86], [303, 74], [302, 57]]], ['materials', [[352, 89], [352, 57], [343.6, 54], [343.6, 44], [327, 42]]]],
    doors: [D(294.6, 81, 9, 'x', 'outside'), D(352, 93, 7, 'x', 'outside')],
    windows: [],
    rooms: [
      zone('stores', space('Laydown yard', 'hall', [233.5, 11.2, 276, 66], { key: 'lay', loot: 'building stock', label: [241, 44], things: [box('crane', [252.6, 30, 258.6, 36], true), ...[15, 18, 21].map((z) => T('rebar-stack', 250, z, 0, 'rebar')), ...[15, 18, 21].map((z) => T('lumber-stack', 258.4, z, 0, 'timber')), T('crane-mast-section', 267, 15, 0, 'mast'), T('crane-mast-section', 267, 19, 0, 'mast'), ...[24, 27.4, 30.8, 34.2, 41, 44.4].map((z) => P('panels', 247, z, 1, 3.2, true)), P('panels', 247, 37.6, 1, 3.2, true), ...[26, 29.4, 32.8].map((z) => P('panels', 266, z, 1, 3.2, true)), ...[0, 2.2, 4.4, 6.6].flatMap((o) => [blocks(262 + o, 50), blocks(262 + o, 53)]), ...[0, 2].map((o) => T('lumber-stack', 264.6, 56.2 + o, 0, 'timber')), T('pipe-spool', 264, 61, 0, 'pipes'), T('pipe-spool', 268.4, 61, 0), ...row(4, 2, (o) => T('pallet-stack-double', 251 + o, 41.6, 0)), ...row(4, 2, (o) => T('pallet-stack-double', 263 + o, 41.6, 0)), T('cable-drum', 264.4, 64.6, 0, 'cable'), T('cable-drum', 268.4, 64.6, 0)] })),
      zone('works', space('', 'hall', [276, 58.2, 312, 81], { key: 'gate', things: [P('mixer truck', 284, 62, 8.6, 2.6, true), T('skip-bin', 279, 71.4, 0, 'skip'), T('skip-bin', 279, 74, 0, 'skip'), ...[0, 2].map((o) => blocks(299 - 2 + o, 69)), ...[0, 2].map((o) => blocks(306 + o, 64)), P('wheel wash', 292.4, 71.4, 3.6, 6)] })),
      zone('works', space('The next block\'s footings', 'hall', [312, 58.2, 358, 86], { key: 'foot', loot: 'little', label: [333, 84], things: [...[63, 69, 75].flatMap((z, k) => row(5, 6.4, (o) => P('pier', 317 + (k % 2) * 3.2 + o, z, 1.8, 1.8, true)))] })),
      zone('open', space('East yard', 'hall', [328.2, 22, 358, 58], { key: 'east', label: [350, 42], things: [T('spoil-heap', 334.6, 29, 0, 'spoil'), T('spoil-heap', 343, 36.4, 0, 'spoil'), T('mini-excavator', 337, 36, 0, 'digger'), P('container', 347.4, 46, 3, 8, true), ...row(3, 3.4, (o) => T('pipe-spool', 334.4 + o, 50.6, 0, 'pipes'))] })),
      zone('works', space('Behind the block', 'hall', [276, 11.2, 328, 21.8], { key: 'back', label: [318, 13], things: [P('mixer truck', 286, 15.3, 8.6, 2.6, true), T('skip-bin', 281, 12.3, 0, 'skip'), T('pipe-spool', 299, 13.7, 0, 'pipes'), blocks(281.4, 21), blocks(299.4, 21), blocks(315.3, 21), T('skip-bin', 312, 12.3, 0, 'skip'), T('skip-bin', 318, 14.2, 0, 'skip'), ...row(5, 3.02, (o) => P('scaffold', 282.6 + o, 18.8, 3, 1.5, true)), ...row(3, 3.02, (o) => P('scaffold', 316.6 + o, 18.8, 3, 1.5, true))] })),
    ],
  }],
};

if (import.meta.filename === process.argv[1]) {
  const [a, b] = process.argv.slice(2).filter((v) => !v.startsWith('--'));
  if (!process.argv.includes('--watch')) { await sheet(SITE_PLAN, resolve(a ?? 'node_modules/.cache/downtown-site-plan.png')); await sheet(YARD, resolve(b ?? 'node_modules/.cache/downtown-site-yard.png')); }
  else {
    const tall = (f) => f.rooms.filter((r) => r.kind !== 'stairwell').flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect));
    const all = (f) => f.rooms.filter((r) => r.kind !== 'stairwell').flatMap((r) => r.things.filter((t) => !/^(up|down)/.test(t.name)).map((t) => t.rect));
    const yard = YARD.floors[0], ground = [...walls(GROUND, FOOT), ...all(GROUND), ...all(yard), STAIR];
    const top = watcher([...walls(THIRD, TOP), ...tall(THIRD)]), floor3 = THIRD.rooms.filter((r) => r.kind !== 'stairwell');
    const spots3 = floor3.flatMap((r) => top.spots(r));
    const second = watcher([...walls(SECOND, TOP), ...tall(SECOND)]), spots2 = SECOND.rooms.filter((r) => r.kind !== 'stairwell').flatMap((r) => second.spots(r));
    // Looking down from a deck (eye 1.6 m over it) at a player on the start: what stands in the yard, by height.
    const high = { '': 3.4, panels: 3.4, container: 2.8, 'mixer truck': 3.4, digger: 2.3, pipes: 2.7, scaffold: 4.6, mast: 1.8 };
    const stands = yard.rooms.filter((r) => r.key !== 'foot').flatMap((r) => r.things.filter((t) => t.tall).map((t) => [t.rect, high[t.name] ?? 1.6]));
    const down = (w, lift, a, b) => { if (!w.sees(a, b)) return false; const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) * 4); for (let k = 1; k < n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = 1.6 + lift * (1 - t); if (stands.some(([[x0, z0, x1, z1], h]) => x > x0 && x < x1 && z > z0 && z < z1 && y < h)) return false; } return true; };
    for (const [id, at] of Object.entries(STARTS)) for (const [name, w, sp, lift] of [['second', second, spots2, 3.2], ['third', top, spots3, 6.4]]) console.log(`${name} deck: ${Math.round((100 * sp.filter((p) => w.sees(p, at)).length) / sp.length)}% of it would see the ${id} start over a bare yard, ${Math.round((100 * sp.filter((p) => down(w, lift, p, at)).length) / sp.length)}% does`);
    const gate = [304, 22.6], ways = { 'core stair': [301.9, 46.6], 'east scaffold': [319.4, 37.6] };
    console.log(`hoist gate: seen from ${spots3.filter((s) => top.sees(s, gate)).length} of ${spots3.length} m² of the third deck; gate and both ways up at once from ${spots3.filter((s) => [gate, ...Object.values(ways)].every((w) => top.sees(s, w))).length} m²`);
    const gw = watcher([...walls(GROUND, FOOT), ...tall(GROUND), ...tall(yard), STAIR, FALLEN]);
    console.log('starts see each other over the ground:', gw.sees(STARTS.north, STARTS.northeast));
    const foot = [233.5, 11.2, 361.5, 94], go = (p, q) => walk(foot, ground, p, q), n = (v) => Math.round(v);
    const up = (f, p, q) => walk(FOOT, [...walls(f, TOP), ...all(f), ...(f === SECOND ? [FALLEN, STAIR] : [STAIR])], p, q);
    for (const [id, at] of Object.entries({ ...STARTS, street: [301, 84] })) {
      const two = { scaffold: go(at, [278.6, 40.4]) + 8, 'fallen bay': go(at, [316, 23.4]) + 10, core: go(at, [301.9, 47]) + 15 };
      const head = { scaffold: [281, 40.6], 'fallen bay': [316, 34.2], core: [301.9, 47] };
      const three = Math.min(...Object.keys(two).map((k) => two[k] + up(SECOND, head[k], [321.2, 38.4]) + 8 + up(THIRD, [319, 37.6], gate)), two.core + 15 + up(THIRD, [301.9, 46.8], gate));
      console.log(`${id}: tool store ${n(go(at, [313, 51]))} m, hoist switch ${n(go(at, [281.4, 42.4]))} m, switch then gate ${n(go(at, [281.4, 42.4]) + Math.min(go([281.4, 42.4], [301.9, 47]) + 30 + up(THIRD, [301.9, 46.8], gate), go([281.4, 42.4], [278.6, 40.4]) + 8 + up(SECOND, [281, 40.6], [321.2, 38.4]) + 8 + up(THIRD, [319, 37.6], gate)))} m, second deck by`, Object.entries(two).map(([k, v]) => `${k} ${n(v)}`).join(', '), `| hoist gate ${n(three)} m`);
    }
  }
}
