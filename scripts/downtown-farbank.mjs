// Downtown's small places on the river's far bank, built for scripts/gen-downtown.mjs from the plan the user
// approved (scripts/downtown-farbank-plan.mjs: rooms, ways through and every piece are read from there, so
// change the plan, not this builder). scripts/mapkit/place-build.mjs puts each one up; LOOK gives each room
// its paint, dado and floor, and FIT what is fixed in it. The jazz club's stair down is the river builder's
// (`well` in downtown-river-plan.mjs). The loot pass and the lighting come later. Map meters.
import { FARBANK } from './downtown-farbank-plan.mjs';
import { CELLAR_STAIR, STREET as F } from './downtown-river-plan.mjs';
import { box, drawn, group, prefab } from './mapkit/nodes.mjs';
import { buildPlace, facesOf, PLACE_CEILING } from './mapkit/place-build.mjs';

const CEIL = F + PLACE_CEILING;
const C = { steel: '#6a7177', iron: '#2f3438', walnut: '#4f382b', wood: '#6b4c38', brass: '#b08d45', concrete: '#8b8c88', hazard: '#c9a53a' };
/** A room's walls, the band low on them, its floor, and a second color where the floor is laid in a pattern. */
const LOOK = {
  jazz: ['#5a4a5c', C.walnut, '#5f4433'], band: ['#8a7d86', '#4a3a4e', '#6a5646'], jstore: ['#b7b2a6', '#6f6a60', C.concrete],
  ink: ['#c9c6bf', '#7a2f2a', '#8a8d8f', '#6f7275'], crew: ['#77756b', '#3a3c3a', '#5f5d55'], inkstore: ['#cdd6d6', '#7f979c', '#a3a7a3'],
  lobby: ['#d3c6a8', '#a8582f', '#8a7357'], news: ['#c6c9c2', '#54697a', '#85898a'], air: ['#7d6a58', '#4a3a30', '#5b5f63'], mix: ['#8b9196', '#3f464c', '#5f6468'], rig: ['#b9bdb2', '#5f6b62', C.concrete], mast: ['#a3acab', '#4f5f63', '#767b7d'],
  bowls: ['#d8b98a', '#2f6b69', '#a5644c', '#975a44'], pots: ['#dedfd8', '#b08a5f', '#9a5b45'], gas: ['#b7b2a0', '#8a5a2f', C.concrete],
  front: ['#c9ccca', '#2f3f55', '#8f9395'], watch: ['#77818a', '#2f3f55', '#4f565c'], keys: ['#b9b9a8', '#5a5f45', '#77756b'], shift: ['#c4c8c2', '#4f6378', '#8a8d8a'], van: ['#b5b6b0', '#c9a53a', C.concrete], arms: ['#9aa098', '#3f4a3f', '#6d6f69'],
  west: ['#dedbd2', '#b9b3a4', '#8f7355'], hall: ['#e0ddd5', '#b9b3a4', '#8f7355'], east: ['#d3d8d8', '#a3adb0', '#8f7355'], busts: ['#a9b3ae', '#7b8a84', '#b9b4a8', '#a8a396'], easels: ['#d5d3c8', '#8b8578', '#8a7357'], racks: ['#c2beb2', '#77736a', C.concrete],
  booths: ['#d9dcd3', '#b5402f', '#d3d1c6', '#4f7f86'], fry: ['#dfe2df', '#9fb0b0', '#9a5b45', '#8d523e'], lift: ['#b9bcb8', '#39506b', '#7b7d7a'], spares: ['#bdb9a6', '#6f705a', C.concrete], garoffice: ['#c9bd98', '#6b4c38', '#77705f'],
  suits: ['#cbbfa4', '#22403a', '#7a573c'], cloth: ['#d3cdbd', '#7b7466', '#8a6f52'], hidden: ['#3f5a50', C.walnut, '#553c2d'], knock: ['#6a3f3a', C.walnut, '#4f3a30'], smug: ['#a39a86', '#5f5444', '#6f675a'],
};
const KIT = {
  prefix: 'fb', looks: LOOK,
  pendant: new Set(['jazz', 'lobby', 'bowls', 'booths', 'suits', 'hidden', 'knock']),
  leaves: { jazz: '#3f2f3f', tattoo: '#3a3c40', comedy: '#7a4a30', chili: '#2f6b69', ballroom: '#3a4650', gallery: '#5f5a50', diner: '#4f6b70', speakeasy: '#3a4a40' },
  front: { jazz: 'n', tattoo: 'n', comedy: 'n', chili: 'e', ballroom: '', gallery: 'n', diner: 'n', speakeasy: 'n' },
  mounted: new Set(['lock-key-board']),
  /** How far a piece's middle stands in front of its own origin. */
  shift: { 'bar-counter': 0.32, 'coat-rack': 0.26, 'plan-chest': 0.2, 'fridge-v2': -0.2, 'conservation-easel': -0.25, 'armored-van': -0.12 },
  locks: { ballroom: { color: '#39424a', name: 'Arms store', key: 'security-arms-key' } },
  ceilings: { jazz: '#2f2733', hidden: '#2f2a24', air: '#6f6a62' }, shades: { jazz: '#7a3f8a', hidden: '#22403a', booths: '#b5402f', bowls: '#2f6b69' },
};
export const farFaces = facesOf(FARBANK, KIT.front);

