// Calder's mechanic depot (roadmap CA-15): the city's bus and fleet works, on the garage's plot
// and the shut shops' to its north, as the user approved it; scripts/calder-depot.mjs builds from this.
// How it works, north to south: buses are towed or driven into the bus hall and stripped on a
// line; what comes off goes through the machine shop; parts are asked for at the counter and
// kept behind it; cars and vans come in from the south to the lifts, then the body shop and the
// paint booth; what waits for its turn is parked up the ramp on the deck.
// Kept from the garage: the deck's height and the bridge to the offices (calder-depot.mjs), the
// ramp's line, the extract on West Avenue. The two halls are open to the roof, since a car lift is
// taller than the deck. Map meters, north up.
//
//   node scripts/calder-depot-plan.mjs [out.png]   (default node_modules/.cache/calder-depot-plan.png)
//   node scripts/calder-depot-plan.mjs --watch
//
// --watch prints who can watch what instead: how much of the bus hall the deck sees, and the share of each
// room seen from the ways into it.
import { resolve } from 'node:path';
import { D, P, placer, row, space, W, walls } from './calder-office-plan.mjs';
import { sheet } from './calder-shop-plans.mjs';

export const FOOT = [102, 184, 134, 258];
export const RAMP = [115.1, 214.1, 120.9, 235.9]; // wall to wall, its foot at the south
export const STAIR = [126.4, 208.1, 132.2, 210.9]; // climbs east

const T = placer({
  'city-bus-open': [2.56, 12, true], 'bus-on-lifts': [3.84, 13.1, true], 'bus-shell': [2.62, 12.1, true], 'bus-wheel-rack': [2.92, 0.86, true], 'bus-engine': [1.6, 0.92], 'engine-crate': [1.28, 1.05, true], 'hydraulic-press': [2.45, 0.9, true], 'battery-rack': [2.4, 0.8],
  'tool-chest': [0.76, 0.46], workbench: [2.4, 0.8, true], 'repair-bench': [2.3, 0.8, true], 'steel-stock-rack': [2.9, 1.3, true], lathe: [2.9, 0.86, true], 'milling-machine': [1.4, 1.31, true],
  'bus-parts-rack': [2.92, 1.1, true], 'hardware-shelf': [2.4, 0.8, true], 'metal-shelving': [1.2, 0.5, true], 'issue-counter': [3.06, 0.78], 'file-shelf': [1.2, 0.46, true],
  'metal-desk': [1.5, 0.76], 'office-chair': [0.5, 0.6], couch: [1.5, 0.8], 'car-lift': [3.4, 4.2, true], car: [1.8, 4.2, true], 'car-wagon': [1.8, 4.2, true], 'car-pickup': [1.8, 4.2, true],
  'covered-car': [1.86, 4.24], 'car-on-stands': [1.76, 4.1, true], 'van-stripped': [1.94, 5.48, true], 'box-van': [2.1, 7.1, true], 'crushed-car': [1.76, 3.9], 'van-panels': [2.1, 0.34],
  'weld-booth': [2.26, 1.92, true], 'gas-cylinder-cage': [2.5, 1, true], 'lube-tank-bank': [2.7, 0.62, true], 'drum-rack': [1.4, 0.86], 'tire-display-rack': [2.4, 0.66, true], 'tire-stack': [0.66, 0.66],
  'tire-counter': [2.72, 0.74], 'folding-table-set': [1.84, 2.03], 'locker-bench': [1.9, 0.42], 'kitchen-run': [2.44, 0.64], 'fridge-v2': [0.86, 0.83, true], 'vending-machine': [1, 0.8, true],
  'spill-pallet-drums': [1.4, 1.4], 'paint-mixing-bench': [2.4, 0.8],
});
const pillar = (x, z) => P('', x - 0.3, z - 0.3, 0.6, 0.6, true);
const open = (rect, name) => space(name, 'sealed', rect, { label: [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2] });

