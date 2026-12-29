// Calder's fire station (roadmap CA-15), its plan for the user's review; nothing is built from it yet.
// It takes the hunting store's plot, the southwest spawn's own place, and none of its loot (the user's
// call): what's worth coming for is a fire station's own. The neighborhood signed in here for the buses,
// and the last engine stopped half out of its door.
// Two prizes, and a choice between them: the rescue truck's cutting gear on the ground, in the bay the
// overlook can't see, and the medics' machines upstairs at the far end.
// - Ground: the engine bay, open to the roof, with the gear room, the workshop and the captain off it; a gym on the alley.
// - Upstairs, over the south and west rooms: a gallery that ends in an overlook on the bay, the crew's rooms, and at the far
//   east end the medics' store. Up by the bay's stair or the fire escape; down by those
//   or the pole, a one-way drop into the gear room.
// Map meters, north up.
//
//   node scripts/calder-firehouse-plan.mjs [out.png]   (default node_modules/.cache/calder-firehouse-plan.png)
//   node scripts/calder-firehouse-plan.mjs --watch     who can watch what, instead
import { resolve } from 'node:path';
import { D, P, placer, row, space, W, walls } from './calder-office-plan.mjs';
import { sheet } from './calder-shop-plans.mjs';
import { watcher } from './mapkit/plan-watch.mjs';

export const FOOT = [26, 285, 58, 312];
export const STAIR = [50, 297.6, 55.8, 299.8]; // in the bay, its foot at the east
export const POLE = [28.6, 299.6, 30.2, 301.2]; // the hole in the bunk room's floor
export const ESCAPE = [24.2, 297.4, 25.8, 303.4]; // the fire escape, its foot at the north
/** Gallery floor over the bay's: under the drop limit, so the pole hurts nobody. */
export const RISE = 3.2;

const T = placer({
  // to be made: fire-engine, rescue-truck, ambulance, turnout-rack, hose-rack, air-fill-station, stretcher, firehouse-table
  'fire-engine': [2.5, 8.6, true], 'rescue-truck': [2.5, 7.8, true], ambulance: [2.2, 6.2, true], 'turnout-rack': [2.4, 0.6, true], 'hose-rack': [2.4, 0.7, true], 'air-fill-station': [2.2, 0.9, true], stretcher: [0.6, 2], 'firehouse-table': [3.6, 2.1],
  'tool-chest': [0.76, 0.46], 'repair-bench': [2.3, 0.8, true], 'dive-bottle-rack': [2.6, 0.52], 'issue-counter': [3.06, 0.78], 'field-radio-desk': [1.8, 0.76], 'monitor-desk': [2.4, 0.8], 'radio-rack': [0.96, 0.54, true], 'office-chair': [0.61, 0.65],
  'intake-desk': [3, 0.76], 'mall-bench': [2.3, 0.57], 'folding-table-set': [1.84, 1.96], 'metal-shelving': [1.2, 0.5, true], 'metal-cabinet': [1.32, 0.64], 'exam-bed': [0.8, 1.9],
  'bed-single': [0.96, 2.08], footlocker: [0.9, 0.5], 'leather-sofa': [2.24, 0.96], armchair: [0.86, 0.8], 'tv-unit': [1.9, 0.46], 'coffee-table': [1.1, 0.6], 'kitchen-run': [2.44, 0.64], 'fridge-v2': [0.86, 0.83, true],
  'shower-cubicle': [0.9, 0.9, true], 'toilet-stall': [0.98, 1.55, true], 'restroom-basin': [1.35, 0.45], 'changing-bench': [1.9, 0.8, true], 'captain-desk': [2.2, 0.9], 'weight-bench': [1.16, 1.3], 'dumbbell-rack': [2.4, 0.5], treadmill: [0.8, 1.8], 'file-shelf': [1.2, 0.46, true], 'filing-cabinet': [0.47, 0.64],
});
const pillar = (x, z) => P('', x - 0.2, z - 0.2, 0.4, 0.4, true);
const box = (name, [a, b, c, d], tall) => P(name, a, b, c - a, d - b, tall);
const sealed = (rect, name = '') => space(name, 'sealed', rect);

