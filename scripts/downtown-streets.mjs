// Downtown's small places on the north, west and east streets, built for scripts/gen-downtown.mjs from the
// plan the user approved (scripts/downtown-streets-plan.mjs: rooms, ways through and every piece are read
// from there, so change the plan, not this builder). scripts/mapkit/place-build.mjs puts each one up; LOOK
// gives each room its paint, dado and floor, and FIT what is fixed in it. The loot pass and the lighting
// come later. Map meters.
import { STREET as F } from './downtown-river-plan.mjs';
import { STREETS } from './downtown-streets-plan.mjs';
import { drawn, group, prefab } from './mapkit/nodes.mjs';
import { buildPlace, facesOf, PLACE_CEILING } from './mapkit/place-build.mjs';

const CEIL = F + PLACE_CEILING;
const C = { steel: '#6a7177', iron: '#2f3438', walnut: '#4f382b', wood: '#6b4c38', brass: '#b08d45', concrete: '#8b8c88', hazard: '#c9a53a' };
/** A room's walls, the band low on them, its floor, and a second color where the floor is laid in a pattern. */
const LOOK = {
  brew: ['#d8c9ac', '#4a3527', '#7d5f45'], roast: ['#c2b69f', '#7a3b30', C.concrete], green: ['#c4b79b', '#857a66', C.concrete], cup: ['#a9b09a', C.walnut, '#6b4f3a'],
  camera: ['#c9ced0', '#3a4a5a', '#7f8488'], studio: ['#8b9196', '#4f565c', '#5f6468'], optic: ['#b9c2bd', '#4f6b66', '#7b807c'],
  surplus: ['#c2b894', '#4f5a3c', '#8d8674'], mend: ['#cfc8b2', '#7b7a5c', '#8a7357'], bales: ['#bdb9a6', '#6f705a', C.concrete], kit: ['#8b9078', '#3f4733', '#6a5b46'],
  taps: ['#a3825c', '#2f4a3b', '#6b4a34'], darts: ['#4f6354', C.walnut, '#5f4433'], grill: ['#d9dcd7', '#a3adab', '#9a5b45', '#8d523e'], cellar: ['#c4c0b3', '#77736a', C.concrete], landlord: ['#a89a78', C.walnut, '#5d4a3a'],
  ring: ['#bdb6a5', '#8a2f2a', '#6f6a61'], change: ['#cfd6d4', '#5f7f86', '#a9aca6'], cut: ['#dbe0dc', '#7fa39b', '#b5b9b3'],
  aisles: ['#dde0d8', '#2f7a4e', '#c2c3ba', '#aeb3a8'], back: ['#c4c0b3', '#77736a', C.concrete], chill: ['#d5dee0', '#8fa0a4', '#8c9394'], till: ['#b8bba9', '#55604f', '#6f6a5a'],
  press: ['#c5c8c2', '#5b6f86', C.concrete], copy: ['#d6d9da', '#39506b', '#a3a7a8'], forge: ['#8f8a76', '#4a4436', '#57503f'],
  foyer: ['#4a3a58', '#241c2c', '#3a3040'], lounge: ['#54304f', '#241c2c', '#3f2f38'], floor: ['#2f2940', '#5a3a8a', '#262433', '#353048'], promoter: ['#6a4a52', C.walnut, '#3f3338'], door: ['#8a8790', '#4a4752', '#57555c'],
  stage: ['#77727c', '#3a3742', '#4d4a50'], kegs: ['#a7a49d', '#6a675f', C.concrete], mens: ['#7f8f99', '#2f4a5f', '#9aa1a4'], womens: ['#9a8292', '#6a3a55', '#a19da0'],
  pawn: ['#c9b27f', '#7a5a2a', '#7d6246'], pledge: ['#a9a48c', '#5f5a45', '#78705d'], pback: ['#b7b2a0', '#77715f', C.concrete],
  chairs: ['#dfe2df', '#a8382c', '#c4c6c0', '#8d989c'], stolen: ['#a8a79b', '#5f625a', '#77756b'], towels: ['#cdd6d6', '#7f979c', '#a3a7a3'],
  gems: ['#c9bfd0', '#43305c', '#8a7f8f'], setting: ['#cbc7b8', '#6a6252', '#857c6c'], strong: ['#9aa0a3', '#565d62', '#7b8083'], buyer: ['#a69a84', C.walnut, '#5d4f44'],
  guns: ['#b5a888', '#3f4a3a', '#73583f'], smith: ['#bcbcb0', '#5b6158', C.concrete], armsroom: ['#8d9488', '#3a423a', '#6d6f69'], loads: ['#c0b595', '#8a5a2f', C.concrete],
  tables: ['#d9ccae', '#2f6b69', '#8a6548'], bake: ['#dedfd8', '#b08a5f', '#a5644c', '#975a44'], flour: ['#cfc8b6', '#8b8370', C.concrete],
};
const KIT = {
  prefix: 'st', looks: LOOK,
  pendant: new Set(['brew', 'cup', 'taps', 'darts', 'landlord', 'foyer', 'lounge', 'promoter', 'gems', 'buyer', 'tables', 'guns', 'pawn']),
  leaves: { coffee: C.walnut, clothing: '#4a5240', bar: '#4a3a30', convenience: '#4f6357', nightclub: '#2a2533', pawn: '#5f4630', barber: '#7a3a34', jewelry: '#4a3c58', cafe: C.wood },
  front: { coffee: 'we', clothing: 's', bar: 'w', convenience: 's', nightclub: '', pawn: 'w', barber: 'w', jewelry: 'w', cafe: 'ws' },
  mounted: new Set(['medicine-cabinet']),
  /** How far a piece's middle stands in front of its own origin. */
  shift: { 'coat-rack': 0.26, 'salon-station': 0.33, 'pawn-case': 0.18, 'plan-chest': 0.2, 'speaker-stack': 0.18, 'toilet-stall': 0.16, dartboard: 0.06, 'weight-bench': -0.08, 'milling-machine': -0.09, 'fridge-v2': -0.2 },
  /** The jeweler's trays are searched like a bank's. */
  holds: (piece) => (piece === 'deposit-boxes' ? { container: piece, mix: { blend: 'deposit-box', empty: 0.4 }, searched: 'deposit-boxes-open' } : null),
  spots: (piece, key) => (key === 'gems' && piece === 'glass-counter' ? { blend: 'jewelry-case' } : null),
  ceilings: { floor: '#1d1b28', foyer: '#2a2433', lounge: '#2a2230' }, shades: { darts: '#2f6b4a', lounge: '#c23adf', foyer: '#5a6df0' },
  unlit: (key) => key === 'floor',
};
export const streetFaces = facesOf(STREETS, KIT.front);

