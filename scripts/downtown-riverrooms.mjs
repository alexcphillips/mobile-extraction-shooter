// Downtown's rooms in the riverwalk's walls, built for scripts/gen-downtown.mjs from the plan the user
// approved (scripts/downtown-riverrooms-plan.mjs: rooms, ways through and every piece are read from there, so
// change the plan, not this builder). scripts/mapkit/place-build.mjs puts each one up, down on the walk's
// level; the fronts, the stage and the stairs to the street are scripts/downtown-river.mjs's. LOOK gives each
// room its paint, dado and floor, and FIT what is fixed in it. On the bend a place is built square, along the
// reach, and turned into place. The loot pass and the lighting come later.
import { WALK as F } from './downtown-river-plan.mjs';
import { onReach } from './downtown-river.mjs';
import { reachOf, RIVERROOMS } from './downtown-riverrooms-plan.mjs';
import { drawn, group } from './mapkit/nodes.mjs';
import { buildPlace, PLACE_CEILING } from './mapkit/place-build.mjs';

const CEIL = F + PLACE_CEILING;
const C = { walnut: '#4f382b', stone: '#a79b87', concrete: '#85867f' };
/** A room's walls, the band low on them, its floor, and a second color where the floor is laid in a pattern. */
const LOOK = {
  dine: ['#d9c6a6', '#8a3b2c', '#7d5c42'], taco: ['#e0bd78', '#2f7f86', '#b0654a', '#a35a42'], cook: ['#dfe2df', '#9fb0b0', '#9a5b45'], cold: ['#cfd8da', '#8fa3a8', '#a3a7a3'], dry: ['#c2b99f', '#77705f', C.concrete],
  wine: ['#9c8f7c', '#5c2a3a', '#77695a'], gifts: ['#dccdad', '#a8583a', '#8a7055'], curios: ['#4f5a50', C.walnut, '#5a4232'],
  strum: ['#b98a63', '#3b2a22', '#6f5139'], luthier: ['#c6bda8', '#6b4c38', '#85745f'],
  blue: ['#5a4a5c', C.walnut, '#553f34'], taps: ['#b5805f', '#2f4a3b', '#6f543f'], glasses: ['#d3dbd8', '#7f979c', '#9a5b45'], casks: ['#a39a86', '#5f5444', '#6f6a60'],
  scoops: ['#ecdccb', '#c8708a', '#e0d8cc', '#c98a9c'], candy: ['#d3dccb', '#a8382c', '#d9d0c0', '#b9574a'], boil: ['#dedfd8', '#b08a5f', '#9a5b45'], fumes: ['#8f8a7c', '#4f4c44', '#67645b'],
  bloom: ['#c9cfb4', '#4f7a4a', '#a08a6f'], stems: ['#dde0d6', '#7f9a7a', '#8a8d85'],
  songs: ['#4d4660', '#8f2f74', '#3f3a4a'], duet: ['#3f5a6b', '#24343f', '#3a3f4a'], solo: ['#6b3f5a', '#3a2433', '#433a45'], tapes: ['#77756b', '#3a3c3a', '#55544e'], dress: ['#d6c6b9', '#8a5a66', '#7a5f4c'], robes: ['#b3aa9a', '#6f675a', '#6a5a4a'],
  props: ['#a59b88', '#5f5a50', '#6f5f4c'], steaks: ['#7a4a3a', '#2f211b', '#5a3f2f'], grillk: ['#d8d9d3', '#8f9a98', '#8d523e'], hang: ['#dce3e4', '#9fb0b5', '#8f9698'],
  quay: ['#c3d0d2', '#2f6f9a', '#857560'], skippers: ['#b9b9a8', '#39506b', '#77695a'],
  shells: ['#cfdad6', '#2f5c6b', '#dcdcd2', '#7f9aa0'], ice: ['#c6cfd0', '#8fa3a8', '#8f9492'], brims: ['#cfb58a', '#5b3a28', '#77573f'], domes: ['#6f7361', '#3f4338', '#5c4a3a'],
  shots: ['#b98563', '#3b2a22', '#7d6450'],
  slip: ['#a9bcc0', '#3f5a66', '#8a7a62'], nightcrew: ['#4f5a5f', '#2b3236', '#4a4f50'],
  fins: ['#a8bcc4', '#39506b', '#7f8a8c'], air: ['#c9cfcc', '#c9a53a', '#85898a'], finds: ['#8f8672', '#4f4a3c', '#5f5a4f'],
  tango: ['#a3555a', '#5a2a2f', '#9a6f45'], wraps: ['#b99a8a', '#6a3a3f', '#6f5646'], tune: ['#8a7a72', '#4a3a3a', '#6a5646'],
  agave: ['#d9a066', '#7a2f3a', '#a5644c', '#975a44'], prints: ['#cdc6b2', '#3f4f6b', '#7d6650'], plates: ['#a3a69c', '#4f5f58', '#6a6d68'],
  mix: ['#44564a', '#2b332d', '#4f3d2d'], velvet: ['#5a3f45', '#33242a', '#45343a'], bitters: ['#a89f8a', '#5f5a4a', '#6f685a'],
};
const KIT = {
  prefix: 'rr', looks: LOOK, y: F, slab: true, front: {}, mounted: new Set(), holds: () => null,
  pendant: new Set(['dine', 'taco', 'wine', 'curios', 'strum', 'blue', 'taps', 'songs', 'duet', 'solo', 'steaks', 'shells', 'brims', 'shots', 'tango', 'agave', 'prints', 'mix', 'velvet']),
  leaves: { eats: '#7a4a34', cellar: '#5c2a3a', guitars: '#4f382b', taps: '#3f4a3f', sweets: '#a8707f', flowers: '#4f7a4a', karaoke: '#3a3344', steak: '#4a2f26', tickets: '#39506b', hats: '#5b3a28', espresso: '#3b2a22', boats: '#3f5a66', divers: '#39506b', dance: '#5a2a2f', press: '#6a4030', mixers: '#2f3f35' },
  /** How far a piece's middle stands in front of its own origin. */
  shift: { 'fridge-v2': -0.2, 'bar-counter': 0.32, 'coat-rack': 0.26, 'speaker-stack': 0.18, 'plan-chest': 0.2, 'grandfather-clock': 0.07, 'inshore-boat': -0.32, 'dive-bottle-rack': -0.06 },
  ceilings: { blue: '#2f2733', wine: '#77695a', songs: '#2b2736', duet: '#2a323a', solo: '#382a35', mix: '#2a332d', velvet: '#33282c', curios: '#3a3f38', nightcrew: '#3a4043', tango: '#6a3f40' },
  shades: { dine: '#8a3b2c', taco: '#2f7f86', blue: '#7a3f8a', taps: '#2f4a3b', songs: '#c2389a', duet: '#2f7f86', solo: '#c2389a', steaks: '#6d2f22', shells: '#2f5c6b', tango: '#d8a23f', agave: '#3b8a5a', mix: '#b8953a', velvet: '#b8953a' },
};

