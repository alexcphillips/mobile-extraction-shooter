// Downtown's small places round the plaza, built for scripts/gen-downtown.mjs from the plan the user
// approved (scripts/downtown-places-plan.mjs: rooms, ways through and every piece are read from there, so
// change the plan, not this builder). Each building is one open ground floor, solid above its ceiling; the
// facade's trims, upstairs and roof are the generator's. LOOK gives each room its own paint, dado and floor,
// and `fit` what is fixed in it. Lockable things hold loot as they do on every map; the loot pass and the
// lighting come later. Map meters.
import { PLACES } from './downtown-places-plan.mjs';
import { STREET as F } from './downtown-river-plan.mjs';
import { along, drawn, group } from './mapkit/nodes.mjs';
import { buildPlace, facesOf, PLACE_CEILING } from './mapkit/place-build.mjs';

const CEIL = F + PLACE_CEILING;
const C = { ceiling: '#c9c6bd', steel: '#6a7177', iron: '#2f3438', glass: '#a8c8d8', lamp: '#f3ecd6', wood: '#6b4c38', oak: '#8a6a4c', walnut: '#4f382b', brass: '#b08d45', concrete: '#8b8c88', hazard: '#c9a53a' };
/** A room's walls, the band low on them, its floor, and a second color where the floor is laid in a pattern. */
const LOOK = {
  dining: ['#d9c9a8', '#6d2f22', '#7a573c'], private: ['#8c4a3c', C.walnut, '#6b4a34'], bar: ['#5f4a3c', C.walnut, '#6b4a34'], kitchen: ['#dcdedb', '#a9b3b2', '#9a5b45', '#8d523e'], pantry: ['#cfcabb', '#8f9087', '#8f8a7d'], office: ['#b9b49a', C.wood, '#5d5a4a'],
  wash: ['#d3dedd', '#4f8791', '#d5d6cf', '#8fa9ad'], press: ['#cdd3cf', '#7d8f8c', '#9a9c95'],
  shop: ['#d6d2c4', '#b3672f', '#a19d92'], timber: ['#bfbaab', '#77736a', C.concrete], hstock: ['#c4c0b3', '#77736a', C.concrete], hire: ['#c9b48a', '#77736a', C.concrete], lock: ['#c2cbb9', '#4f6b5a', '#7a5f46'], lockwork: ['#b3b8ac', '#5f6b62', C.concrete],
  news: ['#dcd2bd', '#8f3a30', '#c4baa6', '#a1907c'], nstock: ['#c4c0b3', '#8b8578', C.concrete], exchange: ['#d8cfb4', '#5a4a2a', '#8f8466'], cashier: ['#b9b396', '#5a4a2a', '#6f6a55'],
  books: ['#d4c7a8', '#2f5443', '#7d5f45'], rare: ['#4b5f52', C.walnut, '#5f432f'], receive: ['#c4c0b3', '#7b7466', C.concrete], post: ['#d3d6d3', '#39506b', '#b8b3a4', '#98948a'], sort: ['#c9ccc8', '#5f6f80', '#8f9087'],
  tap: ['#b89a72', C.walnut, '#75563d'], brew: ['#d2d3cc', '#8a5240', '#8f8b82'], cold: ['#cfd8da', '#8fa0a4', '#8c9394'], grain: ['#c9bda2', '#857a66', C.concrete],
  vinyl: ['#c9b79a', '#a8583a', '#6f5540'], listen: ['#4d5a66', C.walnut, '#5f4836'], rstock: ['#b7b3a6', '#7b7466', '#7f7a6e'],
  games: ['#2f3650', '#3fb6c9', '#2b2d40', '#3a3658'], pool: ['#3f4a44', C.walnut, '#4a3d52'], coins: ['#b5b8b6', '#6b7480', '#7f8284'],
};
/** Rooms lit by hanging lamps rather than tubes. */
const PENDANT = new Set(['dining', 'private', 'bar', 'tap', 'listen', 'pool', 'rare']);
const DOORS = { restaurant: C.wood, hardware: '#5f6660', kiosk: '#6a4038', bookstore: '#3f5a4a', brewery: C.oak, records: '#4a4f54', arcade: '#3a4466' };
/** Hung on the wall from their own back, not stood on the floor by their middle. */
const MOUNTED = new Set(['lock-key-board', 'coin-changer']);

/** The sides with a shopfront, as downtown-plan.mjs gives them (`front`). */
const FRONT = { restaurant: 'e', hardware: 'e', kiosk: 'e', bookstore: 'ws', brewery: 's', records: 'n', arcade: '' };
const KIT = { prefix: 'pl', looks: LOOK, pendant: PENDANT, leaves: DOORS, front: FRONT, mounted: MOUNTED, ceilings: { games: '#23263a' }, shades: { pool: '#2f6b4a' }, unlit: (key, x, z) => key === 'brew' && Math.hypot(x - 32, z - 249.9) < 1.6 };
export const placeFaces = facesOf(PLACES, FRONT);