/** A light run along a room's two long walls. */
const neon = ([x0, z0, x1, z1], put, low, high) => { for (const [a, b, c, d] of [[x0 + 0.12, z0 + 0.12, x1 - 0.12, z0 + 0.18], [x0 + 0.12, z1 - 0.18, x1 - 0.12, z1 - 0.12]]) put(drawn(a, b, c, d, F + 3.15, F + 3.22, low), drawn(a, b, c, d, F + 3.32, F + 3.37, high)); };
/** What is fixed in a room, by its key: `put` takes nodes, `hang` a wall piece at [side, along it, up]. */
const FIT = {
  brew: ({ hang }) => hang('menu-board', 'n', 70.6, 2.1),
  cup: ({ rug, hang }) => { rug('#6a4a3a', 1.6); hang('framed-painting', 'n', 82.4); },
  green: ({ put }) => { for (const x of [80.8, 87.2]) put(drawn(x, 19, x + 0.1, 23.4, F + 0.03, F + 0.045, C.hazard)); },
  camera: ({ hang }) => { hang('wall-art-triptych', 's', 92); hang('wall-poster', 'n', 101.4, 0, { art: '#54697a' }); },
  optic: ({ hang }) => hang('notice-board', 's', 93),
  surplus: ({ hang }) => hang('notice-board', 'n', 78),
  mend: ({ hang }) => hang('guard-jacket', 'w', 45, 1.75),
  kit: ({ rug }) => rug('#4d4a38', 2),
  taps: ({ hang }) => { hang('wall-screen', 's', 124.9); },
  landlord: ({ rug }) => rug('#5a3a34', 1.6),
  ring: ({ hang }) => { hang('wall-poster', 'w', 23, 0, { art: '#8a3a30' }); hang('wall-poster', 's', 151.6, 0, { art: '#39506b' }); hang('wall-screen', 'n', 151.4); },
  cut: ({ hang }) => hang('notice-board', 's', 139.6),
  aisles: ({ put }) => { for (const z of [49, 53.6]) for (const x of [117, 128.4]) { for (const e of [-0.9, 0.9]) put(drawn(x + e - 0.015, z - 0.015, x + e + 0.015, z + 0.015, F + 3, CEIL - 0.03, C.iron)); put(drawn(x - 1.1, z - 0.04, x + 1.1, z + 0.04, F + 2.62, F + 3, '#2f7a4e')); } },
  till: ({ hang }) => hang('cctv-wall', 'n', 131.8),
  copy: ({ hang }) => hang('wall-poster', 'n', 146, 0, { art: '#54697a' }),
  forge: ({ rug }) => rug('#4a3d33', 1.8),
  foyer: ({ r, put, rug }) => { rug('#5a2a4a', 1.4); neon(r, put, '#5a6df0', '#c23adf'); },
  lounge: ({ r, put }) => neon(r, put, '#c23adf', '#5a6df0'),
  // tiles lit from under, four bars of light over the floor and a mirror ball
  floor: ({ put }) => {
    const on = ['#c23adf', '#5a6df0', '#3fb6c9'];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i * 2 + j) % 3) put(drawn(79.4 + i * 2, 94.9 + j * 2, 81.3 + i * 2, 96.8 + j * 2, F + 0.045, F + 0.055, on[(i + j) % 3]));
    for (const x of [78, 82.4, 86.8, 91.2]) put(drawn(x - 0.05, 92.6, x + 0.05, 102.4, CEIL - 0.34, CEIL - 0.26, C.iron), ...[93.6, 96.6, 99.6].flatMap((z, k) => [drawn(x - 0.12, z, x + 0.12, z + 0.3, CEIL - 0.62, CEIL - 0.34, C.iron), drawn(x - 0.09, z + 0.03, x + 0.09, z + 0.27, CEIL - 0.64, CEIL - 0.62, on[k])]));
    for (const x of [78, 91.2]) for (const z of [93, 102]) put(drawn(x - 0.02, z - 0.02, x + 0.02, z + 0.02, CEIL - 0.26, CEIL - 0.03, C.steel));
    put(prefab('disco-ball', 84.6, 98.1, {}, CEIL - 0.03));
  },
  promoter: ({ rug, hang }) => { rug('#7a2f4a', 1.3); hang('wall-poster', 'e', 97.4, 0, { art: '#6a3a8a' }); },
  stage: ({ hang }) => hang('wall-poster', 'n', 63, 0, { art: '#8a5a3a' }),
  chairs: ({ hang }) => hang('wall-art-triptych', 'w', 140.2),
  gems: ({ r: [x0, , x1], put }) => put(drawn(x0 + 1.2, 166.6, x1 - 2, 169.4, F + 0.03, F + 0.045, '#5a3f72')),
  setting: ({ hang }) => hang('notice-board', 'w', 165),
  buyer: ({ rug }) => rug('#4d3a4a', 1.2),
  guns: ({ hang }) => { hang('deer-mount', 'n', 342.9, 0); },
  armsroom: ({ put }) => put(drawn(345.3, 196.9, 352.7, 197, F + 0.03, F + 0.045, C.hazard)),
  tables: ({ hang }) => { hang('menu-board', 'n', 341.4, 2.1); hang('framed-painting', 'e', 208.8); },
};

/** All of them, each from its plan and its building in downtown-plan.mjs. */
export const streetPlaces = (buildings) => group('Small places on the streets', STREETS.floors.map((f) => buildPlace(f, buildings.find((b) => b.id === f.id), { ...KIT, fit: FIT })));
