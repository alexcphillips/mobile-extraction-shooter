// Calder's hunting store re-planned inside its shell (docs/features/maps/calder.md → Hunting
// store), in the shop plans' shape and drawn by their sheet for the user's review before
// anything is rebuilt. The two-storey sales floor, its mezzanine, both stairs and all three
// ways in stay where scripts/calder-hunting.mjs built them. Map meters.
// - Ground: the returns room is cut to a service desk the side door comes in to; the rest of
//   it is closed off.
// - Upstairs: the back is a small gunsmith's workshop and an office that loop with the
//   mezzanine, and the back stair's landing, open to the workshop. The staff room, the
//   workshop's west half and the office's east end are closed off. The scopes move up to the
//   gunsmith, so the draw is up a stair.
//
//   node scripts/calder-hunting-plan.mjs [out.png]   (default node_modules/.cache/calder-hunting-plan.png)
import { resolve } from 'node:path';
import { D, P, placer, space, W } from './calder-office-plan.mjs';
import { sheet } from './calder-shop-plans.mjs';

export const FOOT = [23, 276, 48, 317];
/** The feature stair (foot at its east end) and the back stair (foot at its north end). */
export const FEATURE = [36, 295.8, 46, 297.9];
export const BACK = [33.8, 306, 35.9, 315]; // right up to the store's wall

const T = placer({
  'till-counter': [3.09, 0.85], 'canoe-rack': [4.82, 0.9], 'ridge-tent': [2.65, 3.42], 'pawn-case': [2.44, 0.64], 'outdoor-shelf-low': [3, 0.91], 'store-shelf': [3.03, 0.92, true],
  'camp-display': [2.4, 1.8], 'decoy-shelf': [1.5, 0.6], 'archery-target': [1.24, 0.67], 'bear-mount': [1.28, 1.04], 'round-rack': [1.25, 1.26], mannequin: [0.58, 0.4],
  'hunting-wall-shelf': [3, 0.5, true], 'carton-display': [1.2, 1.04], 'pallet-jack': [0.56, 1.63], 'bond-shelf': [3.02, 0.89, true], 'stock-crate': [1.2, 1], toilet: [0.44, 0.61],
  'restroom-basin': [1.35, 0.45], 'issue-counter': [3.06, 0.78], workbench: [2.44, 0.87, true], 'kayak-rack': [4.2, 0.76], 'fishing-rod-rack': [1.4, 0.44], 'boot-wall': [2.4, 0.39, true],
  'repair-bench': [2.3, 0.8, true], 'tool-chest': [0.8, 0.47], 'hardware-shelf': [2.44, 0.8, true], 'metal-desk': [1.5, 0.75], 'office-chair': [0.61, 0.65], 'filing-cabinet': [0.47, 0.64],
  'metal-cabinet': [1.32, 0.64], 'monitor-desk': [2.4, 0.8], 'water-cooler': [0.42, 0.41], lathe: [2.9, 0.86, true], 'wood-pallet-boxes': [1.21, 1.01],
});
/** Pieces hung on a wall, which the builder places by their backs. */
const onEast = (name, z, w) => P(name, 47.74, z - w / 2, 0.16, w);
const SOLID = { things: [] };