export const FIREHOUSE = {
  name: 'Fire station',
  title: 'Calder fire station, new: on the hunting store\'s plot in the southwest corner',
  foot: FOOT,
  was: 1667,
  scale: 19,
  lot: [19, 272, 82, 321],
  grounds: [
    box('last engine, half out', [44.75, 281, 47.25, 285], true),
    T('ambulance', 60.2, 301.2, 0, 'ambulance'),
    box('shut building, trimmed', [64, 281, 78, 317], true),
    box('dumpsters', [62, 290, 63.8, 294], true), // off the ambulance's side, so no line runs the alley's length
    box('fire escape', ESCAPE),
    box('', [24.2, 303.4, 25.8, 305.6]),
  ],
  floors: [
    {
      name: 'Ground',
      doors: [
        D(46, 285, 4.2, 'x', 'outside'), // the middle bay door: the engine stands in it, a squeeze either side
        D(54, 285, 4.2, 'x', 'outside'), // the east bay door, up; the west one is down
        D(28, 285, 1.6, 'x', 'outside'), // the watch room's street door
        D(26, 308, 1.8, 'z', 'outside'), // the community room's door on the west side
        D(58, 292.5, 1.6, 'z', 'outside'), // the bay to the alley
        D(58, 309, 1.6, 'z', 'outside'), // the gym's door on the alley
        D(34, 288.5, 1.6, 'z'), // watch room to the bay
        D(30, 292, 1.4, 'x'), // watch room to the gear room
        D(34, 296, 3, 'z', 'open'), // gear room to the bay
        D(36, 302.5, 1.8, 'x'), // community room to the bay
        D(38, 305.6, 1.6, 'z'), // community room to the workshop
        D(40.6, 302.5, 2.4, 'x', 'open'), // workshop to the bay
        D(47, 304.6, 1.4, 'z'), // workshop to the captain
        D(50, 302.5, 1.4, 'x'), // captain to the bay
        D(53, 306.4, 1.4, 'z'), // captain to the gym
        D(55.4, 302.5, 1.6, 'x'), // gym to the bay
        D(45, 308, 2, 'x', 'open'), // the hose tower
      ],
      windows: [W(31.6, 285, 3, 'x'), W(26, 288.6, 2.4, 'z'), W(29.4, 312, 2.4, 'x'), W(34.6, 312, 2.4, 'x'), W(49.8, 312, 2.4, 'x')],
      rooms: [
        space('Watch room', 'room', [26, 285, 34, 292], {
          key: 'watch', why: 'calls came in here: the radio, the desk, a window on the street', loot: 'electronics, the desks', label: [30.2, 286.3],
          things: [T('issue-counter', 28.4, 288.7, 180, 'counter'), T('field-radio-desk', 27.4, 291.4, 180, 'radio'), T('office-chair', 27.4, 290.6, 0), T('monitor-desk', 32.3, 291.4, 180, 'dispatch'), T('office-chair', 32.3, 290.6, 0)],
        }),
        space('Gear room', 'room', [26, 292, 34, 302.5], {
          key: 'gear', why: 'coats and boots on their racks; the pole comes down here', loot: 'jackets, crew kit', label: [30.6, 293.4],
          things: [
            T('turnout-rack', 26.5, 294.6, 90, 'gear'), T('turnout-rack', 26.5, 297.2, 90, 'gear'), T('turnout-rack', 30.2, 297.1, 0, 'gear'), T('turnout-rack', 30.2, 297.7, 180, 'gear'),
            box('pole', [29.2, 300.2, 29.6, 300.6]), T('turnout-rack', 33.5, 300.6, -90, 'gear'),
          ],
        }),
        space('Engine bay', 'room', [34, 285, 58, 302.5], {
          key: 'bay', why: 'three doors on Delmar Street, open to the roof; the gallery runs over its south side', loot: 'the rescue truck: cutting gear', label: [53.4, 294.4],
          things: [
            T('rescue-truck', 38, 290.2, 0, 'rescue truck'), box('engine', [44.75, 285.2, 47.25, 289.6], true),
            box('stair up', STAIR), T('tool-chest', 57.6, 288.4, -90), T('tool-chest', 57.6, 289.6, -90),
            T('hose-rack', 45, 302, 180, 'hose'), T('hose-rack', 49.6, 291, 90, 'hose'),
            box('', [41.9, 285.15, 42.1, 298], true), // the wall between the west bay and the rest: hides the west side from the overlook
            pillar(39, 300), pillar(47, 300),
          ],
        }),
        space('Community room', 'room', [26, 302.5, 38, 312], {
          key: 'community', why: 'the block signed in here for the buses; what wouldn\'t fit was left', loot: 'left bags', label: [29, 307.6],
          things: [
            T('intake-desk', 32.4, 304.9, -90, 'sign in'), T('intake-desk', 32.4, 309.6, -90, 'bags in'), T('office-chair', 33.4, 304.9, -90), T('office-chair', 33.4, 309.6, -90),
            T('mall-bench', 28.6, 311.5, 180), T('mall-bench', 28.4, 305.8, 0), T('folding-table-set', 36, 309.8, 0),
          ],
        }),
        space('Workshop', 'room', [38, 302.5, 47, 308], {
          key: 'workshop', why: 'air bottles filled, hose mended and hauled up the tower to dry', loot: 'tools', label: [40.4, 304.4],
          things: [T('hose-rack', 43.2, 305, 90, 'hose'), T('air-fill-station', 40.4, 307.45, 180, 'air'), T('dive-bottle-rack', 45, 302.96, 0)],
        }),
        space('Yard store', 'sealed', [38, 308, 43, 312]),
        space('Hose tower', 'hall', [43, 308, 47, 312], { key: 'tower', label: [45, 310.4], things: [] }),
        space('Captain', 'room', [47, 302.5, 53, 312], {
          key: 'captain', why: 'the shift\'s paperwork, between the shop and the bay', loot: 'the desk, a computer', label: [50, 305],
          things: [T('captain-desk', 50, 309.4, 0, 'desk'), T('office-chair', 50, 310.5, 180), T('file-shelf', 47.4, 308.2, 90), T('file-shelf', 47.4, 309.5, 90), T('filing-cabinet', 52.6, 311.4, 180)],
        }),
        space('Gym', 'room', [53, 302.5, 58, 312], {
          key: 'gym', why: 'the crew\'s weights; the way in nearest the spawn, so it holds next to nothing', loot: 'a bag', label: [55.6, 306.2],
          things: [T('dumbbell-rack', 55.4, 311.6, 180), T('weight-bench', 54.2, 309.4), T('weight-bench', 55.9, 309.4), T('treadmill', 57.4, 304.4, 180), T('treadmill', 57.4, 306.5, 180)],
        }),
      ],
    },
    {
      name: 'Upstairs',
      doors: [
        D(52, 300, 8, 'x', 'open'), // the stair's landing and the overlook, behind a rail. West of it the gallery is walled: keep it so, or one rifle has the whole bay
        D(34, 301.2, 1.8, 'z', 'open'), // gallery to the bunks
        D(31.8, 302.5, 1.4, 'x'), // bunks to the day room
        D(26, 304.5, 1.4, 'z', 'outside'), // the fire escape's landing
        D(33, 308.6, 3.2, 'z', 'open'), // day room to the kitchen
        D(37, 302.5, 2, 'x', 'open'), // kitchen to the gallery
        D(41, 305.4, 1.4, 'z'), // kitchen to the washroom
        D(47, 306.6, 1.4, 'z'), // washroom to the medics' store
        D(54.6, 302.5, 1.4, 'x'), // medics' store to the gallery's far end
      ],
      windows: [W(26, 294.6, 2.4, 'z'), W(29.4, 312, 2.4, 'x'), W(37, 312, 2.4, 'x'), W(58, 305.4, 2.4, 'z')],
      rooms: [
        sealed([26, 285, 34, 292], 'Roof'), space('Bay below', 'sealed', [34, 285, 58, 297.6]), sealed([34, 297.6, 48, 300]),
        space('', 'stairwell', [48, 297.6, 58, 300], { things: [box('down', STAIR)] }),
        space('Bunks', 'room', [26, 292, 34, 302.5], {
          key: 'bunks', why: 'the night shift, and the pole', loot: 'kit', label: [30, 294.2],
          things: [...[293.2, 295.6, 298].map((z) => T('bed-single', 27.3, z, 90, 'bed')), ...[293.2, 295.6, 298].map((z) => T('bed-single', 32.7, z, -90, 'bed')), box('pole', POLE)],
        }),
        space('Gallery', 'hall', [34, 300, 58, 302.5], { key: 'gallery', label: [43, 301.4], things: [] }),
        space('Day room', 'room', [26, 302.5, 33, 312], {
          key: 'day', why: 'the crew between calls; the fire escape comes in here', loot: 'little: personal kit', label: [29.6, 306.6],
          things: [T('leather-sofa', 29.5, 308.7, 0, 'sofa'), T('armchair', 27, 309.6, 90), T('coffee-table', 29.5, 310.1), T('tv-unit', 29.5, 311.6, 180, 'TV')],
        }),
        space('Kitchen', 'room', [33, 302.5, 41, 312], {
          key: 'kitchen', why: 'one long table for the whole shift', loot: 'food', label: [37, 304.8],
          things: [T('firehouse-table', 37.2, 307.6, 0, 'table'), T('kitchen-run', 35.4, 311.55, 180), T('kitchen-run', 37.84, 311.55, 180), T('fridge-v2', 40.3, 311.45, 180)],
        }),
        space('Washroom', 'restroom', [41, 302.5, 47, 308], {
          key: 'wash', why: '', loot: '', label: [44.4, 305.8],
          things: [...row(3, 0.95, (o) => T('shower-cubicle', 41.7 + o, 303.1, 0)), T('toilet-stall', 45.2, 303.4, 0), T('toilet-stall', 46.25, 303.4, 0), T('restroom-basin', 43.4, 307.65, 180)],
        }),
        space('Medics\' store', 'room', [47, 302.5, 58, 308], {
          key: 'medics', why: 'the ambulance crew\'s machines and stores, kept off the public\'s floor', loot: 'medical machines, supplies', hot: true, label: [54.6, 304.6],
          things: [
            ...row(4, 1.2, (o) => T('metal-shelving', 49.4 + o, 307.6, 180, 'stores')), ...[303.8, 305].flatMap((z) => [T('metal-shelving', 51.3, z, 90), T('metal-shelving', 51.82, z, -90)]),
            T('metal-cabinet', 48.6, 303, 0, 'cabinet'), T('exam-bed', 57.4, 304, 0, 'bed'), T('stretcher', 56.4, 307.5, 90, 'stretcher'),
          ],
        }),
        sealed([41, 308, 58, 312], 'Roof, hose tower'),
      ],
    },
  ],
};

