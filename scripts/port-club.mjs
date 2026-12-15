// The Dockers' Club (the user's call, 2026-12-06: the shed west of the Main Warehouse was a
// fourth rack store), used by gen-port.mjs. The workers' social club beside the Dorms, in its
// own frame: x along its length (north to south on the map), z across it (east to west), the
// front on +z facing the Dorms over the center road; origin at the old shed's middle.
//
// - The main block, two storeys. Downstairs, round who uses it: members come in at the front
//   to the lobby (the stair hall: the members' pigeonholes, the coat pegs, the stair up with
//   its foot clear of the front door), then the bar room, the rest of the front: one long bar
//   with the servery behind, booths under the front windows, a snug by the garden door
//   (port-club-bar.mjs). Behind the bar, the back of house: two single all-gender restrooms
//   off a passage, the steward's office, a back corridor to the rear door, the kitchen and
//   the cellar. The servery joins the last two, and the cellar has its own drop door and a
//   door into the games room, so it's a way round behind the bar.
// - The games wing to the south, one storey: pool, darts, cards and arcade machines, its own
//   door to the beer garden.
// - Upstairs, the function hall over the whole block (the stage, the DJ booth, the dance
//   floor, the function bar), open to the stair. Its doors open onto the terrace on
//   the games wing's roof, railed, over the beer garden and the Dorms: an exposed perch. A
//   fire escape runs down from the terrace into the garden, so upstairs has two ways down.
//
// Floors are 3.2 m apart (a drop off the terrace stays within the limit). Loot (the cellar,
// the bars, the restrooms): scripts/port-loot.mjs.
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';
import { clubBar, clubSnug } from './port-club-bar.mjs';
import { CLUB_LOOK } from './port-club-exterior.mjs';

const ided = (id, node) => ({ id, ...node });
const G = 3.2; // the upper floor
const U = 6.4; // the main block's roof
const RAIL = '#2f3337';
const WOOD = '#6b4a34';