export const HUNTING = {
  name: 'Hunting store',
  foot: FOOT,
  was: 1667,
  scale: 20,
  floors: [
    {
      name: 'Ground',
      doors: [
        D(33, 276, 3, 'x', 'outside'), // the front, under the canopy
        D(23, 311, 3, 'z', 'outside'), // the stockroom's roller door
        D(48, 306.5, 1.2, 'z', 'outside'), // the side door
        D(27, 300, 2, 'x', 'open'), // sales floor to the staff hall
        D(45, 300, 1.2, 'x'),
        D(31, 304, 2.4, 'x', 'open'), // hall to the stockroom
        D(40.5, 304, 0.9, 'x'), // the restroom
        D(45.5, 304, 4.6, 'x', 'open'), // hall to the side entry
        D(46.6, 309, 1.8, 'x', 'open'), // side entry to the service desk, off the hall door's line
        D(38, 312.6, 1, 'z'), // service desk to the stockroom
      ],
      windows: [W(27.2, 276, 5.6, 'x'), W(41.3, 276, 8, 'x'), W(23, 280, 1.6, 'z'), W(23, 292, 1.6, 'z'), W(48, 282, 1.6, 'z'), W(48, 294, 1.6, 'z')],
      rooms: [
        space('Sales floor', 'room', [23, 276, 48, 300], {
          key: 'sales',
          why: 'two storeys and open: the till by the door, the gun counter down the east wall, camping in the middle, clothing west under the mezzanine',
          loot: 'the cases, the gun racks, the shelves',
          label: [35.5, 278.2],
          things: [
            P('stair up', FEATURE[0], FEATURE[1], FEATURE[2] - FEATURE[0], FEATURE[3] - FEATURE[1]),
            T('till-counter', 40.5, 279.5, 180, 'till'), T('canoe-rack', 41, 282.5), T('ridge-tent', 32.6, 283.6, 90, 'tent'),
            T('pawn-case', 39, 286.2), ...[284, 287, 291.6].map((z) => T('pawn-case', 44.6, z, -90, z === 287 ? 'gun counter' : '')),
            onEast('', 286.5, 2.44), onEast('', 290.6, 2.44), onEast('', 297.5, 2.4),
            T('outdoor-shelf-low', 32.2, 290.4), T('outdoor-shelf-low', 35.8, 292.4), T('outdoor-shelf-low', 39.4, 290.4),
            T('store-shelf', 33.2, 294.4), T('camp-display', 33, 287.6), T('decoy-shelf', 36, 279.6),
            T('archery-target', 32.5, 299.4, 180), T('bear-mount', 25.6, 297.3, 180, 'bear'),
            T('round-rack', 26.6, 280.6), T('round-rack', 26.6, 285.4), T('mannequin', 28.8, 278.2), T('mannequin', 28.6, 291.4, -90),
            T('hunting-wall-shelf', 23.35, 286, 90), T('hunting-wall-shelf', 23.35, 296.4, 90),
          ],
        }),
        space('Staff hall', 'hall', [23, 300, 48, 304], {
          key: 'hall',
          label: [36, 302],
          things: [T('carton-display', 29.2, 303.3), T('pallet-jack', 38, 300.9, 90)],
        }),
        space('Side entry', 'hall', [43, 304, 48, 309], { key: 'entry', things: [] }),
        space('Restroom', 'restroom', [38, 304, 43, 309], { key: 'wc', things: [T('toilet', 42.4, 306.5, -90), T('restroom-basin', 38.33, 306.5, 90)] }),
        space('Stockroom', 'room', [23, 304, 38, 317], {
          key: 'stock',
          why: 'the roller door, bonded shelving, and the back stair up to the gunsmith',
          loot: 'bonded shelves, a cabinet, a crate',
          label: [28.5, 312.4],
          things: [
            P('back stair up', BACK[0], BACK[1], BACK[2] - BACK[0], BACK[3] - BACK[1], true),
            T('bond-shelf', 27, 316.4, 180), T('bond-shelf', 30.4, 316.4, 180), T('bond-shelf', 25.9, 307, 90), T('bond-shelf', 37.45, 310, -90),
            T('stock-crate', 30.8, 309.6), T('metal-cabinet', 23.45, 305, 90, 'cabinet'),
            T('wood-pallet-boxes', 24.4, 314.9), T('wood-pallet-boxes', 25.9, 314.9),
          ],
        }),
        space('Service desk', 'room', [38, 309, 48, 313.5], {
          key: 'service',
          why: 'returns and repairs handed in at the side door; staff go on through to the stockroom',
          loot: 'counter, shelf, bench',
          label: [44.6, 312.6],
          things: [T('issue-counter', 45.5, 311, 0, 'returns'), T('workbench', 40.2, 309.6, 0, 'bench'), T('store-shelf', 41.6, 312.9, 180)],
        }),
        space('Closed off', 'sealed', [38, 313.5, 48, 317], SOLID),
      ],
    },
    {
      name: 'Upstairs',
      doors: [
        D(30.7, 300, 1.2, 'x'), // landing to the gunsmith; with the way below, no spot sees both stair heads
        D(40.5, 300, 1.2, 'x'), // walk to the office
        D(36, 301.6, 1.2, 'z'), // gunsmith to the office
        D(33.1, 306, 1.2, 'x', 'open'), // gunsmith to the back stair's landing
      ],
      windows: [],
      rooms: [
        space('Mezzanine', 'hall', [23, 276, 30, 300], {
          key: 'mezzanine',
          label: [26.5, 298.4],
          things: [
            T('round-rack', 26.2, 284.5), T('round-rack', 26.2, 289), T('kayak-rack', 27.5, 280.5, 90, 'kayaks'), T('fishing-rod-rack', 23.35, 279.2, 90),
            T('boot-wall', 23.3, 292, 90, 'boots'), T('hunting-wall-shelf', 23.35, 285.6, 90), T('mannequin', 28.4, 294.2, -90),
          ],
        }),
        space('Landing', 'hall', [30, 295.8, 36, 300], { key: 'landing', things: [] }),
        space('Walk', 'hall', [36, 298, 48, 300], { key: 'walk', things: [] }),
        space('', 'stairwell', [36, 295.8, 48, 298], { key: 'feature', things: [P('stair down', FEATURE[0], FEATURE[1], FEATURE[2] - FEATURE[0], FEATURE[3] - FEATURE[1])] }),
        space('Gunsmith', 'room', [29, 300, 36, 306], {
          key: 'gunsmith',
          hot: true,
          why: 'the workshop: benches, the lathe, and the scopes kept where they are fitted',
          loot: 'the draw: scopes, benches, parts',
          label: [32.6, 303],
          things: [
            T('hardware-shelf', 32.75, 300.55, 0, 'parts'), T('repair-bench', 35.45, 304.3, -90), T('metal-cabinet', 34.75, 300.47, 0, 'scopes'),
            T('workbench', 30.9, 305.42, 180), T('lathe', 29.6, 303.2, 90, 'lathe'), T('tool-chest', 29.4, 305.3, 90),
          ],
        }),
        space('Back landing', 'hall', [29, 306, 36, 317], {
          key: 'back',
          label: [31.4, 311],
          things: [P('back stair down', BACK[0], BACK[1], BACK[2] - BACK[0], BACK[3] - BACK[1]), T('wood-pallet-boxes', 29.75, 316.3), T('wood-pallet-boxes', 29.75, 315.1)],
        }),
        space('Office', 'room', [36, 300, 44, 306], {
          key: 'office',
          why: 'the owner\'s desk and the store\'s records',
          loot: 'records, the computer',
          label: [40, 302.4],
          things: [
            T('metal-desk', 40, 305.4, 180, 'desk'), T('office-chair', 40, 304.5), T('monitor-desk', 43.5, 302.5, -90), T('office-chair', 42.7, 302.5, 90),
            T('filing-cabinet', 36.45, 305.3, 90), T('water-cooler', 36.4, 300.5), P('', 41.6, 305.84, 1.5, 0.06),
          ],
        }),
        space('Closed off', 'sealed', [23, 300, 29, 317], SOLID),
        space('Closed off', 'sealed', [36, 306, 48, 317], SOLID),
        space('Closed off', 'sealed', [44, 300, 48, 306], SOLID),
        // the sales floor's upper half
        space('', 'sealed', [30, 276, 48, 295.8], SOLID),
      ],
    },
  ],
};

if (import.meta.filename === process.argv[1])
  await sheet(HUNTING, resolve(process.argv[2] ?? 'node_modules/.cache/calder-hunting-plan.png'));