/** What is fixed in a room, by its key: `put` takes nodes, `hang` a wall piece at [side, along it, up]. */
const FIT = {
  dining: ({ r: [x0, , x1], put, hang }) => {
    put(drawn(x0 + 0.4, 123.2, x1 - 0.5, 124.9, F + 0.03, F + 0.045, '#7a2f2a'));
    hang('framed-painting', 'n', 79.4); hang('framed-painting', 'n', 85.8);
    put(drawn(73.84, 119.8, 74.16, 123, F + 1.05, F + 1.09, '#a9b0b2'));
  },
  private: ({ hang, rug }) => { rug('#4d3a3a', 1); hang('framed-painting', 'w', 128.2); hang('tapestry', 's', 79.6); },
  bar: ({ hang }) => hang('wall-art-triptych', 'w', 133.2),
  office: ({ hang, rug }) => { rug('#6a4f43', 1.3); hang('framed-painting', 'e', 132.6); },
  wash: ({ hang }) => hang('notice-board', 's', 53.6),
  shop: ({ put }) => [[71.6, '#b3672f'], [75.6, '#4f6f86'], [79.6, '#b0913f'], [83.6, '#5f7d5a']].forEach(([x, color]) => {
    for (const z of [149.3, 150.9]) put(drawn(x - 0.015, z - 0.015, x + 0.015, z + 0.015, F + 3, CEIL - 0.03, C.iron));
    put(drawn(x - 0.04, 149, x + 0.04, 151.2, F + 2.55, F + 3, color), drawn(x - 0.05, 149, x + 0.05, 151.2, F + 2.5, F + 2.55, C.iron));
  }),
  hire: ({ hang }) => hang('notice-board', 'n', 61),
  timber: ({ put }) => { for (const x of [82.2, 85.7]) put(drawn(x, 160.4, x + 0.1, 164.6, F + 0.03, F + 0.045, C.hazard)); },
  exchange: ({ hang }) => hang('wall-screen', 's', 97.6),
  books: ({ put }) => put(drawn(193.2, 178.8, 196, 183.8, F + 0.03, F + 0.045, '#6a3f38')),
  rare: ({ rug, hang }) => { rug('#6b3a34', 2); hang('portrait-gilt', 's', 211.8); },
  post: ({ put, hang }) => { put(drawn(203.2, 197.2, 203.3, 206.4, F + 0.03, F + 0.045, '#39506b')); hang('notice-board', 'n', 202.8); },
  tap: ({ hang }) => { hang('dartboard', 'e', 260.2); hang('wall-art-triptych', 'w', 263.6); },
  // pipes from the coppers over to the tanks, and a drain down the floor between
  brew: ({ put }) => {
    const p = (a, b, w, color) => put(along(a, b, w, w, color, { collide: false }));
    for (const x of [32.1, 35.7]) p([x + 0.9, CEIL - 0.5, 249.9], [x + 0.9, CEIL - 0.5, 262], 0.12, x < 34 ? '#b06a3f' : '#9aa1a4');
    for (const z of [259.2, 261.8]) for (const x of [32.2, 35.6]) p([x, CEIL - 0.5, z], [x + 0.9, CEIL - 0.5, z], 0.1, '#9aa1a4'), put(drawn(x - 0.05, z - 0.05, x + 0.05, z + 0.05, F + 3.1, CEIL - 0.45, '#9aa1a4'));
    put(drawn(33.75, 248.6, 34.05, 264.6, F + 0.03, F + 0.045, C.iron));
  },
  vinyl: ({ hang }) => { hang('wall-poster', 'w', 255.6); hang('wall-poster', 'e', 255.6, 0, { art: '#54697a' }); },
  listen: ({ rug, hang }) => { rug('#7a4a3a', 1.5); hang('wall-poster', 'n', 66.6, 0, { art: '#8a5a3a' }); },
  games: ({ r: [x0, z0, x1, z1], put }) => {
    // light run round the top of the walls, and an arrow of it over the prizes
    for (const [a, b, c, d] of [[x0 + 0.12, z0 + 0.12, x1 - 0.12, z0 + 0.18], [x0 + 0.12, z1 - 0.18, x1 - 0.12, z1 - 0.12]]) put(drawn(a, b, c, d, F + 3.15, F + 3.22, '#3fb6c9'), drawn(a, b, c, d, F + 3.32, F + 3.37, '#c23adf'));
  },
  pool: ({ hang }) => hang('dartboard', 'w', 263),
  coins: ({ hang }) => hang('notice-board', 'n', 90.6),
};

/** All of them, each from its plan and its building in downtown-plan.mjs. */
export const places = (buildings) => group('Small places inside', PLACES.floors.map((f) => buildPlace(f, buildings.find((b) => b.id === f.id), { ...KIT, fit: FIT })));