/** Timber or stone beams under the ceiling, every `step` along x, clear of the walls. */
const beams = (color = '#4a3a2c', step = 2.4) => ({ r: [x0, z0, x1, z1], put }) => { const n = Math.floor((x1 - x0) / step); for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n; put(drawn(x - 0.11, z0 + 0.1, x + 0.11, z1 - 0.1, CEIL - 0.25, CEIL - 0.03, color)); } };
const all = (...fits) => (q) => fits.forEach((f) => f(q));
const poster = (side, at, art) => ({ hang }) => hang('wall-poster', side, at, 0, { art });
const painting = (side, at, frame, sky, sea, hill) => ({ hang }) => hang('framed-painting', side, at, 0.15, { frame, sky, sea, hill });
const rug = (color, d) => ({ rug: lay }) => lay(color, d);
const RIVER = ['#8f7440', '#a9b9b9', '#4f6b70', '#5a6a4a'], DUSK = ['#3a3430', '#c98a4f', '#6a3f4a', '#4f2f33'];
/** What is fixed in a room, by its key. */
const FIT = {
  dine: all(beams(), painting('n', 40.6, ...RIVER), painting('n', 51.4, ...DUSK)), taco: ({ hang }) => { hang('menu-board', 'n', 57.4, 2.35); hang('wall-poster', 'e', 266, 0, { art: '#c94f36' }); },
  wine: all(beams('#8a7d6c', 3), painting('w', 268.4, ...RIVER)), gifts: poster('e', 267.2, '#2f7f86'), curios: all(rug('#5a2f2a', 1.3), ({ hang }) => hang('portrait-gilt', 's', 91.2)),
  strum: all(rug('#6a3a2f', 1.9), poster('n', 110.9, '#b08d45')), luthier: ({ hang }) => hang('notice-board', 'n', 103.2),
  blue: all(beams('#3a2f2f', 3), poster('w', 295.2, '#b08d45')), taps: all(beams(), ({ hang }) => hang('dartboard', 's', 57)), casks: poster('w', 301.2, '#8a5f4a'),
  scoops: ({ hang }) => hang('menu-board', 's', 86.6, 2.1), candy: poster('s', 101, '#c94f6a'), boil: ({ hang }) => hang('notice-board', 'n', 89.8),
  bloom: poster('n', 13.4, '#4f7a4a'), stems: ({ hang }) => hang('notice-board', 'w', -17.6),
  songs: all(({ hang }) => hang('wall-screen', 's', 10), poster('w', 12.3, '#c2389a')), duet: ({ rug: lay }) => lay('#2b3a44', 0.9), solo: ({ rug: lay }) => lay('#4a2f42', 0.9),
  tapes: ({ hang }) => hang('cctv-wall', 's', 17.2, 0), dress: all(rug('#8a5a66', 1.5), poster('s', 21.6, '#b8953a')),
  steaks: all(beams('#2f211b'), painting('e', 13, ...DUSK)), quay: poster('n', 71.9, '#2f6f9a'), skippers: ({ hang }) => hang('notice-board', 'n', 72.4),
  shells: ({ hang }) => { hang('menu-board', 'n', 217.6, 2.1); hang('wall-poster', 'e', 242.6, 0, { art: '#2f5c6b' }); }, brims: rug('#6a4a34', 1.1), domes: ({ hang }) => hang('notice-board', 's', 230.6),
  shots: all(beams(), ({ hang }) => hang('menu-board', 'n', 258.6, 2.1), poster('w', 245.6, '#c98a3f')),
  // timber slips under the boat, and a rail for hauling it
  slip: ({ put, hang }) => { for (const x of [285.5, 286.8]) put(drawn(x, 241, x + 0.14, 248.2, F + 0.03, F + 0.06, '#5d666b')); hang('wall-poster', 'e', 244.6, 0, { art: '#e6c04a' }); },
  nightcrew: ({ hang }) => hang('notice-board', 'w', 246.4),
  fins: poster('w', 245.2, '#2f6f9a'), finds: ({ hang }) => hang('notice-board', 'w', 241.4),
  tango: all(({ put, r: [x0, z0, x1, z1] }) => { put(drawn(x0 + 1.9, z0 + 1.3, x1 - 3.3, z1 - 1.5, F + 0.03, F + 0.04, '#b5895a')); }, beams('#4a2a2c', 3), poster('w', 272.3, '#d8a23f')), tune: poster('e', 281, '#8a4a4f'),
  agave: all(beams(), poster('e', 275.6, '#3b8a5a'), painting('e', 277.4, ...DUSK)), prints: all(painting('s', 294, ...RIVER), ({ hang }) => hang('wall-art-triptych', 's', 303)), plates: ({ hang }) => hang('notice-board', 'e', 277.9),
  mix: all(beams('#2b211b', 3.2), painting('w', 276, ...DUSK)), velvet: all(rug('#4a2f38', 1.1), painting('s', 336, ...RIVER)),
};

/** All of them, each from its plan: solid over its ceiling up to the street's slab. */
export const riverRooms = () => group('Rooms along the riverwalk', RIVERROOMS.floors.map((f) => {
  const made = buildPlace(f, { wall: C.stone, parts: [{ h: -0.05 }] }, { ...KIT, fit: FIT }), r = reachOf(f.id);
  return r ? onReach(r, f.name, made.nodes) : made;
}));