export const DEPOT = {
  name: 'Mechanic depot',
  foot: FOOT,
  was: 3327,
  scale: 17,
  floors: [
    {
      name: 'Ground',
      doors: [
        D(102, 190, 4.2, 'z', 'outside'), // bus door 1, up: the stripped bus stands in it
        D(102, 204, 4.2, 'z', 'outside'), // bus door 3, up: the bay is empty
        D(127, 184, 4.2, 'x', 'outside'), // the tow door on the lane north of the depot
        D(134, 197, 1.8, 'z', 'outside'), // staff door toward the plaza and the offices
        D(102, 214, 1.8, 'z', 'outside'), // the parts counter's street door
        D(134, 215.5, 1.8, 'z', 'outside'), // the crew room's door, under the bridge
        D(134, 230, 3, 'z', 'outside'), // the machine shop's stock door, on the offices' court
        D(118, 258, 5, 'x', 'outside'), // the lane in from Delmar Street
        D(134, 254, 3.4, 'z', 'outside'), // the body shop's shutter
        D(108, 208, 3, 'x', 'open'), // bus hall to the parts counter
        D(122.6, 208, 2.4, 'x', 'open'), // bus hall to the stair lobby: west of the machine shop's way in, so no line runs from the tow door to the lathes
        D(118, 208, 1.6, 'x'), // bus hall to the foreman
        D(121, 211.4, 1.4, 'z'), // the foreman to the stair lobby
        D(126, 214.6, 1.4, 'z'), // the crew room
        D(124.9, 218, 2, 'x', 'open'), // stair lobby to the machine shop
        D(105, 221, 1.4, 'x', 'locked'), // the parts store: the key
        D(108.6, 236, 5, 'x', 'open'), // the tire store, open to the lifts
        D(122.4, 236, 2, 'x', 'open'), // machine shop to the lane: behind the lathes, so no line runs the depot's length
        D(125, 240.6, 1.6, 'z'), // paint booth, from the lane
        D(131, 246, 3, 'x', 'open'), // paint booth, from the body shop
        D(125, 252, 5, 'z', 'open'), // body shop to the lane
        D(126, 209.35, 2.3, 'z', 'open'), // the stair's foot
      ],
      windows: [W(119.9, 208, 1.6, 'x')],
      rooms: [
        space('Bus hall', 'room', [102, 184, 134, 208], {
          key: 'bus',
          why: 'three bays off West Avenue and a stripping line down the east side; open to the roof',
          loot: 'tool chests, benches, the open bus',
          label: [117.6, 199.4],
          things: [
            T('bus-on-lifts', 111.4, 190, 90, 'bus on lifts'),
            T('city-bus-open', 111.4, 197, 90, 'bus, walk through'),
            T('bus-shell', 127, 194.4, 0, 'bus body'),
            // their wheels, racked along the north wall
            ...row(3, 3, (o) => T('bus-wheel-rack', 106.4 + o, 184.7, 0, 'wheels')),
            // what comes off the buses: engines in the empty bay, benches along the bay ends
            ...row(3, 2.4, (o) => T('bus-engine', 106.4 + o, 204.6, 0)),
            ...row(3, 1.5, (o) => T('tool-chest', 119.6, 188.6 + o, 90)),
            T('steel-stock-rack', 119.4, 195.6, 90, 'stock'),
            // the line's own benches on the outside wall
            ...row(2, 3, (o) => T('repair-bench', 133.4, 187.6 + o, -90, 'bench')),
            T('hydraulic-press', 133.4, 201.4, -90, 'press'),
            T('battery-rack', 133.4, 204.6, -90),
            T('steel-stock-rack', 115, 206.9, 0, 'stock'),
            // engines crated to go out, along the stair's wall
            ...row(4, 1.4, (o) => T('engine-crate', 127.4 + o, 207.2, 0, o ? '' : 'crated')),
            pillar(119.4, 203.4), pillar(119.4, 185.4),
          ],
        }),
        space('Parts counter', 'room', [102, 208, 115, 221], {
          key: 'counter',
          why: 'drivers ask at the counter from the street, fitters from the hall',
          loot: 'the counter, shelving',
          label: [108.4, 212.8],
          things: [
            ...row(2, 3.06, (o) => T('issue-counter', 106.6 + o, 215.6, 180, 'counter')),
            T('hardware-shelf', 108.4, 220.5, 180, 'shelf'), ...row(2, 1.2, (o) => T('metal-shelving', 110.2 + o, 220.65, 180, 'shelf')), T('hardware-shelf', 113.2, 220.5, 180, 'shelf'),
            T('metal-desk', 113.9, 217.6, -90),
            T('office-chair', 113, 217.6, 90),
            T('couch', 103.4, 209.2, 0),
            T('vending-machine', 114.4, 210.6, -90),
          ],
        }),
        space('Parts store', 'room', [102, 221, 115, 230], {
          key: 'store',
          why: 'the key room: racks in two rows, the dear parts in the far bay',
          loot: 'the draw, behind the key',
          hot: true,
          label: [108.6, 225.5],
          things: [
            ...row(3, 2.92, (o) => T('bus-parts-rack', 107.55 + o, 223.6, 0, 'rack')),
            ...row(3, 2.92, (o) => T('bus-parts-rack', 105.4 + o, 227.2, 0, 'rack')),
            T('metal-shelving', 102.4, 225, 90),
            T('engine-crate', 114.2, 229.2, 0),
          ],
        }),
        space('Tire store', 'room', [102, 230, 115, 236], {
          key: 'tires',
          why: 'racks against the wall, open to the lifts',
          loot: 'the counter, little else',
          label: [108.6, 233.6],
          things: [
            ...row(4, 2.5, (o) => T('tire-display-rack', 103.6 + o, 230.6, 0, 'tires')),
            T('tire-counter', 113.6, 233.6, -90),
            ...row(3, 0.8, (o) => T('tire-stack', 102.6, 232.4 + o)),
          ],
        }),
        space('Foreman', 'room', [115, 208, 121, 214], {
          key: 'foreman',
          why: 'glass onto the bus hall, a door to it and one to the stair',
          loot: 'the desk',
          label: [118, 211.6],
          things: [T('metal-desk', 116.4, 212.6, 180), T('office-chair', 116.4, 213.4, 0), T('file-shelf', 119.6, 213.6, 180), T('file-shelf', 115.4, 210, 90)],
        }),
        space('Ramp', 'sealed', [115, 214, 121, 236], { label: [118, 225] }),
        space('Stair lobby', 'room', [121, 208, 126, 218], {
          key: 'lobby',
          why: 'where the hall, the stair, the crew and the shop meet',
          loot: '',
          label: [123.4, 215.6],
          things: [T('locker-bench', 121.5, 215, 90)],
        }),
        space('', 'stairwell', [126, 208, 134, 211], { things: [P('up', ...[STAIR[0], STAIR[1]], STAIR[2] - STAIR[0], STAIR[3] - STAIR[1])] }),
        space('Crew room', 'room', [126, 211, 134, 218], {
          key: 'crew',
          why: 'the shift eats and changes here; a way in from the offices\' court',
          loot: 'food, jackets',
          label: [129.6, 213],
          things: [
            T('folding-table-set', 129.4, 215.4, 90),
            T('kitchen-run', 128.4, 217.58, 180),
            T('fridge-v2', 130.6, 217.4, 180),
            T('couch', 129, 211.6, 0),
          ],
        }),
        space('Machine shop', 'room', [121, 218, 134, 236], {
          key: 'shop',
          why: 'lathes in a row on one aisle, steel stock by the door it comes in at',
          loot: 'tools, machine parts',
          label: [126.6, 226.6],
          things: [
            ...row(3, 4.4, (o) => T('lathe', 122.6, 221.6 + o, 90, 'lathe')),
            ...row(3, 4.4, (o) => T('milling-machine', 127.6, 221.6 + o, -90, 'mill')),
            ...row(2, 3.1, (o) => T('steel-stock-rack', 132.9, 222 + o, -90, 'stock')),
            ...row(2, 2.6, (o) => T('workbench', 128 + o, 235.4, 180, 'bench')),
            T('drum-rack', 129.4, 218.6, 0),
          ],
        }),
        space('Service hall', 'room', [102, 236, 125, 258], {
          key: 'service',
          why: 'three lifts off the lane, the lane running on up the ramp; open to the roof',
          loot: 'tool chests at each lift, trunks',
          label: [113.4, 246.4],
          things: [
            ...[241.4, 247.2, 253].map((z) => T('car-lift', 107.4, z, 90, 'lift')),
            ...[241.4, 247.2, 253].map((z) => T('tool-chest', 102.6, z, 90)),
            // the lifts' shared tool racks, between one bay and the next: what keeps one spot on the
            // lane from holding every way in. Keep them tall.
            ...[244.3, 250.1].map((z) => T('hardware-shelf', 112.6, z, 90, 'tools')),
            T('car-pickup', 115.2, 253.4, 0, 'next in'),
            T('lube-tank-bank', 104.6, 257.5, 180, 'oil'),
            T('box-van', 123.3, 245.9, 180, 'van, waiting'), // off the lane, clear of the ramp's foot
            ...row(2, 2.5, (o) => T('repair-bench', 110.4 + o, 257.4, 180, 'bench')),
            pillar(113.6, 238.4),
          ],
        }),
        space('Paint booth', 'room', [125, 236, 134, 246], {
          key: 'paint',
          why: 'a van half masked, the mixing bench',
          loot: 'paint, solvents',
          label: [131.4, 238.6],
          things: [T('van-stripped', 129, 241.2, 0, 'van'), T('paint-mixing-bench', 133.4, 241.4, -90, 'mixing'), T('metal-shelving', 125.4, 244, 90)],
        }),
        space('Body shop', 'room', [125, 246, 134, 258], {
          key: 'body',
          why: 'wrecks straightened and welded, their panels along the wall',
          loot: 'tools, scrap',
          label: [130.4, 250.6],
          things: [
            T('car-on-stands', 128.2, 254.6, 0, 'on stands'),
            T('weld-booth', 126.4, 247.2, 0, 'weld'),
            T('gas-cylinder-cage', 131.8, 257.3, 180, 'gas'),
            T('van-panels', 128.2, 257.7, 0),
            T('crushed-car', 131.6, 249.6, 90),
          ],
        }),
      ],
    },
    {
      name: 'Deck (level with the office bridge)',
      doors: [
        D(134, 215.35, 2.2, 'z', 'outside'), // the bridge to the offices
        D(113.4, 208, 6.6, 'x', 'open'), // the overlook onto the bus hall, over a waist wall, clear of the doorways under it
        D(118, 236, 5, 'x', 'open'), // the ramp down to the lane
        D(132.9, 211, 1.8, 'x', 'open'), // the stair's head
      ],
      windows: [W(127.6, 236, 3, 'x')],
      rooms: [
        open([102, 184, 134, 208], 'Bus hall below'),
        open([102, 236, 134, 258], 'Service hall below'),
        space('', 'stairwell', [126, 208, 134, 211], { things: [P('down', STAIR[0], STAIR[1], STAIR[2] - STAIR[0], STAIR[3] - STAIR[1])] }),
        space('Deck: cars waiting', 'hall', [102, 208, 134, 236], {
          key: 'deck',
          why: '',
          loot: 'trunks',
          label: [111, 212.4],
          things: [
            P('ramp down', RAMP[0], RAMP[1], RAMP[2] - RAMP[0], RAMP[3] - RAMP[1]),
            ...[[215.4, 'car'], [218.4, 'car-wagon'], [224.4, 'car'], [230.4, 'car-pickup'], [233.6, 'car']].map(([z, c]) => T(c, 104.6, z, -90, 'car')),
            ...[[220.6, 'car-wagon'], [226.6, 'car'], [229.6, 'covered-car'], [233.4, 'car-wagon']].map(([z, c]) => T(c, 131.4, z, 90, 'car')),
            T('box-van', 111.8, 226.6, 0, 'van'),
            T('box-van', 124.4, 224.6, 0, 'van'),
            pillar(109, 221), pillar(127.6, 224), pillar(109, 232.6),
          ],
        }),
      ],
    },
  ],
};

