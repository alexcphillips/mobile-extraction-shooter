// The Dockers' Club (the user's call, 2026-12-06: the shed west of the Main Warehouse was a
// fourth rack store), used by gen-port.mjs. The workers' social club beside the Dorms, in its
// own frame: x along its length (north to south on the map), z across it (east to west), the
// front on +z facing the Dorms over the center road; origin at the old shed's middle.
//
// - The main block, two storeys. Downstairs, round who uses it: members come in at the front
//   to the lobby (the stair hall: the members' pigeonholes, the coat pegs, the stair up), then
//   the bar room (two counters with the servery behind, booths along the front windows) and
//   the lounge beside it. Behind the bar, the back of house: two single all-gender restrooms off the lobby, the
//   steward's office, a back corridor to the rear door, the kitchen and the cellar. The
//   servery joins them all, and the cellar has its own drop door and a door into the games
//   room, so it's a way round behind the bar.
// - The games wing to the south, one storey: pool, darts, cards and arcade machines, its own
//   door to the beer garden.
// - Upstairs, the function hall over the whole block (the stage, the DJ booth, the dance
//   floor, the function bar) and the landing at the stair. Its doors open onto the terrace on
//   the games wing's roof, railed, over the beer garden and the Dorms: an exposed perch. A
//   fire escape runs down from the terrace into the garden, so upstairs has two ways down.
//
// Floors are 3.2 m apart (a drop off the terrace stays within the limit). Loot (the steward's
// safe, the cellar, the bars): scripts/port-loot.mjs.
import { along, box, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { CLUB_LOOK } from './port-club-exterior.mjs';

const ided = (id, node) => ({ id, ...node });
const G = 3.2; // the upper floor
const U = 6.4; // the main block's roof
const RAIL = '#2f3337';
const WOOD = '#6b4a34';

/** The club's rooms (the outside's dressing reads them to find each wall's outside). */
export const ROOMS = [
  // downstairs: back of house along the east side, the front rooms, the games wing
  { r: [-14, -6.5, -12, -2.5], yb: 0, yt: G }, // restroom 1 (all-gender, one at a time)
  { r: [-12, -6.5, -10, -2.5], yb: 0, yt: G }, // restroom 2
  { r: [-10, -6.5, -7, -2.5], yb: 0, yt: G }, // office
  { r: [-7, -6.5, -5, -2.5], yb: 0, yt: G }, // back corridor
  { r: [-5, -6.5, 1, -2.5], yb: 0, yt: G }, // kitchen
  { r: [1, -6.5, 10, -2.5], yb: 0, yt: G }, // cellar
  { r: [-14, -2.5, -8, 5.5], yb: 0, yt: G }, // lobby
  { r: [-8, -2.5, 4, 5.5], yb: 0, yt: G }, // bar room
  { r: [4, -2.5, 10, 5.5], yb: 0, yt: G }, // lounge
  { r: [10, -6.5, 20, 1.5], yb: 0, yt: G }, // games wing
  // upstairs
  { r: [-14, -6.5, -10, 5.5], yb: G, yt: U }, // landing
  { r: [-10, -6.5, 10, 5.5], yb: G, yt: U }, // function hall
];
/** The main block [x0, z0, x1, z1], the upper floor and the block's roof slab's bottom. */
export const CLUB_FRAME = { block: [-14, -6.5, 10, 5.5], G, U };

export function dockersClub({ C }) {
  const n = [];
  const glass = C['ship-glass'];
  const door = (name) => ({ color: C.fence, name });
  const win = (axis, c, at, w, y = 1, h = 1.2) => ({ axis, c, at, w, y, h, glass });
  const put = (name, x, z, id, yaw = 0, y = 0, extra = {}) =>
    n.push(prefab(name, x, z, { id: `club-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y));

  n.push(
    ...roomWalls({
      floor: '#8f8a80',
      rooms: ROOMS,
      openings: [
        // the front (z 5.5): the members' door, the bar's and lounge's windows; upstairs the
        // hall's windows (staggered against the ground floor's)
        { axis: 'x', c: 5.5, at: -11, w: 1.6, y: 0, h: 2.2, door: door('Club front') },
        win('x', 5.5, -5, 2.4),
        win('x', 5.5, -1, 2.4),
        win('x', 5.5, 3, 2.4),
        win('x', 5.5, 7, 2.4),
        win('x', 5.5, -9, 1.2, G + 1, 1.3),
        win('x', 5.5, -3, 1.4, G + 1, 1.3),
        win('x', 5.5, 1, 1.4, G + 1, 1.3),
        win('x', 5.5, 5, 1.4, G + 1, 1.3),
        win('x', 5.5, 9.1, 1.0, G + 1, 1.3),
        // the back (z -6.5): the rear door, the cellar's drop door, the kitchen's and
        // toilets' windows, the games room's; upstairs the hall's
        { axis: 'x', c: -6.5, at: -6, w: 1.2, y: 0, h: 2.2, door: door('Club back') },
        { axis: 'x', c: -6.5, at: 5, w: 1.6, y: 0, h: 2.2, door: door('Cellar drop') },
        win('x', -6.5, -2, 1.2, 1.2, 0.8),
        win('x', -6.5, -13, 0.6, 1.8, 0.5),
        win('x', -6.5, -11, 0.6, 1.8, 0.5),
        win('x', -6.5, 15, 2.0),
        win('x', -6.5, -8, 1.2, G + 1, 1.3),
        win('x', -6.5, 0, 1.4, G + 1, 1.3),
        win('x', -6.5, 8, 1.2, G + 1, 1.3),
        // the north end: the landing's window
        win('z', -14, -3.5, 1.2, G + 1, 1.3),
        // the games wing: its south window, its door and window onto the garden
        win('z', 20, -2.5, 2.0),
        { axis: 'x', c: 1.5, at: 13, w: 1.2, y: 0, h: 2.2, door: door('Games room garden') },
        win('x', 1.5, 17, 2.0),
        // x 10: the lounge's garden door and its way into the games room, the cellar's door
        // into it; upstairs the hall's door onto the terrace and a window over it
        { axis: 'z', c: 10, at: 3.5, w: 1.2, y: 0, h: 2.2, door: door('Lounge garden') },
        { axis: 'z', c: 10, at: -1, w: 2, y: 0, h: 2.4 },
        { axis: 'z', c: 10, at: -3.4, w: 1, y: 0, h: 2.1, door: door('Cellar games') },
        { axis: 'z', c: 10, at: -5.2, w: 1.6, y: G, h: 2.2, door: door('Terrace') },
        win('z', 10, 0.8, 1.2, G + 1, 1.3),
        // z -2.5: the two restrooms off the lobby; the corridor, kitchen and cellar into the
        // servery
        { axis: 'x', c: -2.5, at: -13, w: 0.9, y: 0, h: 2.1, door: door('Restroom') },
        { axis: 'x', c: -2.5, at: -11, w: 0.9, y: 0, h: 2.1, door: door('Restroom') },
        { axis: 'x', c: -2.5, at: -6, w: 1, y: 0, h: 2.1 },
        { axis: 'x', c: -2.5, at: 0, w: 1, y: 0, h: 2.1, door: door('Kitchen') },
        { axis: 'x', c: -2.5, at: 2.5, w: 1, y: 0, h: 2.1, door: door('Cellar') },
        // the office and kitchen off the back corridor
        { axis: 'z', c: -7, at: -4.5, w: 0.9, y: 0, h: 2.1, door: door('Steward') },
        { axis: 'z', c: -5, at: -4.5, w: 0.9, y: 0, h: 2.1 },
        // the lobby into the bar, the bar into the lounge (by the windows, not in line with the
        // lobby's, so no line runs the length of the floor)
        { axis: 'z', c: -8, at: 2, w: 2.4, y: 0, h: 2.4 },
        { axis: 'z', c: 4, at: 4.0, w: 2.4, y: 0, h: 2.4 },
        // upstairs: the landing into the hall, twice
        { axis: 'z', c: -10, at: -3, w: 1.4, y: G, h: 2.2, door: door('Function hall') },
        { axis: 'z', c: -10, at: 2.5, w: 2, y: G, h: 2.4 },
      ],
      inside: '#c9bfae',
      outside: CLUB_LOOK.brick,
    }),
  );
  // The upper floor (the stair's hole cut from it), the roofs: the main block's (the
  // exterior's pitched roof stands on it) and the games wing's, which is the terrace's floor.
  const hole = [-14, -0.2, -12.4, 5.5];
  n.push(
    ...union([[-14, -6.5, 10, 5.5]], [hole], G - 0.2, G, '#7a6a58').map((b, k) =>
      ided(`club-floor-${k + 1}`, b),
    ),
  );
  n.push(ided('club-roof', box(-14.1, -6.6, 10.1, 5.6, U, U + 0.3, CLUB_LOOK.roof)));
  n.push(ided('club-terrace-deck', box(10.1, -6.6, 20.1, 1.6, G - 0.2, G, '#8c8a84')));

  // The stair up the lobby's north wall, climbing toward the back: a solid rail on its open
  // side, a half wall round its hole upstairs.
  n.push({
    type: 'stairs',
    id: 'club-stairs',
    color: WOOD,
    pos: [-13.15, 0, 2.4],
    yaw: 180,
    size: [1.3, G, 5.2],
  });
  const a = Math.atan2(G, 5.2);
  n.push(
    ided(
      'club-stairs-rail',
      along(
        [-12.44, 1, 5.0],
        [-12.44, G + 1, -0.2],
        0.1,
        Math.round(Math.cos(a) * 100) / 100,
        WOOD,
        { collide: true },
      ),
    ),
  );
  n.push(ided('club-hole-wall', box(-12.4, -0.2, -12.25, 5.4, G, G + 1.05, '#c9bfae')));

  // The terrace: railed round, but where the fire escape's landing meets it.
  const ty = G;
  n.push(...railing('club-terrace-rail-w', [10.2, 1.55], [19.95, 1.55], ty, RAIL));
  n.push(...railing('club-terrace-rail-e', [10.2, -6.55], [19.95, -6.55], ty, RAIL));
  n.push(...railing('club-terrace-rail-s1', [20.05, -6.45], [20.05, -2.65], ty, RAIL));
  n.push(...railing('club-terrace-rail-s2', [20.05, -0.55], [20.05, 1.45], ty, RAIL));
  // the fire escape: a landing off the terrace's south end and a stair down into the garden
  n.push(ided('club-escape-landing', box(20.15, -2.6, 21.6, -0.6, G - 0.2, G, RAIL)));
  for (const [k, [x, z]] of [
    [21.5, -2.5],
    [21.5, -0.7],
  ].entries())
    n.push(
      ided(
        `club-escape-post-${k + 1}`,
        box(x - 0.05, z - 0.05, x + 0.05, z + 0.05, 0, G - 0.2, RAIL),
      ),
    );
  n.push({
    type: 'stairs',
    id: 'club-escape-stairs',
    color: RAIL,
    pos: [20.9, 0, 2.0],
    yaw: 180,
    size: [1.2, G, 5.2],
    thickness: 0.25,
  });
  n.push(...railing('club-escape-rail', [21.55, 4.55], [21.55, -0.6], 0, RAIL, G));
  n.push(...railing('club-escape-landing-rail-s', [21.6, -0.65], [21.6, -2.55], ty, RAIL));
  n.push(...railing('club-escape-landing-rail-e', [21.55, -2.55], [20.2, -2.55], ty, RAIL));

  // ---------------------------------------------------------------- downstairs
  // The lobby: the members' pigeonholes, the coat pegs, the notice board by the door.
  put('mail-pigeonholes', -9.3, -2.15, 'pigeonholes');
  put('coat-rack', -8.35, 4.6, 'coats', -90);
  put('notice-board', -9.2, 5.35, 'notices', 180, 1.2);
  put('display-case', -9.0, 4.85, 'trophies', 180);
  // The bar room: the back bar and two counters (their stools on the customers' side), the
  // servery between; booths along the front windows, tables between.
  put('back-bar', -2.6, -2.15, 'back-bar');
  put('bar-counter', -4.0, -0.3, 'counter-1');
  put('bar-counter', 0.1, -0.3, 'counter-2');
  put('booth-seat', -5.6, 4.3, 'booth-1', 90);
  put('booth-seat', -1.8, 4.3, 'booth-2', 90);
  put('booth-seat', 2.0, 4.3, 'booth-3', 90);
  put('table-and-chairs', -5.4, 2.3, 'table-1', 90);
  put('table-and-chairs', 0.4, 2.3, 'table-2', 90);
  // The lounge: couches round the television, a table by the window.
  put('tv-unit', 9.65, 1.0, 'tv', -90);
  put('couch', 7.0, 1.0, 'couch-1', 90);
  put('coffee-table', 8.2, 1.0, 'coffee', 90);
  put('couch', 6.5, -1.9, 'couch-2');
  put('table-and-chairs', 6.6, 4.2, 'lounge-table', 90);
  // The games room: two pool tables, the card table, table football, arcade machines, darts.
  put('pool-table', 13.5, -4.0, 'pool-1');
  put('pool-table', 17.5, -4.0, 'pool-2');
  put('poker-table', 16.2, -0.2, 'cards');
  put('foosball-table', 12.6, -0.6, 'foosball');
  put('arcade-cabinet', 19.45, 0.6, 'arcade-1', -90);
  put('arcade-cabinet', 19.45, -0.4, 'arcade-2', -90);
  put('dartboard', 11.3, -6.37, 'darts-1', 0, 1.3);
  put('dartboard', 19.0, -6.37, 'darts-2', 0, 1.3);
  // The kitchen.
  put('kitchen-run', -2.0, -6.0, 'kitchen-run');
  put('sink-counter', 0.65, -4.5, 'kitchen-sink', -90);
  put('fridge-v2', -4.4, -5.6, 'kitchen-fridge');
  // The cellar: kegs, bottle crates, the CO2 cage, its cooler on the wall.
  put('keg-stack', 2.0, -5.7, 'kegs-1');
  put('keg-stack', 7.0, -5.7, 'kegs-2');
  put('keg-stack', 8.4, -5.7, 'kegs-3');
  const BOTTLES = { crate: '#7a3b2e', rim: '#5e2d23', produce: '#3d5a3a', 'produce-2': '#c9a227' };
  put('crate-pallet', 6.0, -3.4, 'bottles-1', 0, 0, { colors: BOTTLES });
  put('crate-pallet', 7.3, -3.4, 'bottles-2', 0, 0, { colors: BOTTLES });
  put('gas-cylinder-cage', 1.55, -4.0, 'co2', 90);
  put('evaporator-unit', 9.88, -5.3, 'cellar-cooler', -90, 2.1);
  // The steward's office: the desk, the safe, the files.
  put('desk-with-lamp', -8.5, -5.9, 'office-desk');
  put('office-safe', -9.5, -3.1, 'office-safe', 90);
  put('filing-cabinet', -7.4, -3.0, 'office-files', 180);
  // The restrooms: two single rooms, all-gender, one at a time, each its own door off the
  // lobby, the toilet at the back, the basin by the door.
  for (const [k, x] of [-13, -11].entries()) {
    put('toilet', x, -5.95, `restroom-${k + 1}-toilet`);
    put('wash-basin', k ? -10.12 : -13.88, -3.7, `restroom-${k + 1}-basin`, k ? -90 : 90); // on the side wall
  }

  // ---------------------------------------------------------------- upstairs
  // The function hall: the stage at the south end with its steps, the DJ booth on it,
  // speakers either side, the dance floor clear in front, tables round the edges, the
  // function bar on the back wall.
  n.push(ided('club-stage', box(6.8, -4.0, 9.9, 3.4, G, G + 0.6, WOOD)));
  n.push({
    type: 'stairs',
    id: 'club-stage-steps',
    color: WOOD,
    pos: [6.4, G, -0.3],
    yaw: 90,
    size: [1.6, 0.6, 0.8],
  });
  put('dj-booth', 8.6, -0.3, 'dj', -90, G + 0.6);
  put('speaker-stack', 6.2, -3.2, 'speaker-1', -90, G);
  put('speaker-stack', 6.2, 2.8, 'speaker-2', -90, G);
  put('disco-ball', 2.5, -0.5, 'disco', 0, U - 0.02); // hung from the ceiling
  put('bar-counter', -4.0, -5.0, 'function-bar', 0, G);
  put('back-bar', -4.0, -6.15, 'function-back-bar', 0, G);
  put('table-and-chairs', -6.5, 3.4, 'hall-table-1', 90, G);
  put('table-and-chairs', -2.5, 3.6, 'hall-table-2', 90, G);
  put('table-and-chairs', 2.0, 3.6, 'hall-table-3', 90, G);
  put('table-and-chairs', -7.0, -1.2, 'hall-table-4', 0, G);
  // The landing: the honours board, the trophies, folding tables stacked for functions.
  put('display-case', -13.5, -4.5, 'landing-trophies', 90, G);
  put('folding-table', -11.2, -6.0, 'landing-tables', 0, G);
  put('notice-board', -13.85, -1.5, 'honours', 90, G + 1.2);
  return n;
}