/** The club's rooms (the outside's dressing reads them to find each wall's outside). */
export const ROOMS = [
  // downstairs: back of house along the east side, the front rooms, the games wing
  { r: [-14, -6.5, -11.7, -4.5], yb: 0, yt: G }, // restroom 1 (all-gender, one at a time)
  { r: [-14, -4.5, -11.7, -2.5], yb: 0, yt: G }, // restroom 2
  { r: [-11.7, -6.5, -10.3, -2.5], yb: 0, yt: G }, // their passage
  { r: [-10.3, -6.5, -7, -2.5], yb: 0, yt: G }, // office
  { r: [-7, -6.5, -5, -2.5], yb: 0, yt: G }, // back corridor
  { r: [-5, -6.5, 2, -2.5], yb: 0, yt: G }, // kitchen
  { r: [2, -6.5, 10, -2.5], yb: 0, yt: G }, // cellar
  { r: [-14, -2.5, -8, 5.5], yb: 0, yt: G }, // lobby
  { r: [-8, -2.5, 10, 5.5], yb: 0, yt: G }, // bar room
  { r: [10, -6.5, 20, 1.5], yb: 0, yt: G }, // games wing
  // upstairs
  { r: [-14, -6.5, 10, 5.5], yb: G, yt: U }, // function hall, the stair coming up into it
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
        // the front (z 5.5): the members' door, the bar room's windows; upstairs the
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
        // the games wing: its south window (clear of the garden wall's end), its door and window onto the garden
        win('z', 20, -4.8, 2.0),
        { axis: 'x', c: 1.5, at: 13, w: 1.2, y: 0, h: 2.2, door: door('Games room garden') },
        win('x', 1.5, 17, 2.0),
        // x 10: the bar room's garden door and its way into the games room, the cellar's door
        // into it; upstairs the hall's door onto the terrace and a window over it
        { axis: 'z', c: 10, at: 3.5, w: 1.2, y: 0, h: 2.2, door: door('Club garden') },
        { axis: 'z', c: 10, at: -1, w: 2, y: 0, h: 2.4 },
        { axis: 'z', c: 10, at: -3.4, w: 1.2, y: 0, h: 2.1, door: door('Cellar games') },
        { axis: 'z', c: 10, at: -5.2, w: 1.6, y: G, h: 2.2, door: door('Terrace') },
        win('z', 10, 0.8, 1.2, G + 1, 1.3),
        // z -2.5: the restrooms' passage off the lobby; the back corridor onto the bar's floor;
        // the kitchen and cellar into the servery
        { axis: 'x', c: -2.5, at: -11, w: 1.2, y: 0, h: 2.2 },
        { axis: 'x', c: -2.5, at: -6, w: 1.4, y: 0, h: 2.2 },
        { axis: 'x', c: -2.5, at: -2, w: 1.2, y: 0, h: 2.2, door: door('Kitchen') },
        { axis: 'x', c: -2.5, at: 4, w: 1.2, y: 0, h: 2.2, door: door('Cellar') },
        // the restrooms off their passage; the office and kitchen off the back corridor
        {
          axis: 'z',
          c: -11.7,
          at: -5.5,
          w: 0.9,
          y: 0,
          h: 2.1,
          door: { ...door('Restroom'), vacancy: true },
        },
        {
          axis: 'z',
          c: -11.7,
          at: -3.5,
          w: 0.9,
          y: 0,
          h: 2.1,
          door: { ...door('Restroom'), vacancy: true },
        },
        { axis: 'z', c: -7, at: -4.5, w: 1, y: 0, h: 2.1, door: door('Steward') },
        { axis: 'z', c: -5, at: -4.5, w: 1.4, y: 0, h: 2.2 },
        // the lobby into the bar room
        { axis: 'z', c: -8, at: 1, w: 2.4, y: 0, h: 2.4 },
      ],
      inside: '#c9bfae',
      outside: CLUB_LOOK.brick,
    }),
  );
  // The upper floor (the stair's hole cut from it), the roofs: the main block's (the
  // exterior's pitched roof stands on it) and the games wing's, which is the terrace's floor.
  // (Its top is a hair over the ground floor's walls, so they don't show through it.)
  const hole = [-14, -2.45, -12.4, 3.15];
  n.push(
    ...union([[-14, -6.5, 10, 5.5]], [hole], G - 0.2, G + 0.005, '#7a6a58').map((b, k) =>
      ided(`club-floor-${k + 1}`, b),
    ),
  );
  n.push(ided('club-roof', box(-14.1, -6.6, 10.1, 5.6, U, U + 0.3, CLUB_LOOK.roof)));
  n.push(ided('club-terrace-deck', box(10.1, -6.6, 20.1, 1.6, G - 0.2, G, '#8c8a84')));

  // The stair up the lobby's north wall, climbing toward the back, its head against the
  // restroom's wall (no pocket behind it), its foot well clear of the front door: a railing on its open side's string, a half wall round its hole.
  n.push({
    type: 'stairs',
    id: 'club-stairs',
    color: WOOD,
    pos: [-13.15, 0, 0.15],
    yaw: 180,
    size: [1.3, G, 5.2],
  });
  n.push(...railing('club-stairs-rail', [-12.46, 2.55], [-12.46, -2.35], 0.12, RAIL, G - 0.06));
  // the string the posts stand on, along the stair's side
  n.push(
    ided(
      'club-stairs-string',
      along([-12.46, 0.14, 2.55], [-12.46, G - 0.04, -2.35], 0.07, 0.3, '#5d3f2d', {
        collide: false,
      }),
    ),
  );
  n.push(ided('club-hole-wall', box(-12.4, -2.45, -12.25, 3.25, G, G + 1.05, '#c9bfae')));
  n.push(ided('club-hole-wall-front', box(-13.9, 3.15, -12.4, 3.25, G, G + 1.05, '#c9bfae')));

  // The terrace: railed round, but where the fire escape's landing meets it.
  const ty = G;
  n.push(...railing('club-terrace-rail-w', [10.2, 1.55], [19.95, 1.55], ty, RAIL));
  n.push(...railing('club-terrace-rail-e', [10.2, -6.55], [19.95, -6.55], ty, RAIL));
  n.push(...railing('club-terrace-rail-s1', [20.05, -6.45], [20.05, -2.65], ty, RAIL));
  n.push(...railing('club-terrace-rail-s2', [20.05, -0.55], [20.05, 1.45], ty, RAIL));
  // the fire escape: a landing off the terrace's south end and a stair down into the garden
  // flush with the deck's edge: 5 cm off, it left a slit onto the drop (map-voids.mjs)
  n.push(ided('club-escape-landing', box(20.1, -2.6, 21.6, -0.6, G - 0.2, G, RAIL)));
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
  // The lobby: the members' pigeonholes, the coat pegs, a bench.
  put('mail-pigeonholes', -9.2, -2.22, 'pigeonholes');
  put('coat-rack', -8.12, 4.5, 'coats', -90);
  put('mall-bench', -8.45, 3.1, 'lobby-bench', -90);
  // The bar room: a board floor, the bar with its stools and the bottles behind, booths
  // against the front wall under its windows, the snug in the far corner.
  n.push(ided('club-bar-floor', drawn(-7.9, -2.4, 9.9, 5.4, 0, 0.052, '#6f5844')));
  n.push(...clubBar(), ...clubSnug());
  put('back-bar', 0.95, -2.16, 'back-bar');
  for (let k = 0; k < 7; k++) put('bar-stool', -3.2 + k * 1.45, 1.0, `stool-${k + 1}`);
  for (const [k, x] of [-5, -1, 3].entries()) put('booth-seat', x, 4.59, `booth-${k + 1}`, 90);
  // The games room: two pool tables, the card table, table football, arcade machines, darts.
  put('pool-table', 13.5, -4.0, 'pool-1');
  put('pool-table', 17.5, -4.0, 'pool-2');
  put('poker-table', 16.2, -0.2, 'cards');
  put('foosball-table', 12.6, -0.6, 'foosball');
  put('arcade-cabinet', 19.45, 0.6, 'arcade-1', -90);
  put('arcade-cabinet', 19.45, -0.4, 'arcade-2', -90);
  put('dartboard', 11.3, -6.37, 'darts-1', 0, 0.4);
  put('dartboard', 19.0, -6.37, 'darts-2', 0, 0.4);
  // a bench to watch from under the back window, a player's bag left at its end
  put('mall-bench', 15, -6.1, 'games-bench');
  put('duffle-bag', 16.75, -6.1, 'games-bag', 12);
  // The kitchen: the sink under the window, the range, the fridge clear of the doorway.
  put('steel-sink', -2, -6.07, 'kitchen-sink');
  put('kitchen-range', 0.45, -5.98, 'kitchen-range');
  put('fridge-v2', -4.55, -5.72, 'kitchen-fridge');
  put('prep-table', -0.7, -4.2, 'kitchen-prep');
  put('metal-shelving', 1.63, -3.4, 'kitchen-shelving', -90);
  // The cellar: kegs, bottle crates, the CO2 cage, its cooler on the wall.
  put('keg-stack', 3.45, -5.7, 'kegs-1');
  put('keg-stack', 7.0, -5.7, 'kegs-2');
  put('keg-stack', 8.4, -5.7, 'kegs-3');
  const BOTTLES = { crate: '#7a3b2e', rim: '#5e2d23', produce: '#3d5a3a', 'produce-2': '#c9a227' };
  put('crate-pallet', 6.2, -3.3, 'bottles-1', 0, 0, { colors: BOTTLES });
  put('crate-pallet', 7.55, -3.3, 'bottles-2', 0, 0, { colors: BOTTLES });
  put('gas-cylinder-cage', 2.65, -3.95, 'co2', 90);
  put('toolbox', 2.45, -6.0, 'cellar-toolbox');
  put('toolbox', 9.55, -6.0, 'cellar-toolbox-2', -75);
  put('evaporator-unit', 9.88, -5.3, 'cellar-cooler', -90, 2.04);
  // The steward's office: the desk and its chair, the files beside it, a cupboard.
  put('desk-with-lamp', -9.15, -5.95, 'office-desk');
  put('paper-pile', -9.28, -5.8, 'office-papers', 8, 0.762);
  put('paper-stacks', -8.72, -6.08, 'office-ledgers', 0, 0.762);
  put('clipboard', -8.6, -5.72, 'office-clipboard', -14, 0.762);
  put('office-chair', -9.15, -5.05, 'office-chair', 180);
  put('filing-cabinet', -7.95, -6.05, 'office-files');
  put('metal-cabinet', -9.88, -3.5, 'office-cupboard', 90);
  // The restrooms: two single rooms, all-gender, one at a time, the toilet on the outside
  // wall, the basin by the door. One of them has something left in it each raid.
  for (const [k, z] of [-5.5, -3.5].entries()) {
    put('toilet', -13.5, z + (k ? 0.2 : -0.1), `restroom-${k + 1}-toilet`, 90);
    put('wash-basin', -12.4, z - 0.88, `restroom-${k + 1}-basin`);
  }
  put('hanging-jacket', -13.0, -4.61, 'restroom-jacket', 180, 1.0, { lootGroup: 'club-restroom' });
  put('ems-bag', -12.9, -2.9, 'restroom-bag', 180, 0, { lootGroup: 'club-restroom' });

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
  put('bar-counter', -4.0, -5.0, 'function-bar', 0, G);
  put('back-bar', -4.0, -6.15, 'function-back-bar', 0, G);
  put('table-and-chairs', -6.5, 3.4, 'hall-table-1', 90, G);
  put('table-and-chairs', -2.5, 3.6, 'hall-table-2', 90, G);
  put('table-and-chairs', 2.0, 3.6, 'hall-table-3', 90, G);
  put('table-and-chairs', -7.0, -1.2, 'hall-table-4', 0, G);
  // By the stair: the honors board, folding tables stacked for functions.
  put('folding-table', -11.2, -6.0, 'landing-tables', 0, G);
  put('notice-board', -13.85, -5.4, 'honors', 90, G + 0.3);
  return n;
}