if (import.meta.filename === process.argv[1] && process.argv[2] !== '--watch')
  await sheet(FIREHOUSE, resolve(process.argv[2] ?? 'node_modules/.cache/calder-firehouse-plan.png'));
else if (import.meta.filename === process.argv[1]) {
  const on = (d, [a, b, c, e]) => d.x > a - 0.2 && d.x < c + 0.2 && d.z > b - 0.2 && d.z < e + 0.2;
  const [ground, up] = FIREHOUSE.floors;
  const tallOf = (f) => [...walls(f, FOOT), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))];
  for (const f of [ground, up]) {
    const w = watcher(tallOf(f));
    for (const r of f.rooms.filter((q) => q.kind === 'room')) {
      const ways = f.doors.filter((d) => on(d, r.rect)).map((d) => [d.x, d.z]);
      const b = w.best(r, ways);
      console.log(`${f.name} / ${r.name}: ${ways.length} ways; best spot sees ${b.sees} and ${b.share}% of it, at ${b.at}; ${w.together(r, ways)}% of spots see every way`);
    }
    if (f === ground) console.log(`community door to the alley door: ${w.sees([26.3, 308], [57.7, 309]) ? 'open' : 'blocked'}`);
  }
  // the gallery over the bay, with heights: a line from a standing eye up there to a chest down here is
  // cut only by a truck or rack it passes under the top of
  const bay = ground.rooms.find((r) => r.key === 'bay');
  const TOPS = [[/^$/, 9], [/truck/, 3.1], [/engine/, 3.2], [/hose/, 1.9]];
  const tops = bay.things.filter((t) => t.tall && (t.name || t.rect[3] - t.rect[1] > 5)).map((t) => ({ r: t.rect, h: TOPS.find(([re]) => re.test(t.name))[1] }));
  const [EYE, CHEST] = [RISE + 1.6, 1.2];
  const seesDown = ([x0, z0], [x1, z1]) =>
    z1 < 300 && // under the gallery's own floor
    !tops.some(({ r: [a, b, c, e], h }) =>
      Array.from({ length: 60 }, (_, i) => (i + 0.5) / 60).some((t) => {
        const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
        return x > a && x < c && z > b && z < e && EYE + (CHEST - EYE) * t < h;
      }),
    );
  const floor = watcher([]).spots(bay).filter(([, z]) => z < 299);
  for (const x of [48.5, 50, 52, 54, 55.8]) console.log(`overlook at ${x}: sees ${Math.round((100 * floor.filter((s) => seesDown([x, 300.3], s)).length) / floor.length)}% of the bay's floor`);
  const all = [48.5, 50, 52, 54, 55.8].map((x) => [x, 300.3]);
  console.log(`bay floor hidden from the whole overlook: ${Math.round((100 * floor.filter((s) => !all.some((g) => seesDown(g, s))).length) / floor.length)}%`);
  for (const [name, p] of [['middle bay door, west side', [44.3, 285.6]], ['middle bay door, east side', [47.7, 285.6]], ['east bay door', [54, 285.6]], ['alley door', [57.4, 292.5]], ['gear room', [34.4, 296]], ['rescue truck, east side', [40, 290]], ['community room', [36, 301.8]], ['stair foot', [56.6, 298.6]]]) console.log(`  ${name}: seen from ${Math.round((100 * all.filter((g) => seesDown(g, p)).length) / all.length)}% of the overlook`);
}