// ---------------------------------------------------------------- who can watch what
const hit = ([x, z], [a, c, d, e]) => x > a && x < d && z > c && z < e;
/** Whether nothing tall stands on the line between two spots: each box's slabs against the segment. */
function sees(tall, [x0, z0], [x1, z1]) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  return !tall.some(([a, c, d, e]) => {
    let lo = 0;
    let hi = 1;
    for (const [p, v, m, n] of [[x0, dx, a, d], [z0, dz, c, e]]) {
      if (Math.abs(v) < 1e-9) {
        if (p <= m || p >= n) return false;
        continue;
      }
      const [t0, t1] = v > 0 ? [(m - p) / v, (n - p) / v] : [(n - p) / v, (m - p) / v];
      lo = Math.max(lo, t0);
      hi = Math.min(hi, t1);
    }
    return hi - lo > 1e-6;
  });
}
const tallOf = (f) => [...walls(f, FOOT), ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect), ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect))];
const spots = (r) => {
  const out = [];
  for (let x = r.rect[0] + 0.6; x < r.rect[2]; x += 1) for (let z = r.rect[1] + 0.6; z < r.rect[3]; z += 1) if (!r.things.some((t) => hit([x, z], t.rect))) out.push([x, z]);
  return out;
};

if (import.meta.filename === process.argv[1] && process.argv[2] !== '--watch')
  await sheet(DEPOT, resolve(process.argv[2] ?? 'node_modules/.cache/calder-depot-plan.png'));