/** The gallery's pictures: one frame, each canvas in its own colors. */
const ART = [
  { frame: '#3a3430', sky: '#c98a4f', sea: '#7a3f3a', hill: '#4f2f33' }, { frame: '#8f7440', sky: '#8fa3a8', sea: '#39506b', hill: '#4a5a50' },
  { frame: '#3a3430', sky: '#d3c6a8', sea: '#5f7d5a', hill: '#8a7a4a' }, { frame: '#8f7440', sky: '#b9a9b9', sea: '#5a4a6b', hill: '#3f3a4a' },
];
/** What is fixed in a room, by its key: `put` takes nodes, `hang` a wall piece at [side, along it, up]. */
const FIT = {
  jazz: ({ put, hang, rug }) => {
    // solid rails round the stair, open at its head; their faces reach past its edges, so there's no lip to walk on
    const [x0, z0, x1, z1] = CELLAR_STAIR, z = z0 + 0.01, x = x0 + 0.01;
    put(box(x - 0.06, z - 0.06, x1, z, F, F + 1, C.walnut), drawn(x - 0.08, z - 0.08, x1 + 0.02, z + 0.02, F + 1, F + 1.05, C.brass), box(x - 0.06, z, x, z1, F, F + 1, C.walnut), drawn(x - 0.08, z + 0.02, x + 0.02, z1, F + 1, F + 1.05, C.brass));
    put(prefab('drum-kit', 33.85, 299.7, { yaw: 90 }, F + 0.3), prefab('speaker-stack', 33.6, 302, { yaw: 90 }, F + 0.3));
    hang('wall-poster', 'w', 304, 0, { art: '#8a3f5a' });
  },
  band: ({ hang, rug }) => { rug('#4a3a46', 1.2); hang('wall-poster', 'w', 300.4, 0, { art: '#b08d45' }); hang('wall-poster', 'n', 30.4, 0, { art: '#5a4a7a' }); },
  ink: ({ hang }) => { hang('wall-art-triptych', 'w', 298.4); hang('wall-art-triptych', 'e', 298.4); },
  crew: ({ hang, rug }) => { rug('#4a3330', 1); hang('wall-poster', 'n', 61.6, 0, { art: '#7a2f2a' }); },
  lobby: ({ hang, rug }) => { rug('#7a4a34', 1.4); hang('wall-poster', 's', 97.2, 0, { art: '#a8582f' }); hang('wall-poster', 's', 98.9, 0, { art: '#54697a' }); },
  news: ({ hang }) => hang('notice-board', 'w', 303.4),
  // foam wedges on the studio's walls, and its light over the door
  air: ({ r: [x0, z0, x1, z1], put }) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = x0 + 1.9 + i * 1.3, y = F + 1.5 + j * 0.5; if (x + 0.6 < x1) put(drawn(x, z0 + 0.12, x + 0.6, z0 + 0.18, y, y + 0.45, (i + j) % 2 ? '#3a3f44' : '#4f565c')); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) put(drawn(x0 + 0.12, z0 + 3.1 + i * 0.9, x0 + 0.18, z0 + 3.9 + i * 0.9, F + 1.5 + j * 0.5, F + 1.95 + j * 0.5, (i + j) % 2 ? '#3a3f44' : '#4f565c'));
    put(drawn(x0 + 0.12, 297.15, x0 + 0.2, 297.65, F + 2.5, F + 2.7, '#c94038'));
    put(drawn(x1 - 1.9, z1 - 0.2, x1 - 1.2, z1 - 0.12, F + 2.5, F + 2.7, '#c94038'));
  },
  rig: ({ hang }) => hang('notice-board', 's', 112),
  mast: ({ put }) => { for (const x of [112.2, 113.6]) put(drawn(x, 302, x + 0.08, 305, F + 0.03, F + 0.045, C.hazard)); },
  bowls: ({ hang }) => { hang('menu-board', 'w', 299.4, 2.1); hang('wall-poster', 'n', 158.6, 0, { art: '#a8382c' }); },
  front: ({ hang, rug }) => { rug('#4f5a66', 1.6); hang('wall-screen', 's', 205); hang('notice-board', 'e', 283); },
  watch: ({ hang }) => { hang('cctv-wall', 'n', 215.8, 0); },
  shift: ({ hang }) => hang('notice-board', 's', 213.4),
  van: ({ put }) => { for (const x of [204.1, 207.8]) put(drawn(x, 296, x + 0.1, 305, F + 0.03, F + 0.045, C.hazard)); },
  arms: ({ put }) => put(drawn(213.4, 298.2, 219.4, 298.3, F + 0.03, F + 0.045, C.hazard)),
  west: ({ hang }) => { hang('framed-painting', 'w', 281.6, 0.15, ART[0]); hang('framed-painting', 'w', 284.2, 0.15, ART[1]); hang('framed-painting', 'w', 286.8, 0.15, ART[2]); hang('framed-painting', 'e', 287.6, 0.15, ART[3]); },
  hall: ({ hang }) => { hang('framed-painting', 's', 296.2, 0.25, ART[1]); hang('framed-painting', 's', 299.8, 0.25, ART[2]); },
  east: ({ hang }) => { hang('framed-painting', 'e', 281.6, 0.15, ART[3]); hang('framed-painting', 'e', 287, 0.15, ART[0]); },
  busts: ({ hang }) => { hang('framed-painting', 'n', 295.6, 0.15, ART[1]); hang('wall-art-triptych', 's', 295.6); hang('framed-painting', 'e', 296, 0.15, ART[2]); },
  booths: ({ hang }) => { hang('wall-screen', 's', 341.4); hang('wall-poster', 's', 331.4, 0, { art: '#b5402f' }); },
  lift: ({ put, hang }) => { for (const z of [293.2, 297.5]) put(drawn(330.4, z, 337, z + 0.1, F + 0.03, F + 0.045, C.hazard)); hang('wall-poster', 'e', 299, 0, { art: '#39506b' }); },
  garoffice: ({ hang }) => hang('notice-board', 's', 347),
  suits: ({ hang, rug }) => { rug('#3f5a50', 1.9); hang('framed-painting', 'e', 283.6); },
  cloth: ({ hang }) => hang('wall-poster', 'e', 285.4, 0, { art: '#22403a' }),
  hidden: ({ r, put, hang }) => { put(drawn(360.9, 294.6, 370.2, 300, F + 0.03, F + 0.045, '#5a2f2a')); hang('portrait-gilt', 'w', 298); hang('framed-painting', 's', 361.8); hang('wall-art-triptych', 'e', 294.6); },
  knock: ({ rug }) => rug('#3a2826', 1.1),
  smug: ({ hang }) => hang('notice-board', 'n', 377),
};

/** All of them, each from its plan and its building in downtown-plan.mjs. */
export const farPlaces = (buildings) => group('Small places on the far bank', FARBANK.floors.map((f) => buildPlace(f, buildings.find((b) => b.id === f.id), { ...KIT, fit: FIT })));