else if (import.meta.filename === process.argv[1]) {
  const [ground] = DEPOT.floors;
  const tall = tallOf(ground);
  for (const r of ground.rooms.filter((q) => q.kind === 'room')) {
    const all = spots(r);
    const share = (from, t = tall) => Math.round((100 * all.filter((s) => sees(t, from, s)).length) / all.length);
    const ways = ground.doors.filter((d) => hit([d.x, d.z], [r.rect[0] - 0.1, r.rect[1] - 0.1, r.rect[2] + 0.1, r.rect[3] + 0.1]));
    const best = all.map((s) => [share(s), ways.filter((d) => sees(tall, s, [d.x, d.z])).length, s]).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    console.log(`${r.name}: ${ways.length} ways in; the best spot sees ${best[1]} of them and ${best[0]}% of the room, at ${best[2].map((v) => v.toFixed(0))}`);
  }
  // from the overlook, over everything lower than its rail's line: only the bus hall's walls and roof-high racks count
  const bus = ground.rooms[0];
  const buses = bus.things.filter((t) => /bus/.test(t.prefab ?? '')).map((t) => t.rect);
  const all = spots(bus);
  for (const x of [110.6, 113.4, 116.2]) console.log(`overlook at ${x}: sees ${Math.round((100 * all.filter((s) => sees(buses, [x, 208.2], s)).length) / all.length)}% of the bus hall (buses block it, nothing lower does)`);
}
