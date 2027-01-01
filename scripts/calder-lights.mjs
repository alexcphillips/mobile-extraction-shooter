// Calder's ceiling lights, its light areas and its dark rooms (docs/features/lighting.md →
// Light areas), used by gen-calder.mjs. Every enterable building is here: its rooms come from
// its plan, each lit by a grid of its place's fixture hung from the ceiling really over it, so
// a room that moves on its plan takes its lights along. A room named in `dark` gets dead ones.
// A building's rooms go in the light areas; anything not listed keeps the old light.
import { BANK, FOOT as BANK_FOOT } from './calder-bank-plan.mjs';
import { RISE } from './calder-bank.mjs';
import { DEPOT, FOOT as DEPOT_FOOT } from './calder-depot-plan.mjs';
import { DECK } from './calder-depot.mjs';
import { HOTEL } from './calder-hotel-plan.mjs';
import { FOOT as HUNTING_FOOT, HUNTING } from './calder-hunting-plan.mjs';
import { R as LAUNDROMAT, BOOTH_C, BOOTH_D } from './calder-laundromat.mjs';
import { R as MARKET } from './calder-market.mjs';
import { FLOORS as MUSEUM, FOOT as MUSEUM_FOOT, FOOT3 } from './calder-museum-plan.mjs';
import { FLOORS as OFFICE, FOOT as OFFICE_FOOT } from './calder-office-plan.mjs';
import { SHOPS } from './calder-shop-plans.mjs';
import { drawn, group, prefab, r2 } from './mapkit/nodes.mjs';

/** The share of the sky's light the darkest corner of a light area keeps. */
const FLOOR = 0.04;

/** Fixtures: how far apart they hang (m), and what hangs in a tall part of the room instead. */
const FIXTURES = {
  panel: { prefab: 'ceiling-led-panel', step: 5, tall: 'bay' },
  dead: { prefab: 'ceiling-led-panel-dead', step: 6 },
  dome: { prefab: 'ceiling-dome-light', step: 5.5, tall: 'pendant' },
  bay: { prefab: 'high-bay-light' },
  pendant: { prefab: 'pendant-light' },
};

/** Ceilings over this take the tall fixture, and those stand this far apart at least. */
const TALL = 5.5;
const TALL_APART = 5.5;

/** No light of the grid's this near one a builder hung itself (m). */
const OWN = 3.2;

/** A room taller than this over its floor is lit from its windows or its skylight. */
const TALLEST = 9;

/** A plan's rooms on one floor, at height y: [key, rect, y]. A room of parts is each part. */
const rooms = (floor, y) =>
  floor.rooms
    .filter((r) => r.kind !== 'sealed')
    .flatMap((r) =>
      (r.parts ?? [r.rect]).map((rect) => ({ key: r.key ?? r.kind, kind: r.kind, rect, y })),
    );
const named = (list, y) =>
  Object.entries(list).map(([key, rect]) => ({ key, kind: 'room', rect, y }));
const shop = (id, F) => {
  const plan = SHOPS[id];
  return (plan.floors ?? [plan]).flatMap((f, k) => rooms(f, F + k * 3.6));
};
const outline = (list) => [
  Math.min(...list.map((s) => s.rect[0])),
  Math.min(...list.map((s) => s.rect[1])),
  Math.max(...list.map((s) => s.rect[2])),
  Math.max(...list.map((s) => s.rect[3])),
];

/**
 * By place, for the street slab's height F: its rooms, its areas as [rect, bottom, top], the
 * fixture its rooms take (`fixture`, or by room key in `by`; null for none), its dark rooms by
 * key, and `drawn`: the top ceiling's height with how far under it one is drawn, no solid.
 */
export function places(F) {
  const small = (id, extra = {}) => {
    const list = shop(id, F);
    const top = F + 3.8 + (list.some((s) => s.y > F) ? 3.2 : 0);
    return {
      rooms: list,
      areas: [[outline(list), F, top]],
      fixture: 'panel',
      drawn: [top, 0.04],
      ...extra,
    };
  };
  const hotel = HOTEL.floors
    .flatMap((f, k) => rooms(f, F + k * 3.6))
    .filter((s) => s.key !== 'court');
  const office = [...rooms(OFFICE[0], F), ...rooms(OFFICE[1], F + 7.2)];
  const bank = [
    ...rooms(BANK.floors[0], F),
    ...rooms(BANK.floors[1], F + 3.6),
    ...rooms(BANK.floors[2], F - RISE),
  ].filter((s) => s.key !== 'court');
  return {
    // The dispensary, the draw, has no power: you go into the dark for it. Receiving has one
    // light left, by the crates, and its open door.
    pharmacy: small('pharmacy', {
      dark: ['dispensary'],
      lights: [
        ...[59, 66.6].flatMap((x) => [101, 107, 113.4].map((z) => [x, z, 90])),
        [52.4, 116.4, 0],
        [52, 101.7, 0, true],
        [52, 108, 0, true],
        [66.4, 121.4, 90],
        [59.8, 126.6, 90, true],
        [66.4, 126.6, 90, true],
      ],
    }),
    liquor: small('liquor'),
    grocery: small('grocery', {
      by: { hall: 'dome', living: 'dome', bedroom: 'dome', bath: 'dome' },
    }),
    pawn: small('pawn'),
    'phone-repair': small('phone-repair'),
    restaurant: small('restaurant', { by: { dining: 'dome' }, dark: ['cold'] }),
    gas: small('gas'),
    laundromat: {
      rooms: [...named(LAUNDROMAT, F), { key: 'booth-c', kind: 'room', rect: BOOTH_C, y: F }],
      areas: [[outline(named(LAUNDROMAT, F)), F, F + 3.8]],
      fixture: 'panel',
      drawn: [F + 3.8, 0.04],
      dark: ['booth-d'],
      extra: [{ key: 'booth-d', kind: 'room', rect: BOOTH_D, y: F }],
    },
    market: {
      rooms: named(MARKET, F),
      areas: [[outline(named(MARKET, F)), F, F + 4.6]],
      fixture: 'panel',
      drawn: [F + 4.6, 0.05],
    },
    depot: {
      rooms: [...rooms(DEPOT.floors[0], F), ...rooms(DEPOT.floors[1], F + DECK)],
      areas: [[DEPOT_FOOT, F, F + 12]],
      fixture: 'panel',
      by: { bus: null, store: null }, // they have their own: calder-depot.mjs
      drawn: [F + 6.8, 0.08],
      dark: ['store'],
    },
    hotel: {
      rooms: hotel,
      areas: [
        [160, 84, 212, 100],
        [160, 100, 176, 122],
        [196, 100, 212, 122],
      ].map((r) => [r, F, F + 7]),
      fixture: 'dome',
      by: { kitchen: 'panel', dock: 'panel' },
    },
    office: { rooms: office, areas: [[OFFICE_FOOT, F, F + 10.6]], fixture: 'panel' },
    bank: {
      rooms: bank,
      areas: [
        [BANK_FOOT, F - RISE, F - 0.1],
        [[228, 148, 258, 160], F, F + 3.9],
        [[228, 168, 258, 196], F, F + 8],
      ],
      fixture: 'panel',
      by: { hall: 'dome', gallery: 'dome', manager: 'dome', second: null },
      dark: ['second'],
    },
    hunting: {
      rooms: HUNTING.floors.flatMap((f, k) => rooms(f, F + k * 4.2)),
      areas: [[HUNTING_FOOT, F, F + 7.6]],
      fixture: 'panel',
      by: { sales: 'dome', mezzanine: 'dome' },
    },
    museum: {
      rooms: MUSEUM.flatMap((f, k) => rooms(f, F + k * 4.3)),
      areas: [
        [MUSEUM_FOOT, F, F + 8.6],
        [FOOT3, F + 8.6, F + 12.4],
      ],
      fixture: 'dome',
      by: { dock: 'panel' },
      dark: ['store'],
    },
  };
}

/** The map's environment.lightAreas, for a street slab at height `street`. */
export const lightAreas = (street) =>
  Object.values(places(street)).flatMap(({ areas }) =>
    areas.map(([[x0, z0, x1, z1], y0, y1]) => ({
      min: [x0, r2(y0 - 0.1), z0],
      max: [x1, r2(y1), z1],
      floor: FLOOR,
    })),
  );

/** The map's environment.darkRooms: the AI sees less of who's in one. */
export const darkRooms = (street) =>
  Object.values(places(street)).flatMap(({ rooms: list, extra = [], dark = [] }) =>
    [...list, ...extra]
      .filter((s) => dark.includes(s.key))
      .map(({ rect: [x0, z0, x1, z1], y }) => ({
        min: [x0, r2(y - 0.1), z0],
        max: [x1, r2(y + 3.2), z1],
      })),
  );

/**
 * A builder's own light: the glowing underside, [x0, z0, x1, z1] with its top at y, of a
 * fixture it draws itself. In a dark room it's only drawn, with no power.
 */
export function fitting([x0, z0, x1, z1], y, color, street, strength = 1) {
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const dead = darkRooms(street).some(
    ({ min, max }) =>
      x > min[0] && x < max[0] && z > min[2] && z < max[2] && y > min[1] && y < max[1] + 0.5,
  );
  if (dead) return drawn(x0, z0, x1, z1, y - 0.02, y, '#7f8583');
  return {
    type: 'lamp',
    pos: [r2(x), r2(y - 0.02), r2(z)],
    size: [r2(x1 - x0), r2(z1 - z0)],
    color,
    ...(strength === 1 ? {} : { strength }),
  };
}

/** Where to try a light: its grid spot first, then nearby, always in the same order. */
const NEARBY = [0, 0.5, 1, 1.5, 2].flatMap((d) =>
  d
    ? [
        [d, 0],
        [-d, 0],
        [0, d],
        [0, -d],
      ]
    : [[0, 0]],
);

/**
 * The fixtures, a group for each place. `world` is the map built so far, as a CollisionWorld:
 * a light needs a floor under it and flat ceiling over it. `lamps` are the builders' own
 * lights (compiled): the grid fills in only where there are none. `report` gets each room's lights.
 */
export function ceilingLights(world, lamps, street, report) {
  const up = (x, y, z) => world.raycast(x, y, z, 0, 1, 0, 14, undefined, true);
  const down = (x, y, z) => world.raycast(x, y, z, 0, -1, 0, 14, undefined, true);
  /** The flat ceiling's height over a spot, or null (`drop`: how far down its floor may be, over a stair): a beam's edge, a void, or furniture. */
  const ceiling = (x, y, z, drop = 0) => {
    if (down(x, y + 1, z) > 1.15 + drop) return null;
    const d = up(x, y + 2.35, z);
    if (d < 0.1 || d === Infinity) return null;
    for (const [a, b] of [
      [0.6, 0.35],
      [-0.6, 0.35],
      [0.6, -0.35],
      [-0.6, -0.35],
    ])
      if (Math.abs(up(x + a, y + 2.35, z + b) - d) > 0.02) return null;
    // no wall or stair's side through it
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      if (world.raycast(x, y + 2.25 + d, z, a, 0, b, 0.8, undefined, true) < 0.8) return null;
    return y + 2.35 + d;
  };
  // a light in a dark room, or in a shaft open to one, would undo it
  const boxes = darkRooms(street);
  const inDark = (x, y, z) =>
    boxes.some(
      ({ min, max }) =>
        x > min[0] && x < max[0] && z > min[2] && z < max[2] && y > min[1] && y < max[1] + 1.2,
    );
  const lit = (x, y, z) =>
    lamps.some((l) => Math.abs(l.y - y) < 2.6 && Math.hypot(l.x - x, l.z - z) < OWN);
  const out = [];
  for (const [id, p] of Object.entries(places(street))) {
    const nodes = [];
    const hung = [];
    const under = (y) => (p.drawn && Math.abs(y - p.drawn[0]) < 0.02 ? y - p.drawn[1] : y);
    const hang = (name, x, z, y, yaw) => {
      hung.push([x, y, z]);
      const extra = { id: `${id}-light-${nodes.length + 1}`, ...(yaw ? { yaw } : {}) };
      nodes.push(prefab(FIXTURES[name].prefab, r2(x), r2(z), extra, r2(under(y))));
    };
    if (p.lights)
      for (const [x, z, yaw, dead] of p.lights) {
        const y = ceiling(x, street, z);
        if (y === null) throw new Error(`${id}: no ceiling to hang a light from at ${x}, ${z}`);
        hang(dead ? 'dead' : 'panel', x, z, y, yaw);
      }
    else
      for (const s of [...p.rooms, ...(p.extra ?? [])]) {
        const own = p.by?.[s.key];
        const name = own === null ? null : p.dark?.includes(s.key) ? 'dead' : (own ?? p.fixture);
        if (!name) continue;
        const [x0, z0, x1, z1] = s.rect;
        const step = FIXTURES[name].step;
        const nx = Math.max(1, Math.round((x1 - x0) / step));
        const nz = Math.max(1, Math.round((z1 - z0) / step));
        const yaw = z1 - z0 > x1 - x0 ? 90 : 0;
        const heights = [];
        for (let i = 0; i < nx; i++)
          for (let k = 0; k < nz; k++) {
            const cx = x0 + ((i + 0.5) * (x1 - x0)) / nx;
            const cz = z0 + ((k + 0.5) * (z1 - z0)) / nz;
            for (const [dx, dz] of NEARBY) {
              const [x, z] = [cx + dx, cz + dz];
              if (x < x0 + 0.8 || x > x1 - 0.8 || z < z0 + 0.8 || z > z1 - 0.8) continue;
              const y = ceiling(x, s.y, z, s.kind === 'stairwell' ? 4 : 0);
              if (y !== null && y - s.y <= TALLEST && lit(cx, y, cz)) break;
              if (name !== 'dead' && inDark(x, y, z)) continue;
              if (y === null || y - s.y > TALLEST) continue;
              const tall = y - s.y > TALL ? FIXTURES[name].tall : undefined;
              if (
                hung.some(
                  ([a, b, c]) =>
                    Math.abs(b - y) < 1 && Math.hypot(a - x, c - z) < (tall ? TALL_APART : 2),
                )
              )
                continue;
              hang(tall ?? name, x, z, y, yaw);
              heights.push(r2(y - s.y));
              break;
            }
          }
        report?.(
          `${id} ${s.key} y${r2(s.y)} ${name} ${heights.length}/${nx * nz} at ${[...new Set(heights)].join(' ')}`,
        );
      }
    out.push(group(`${id}-lights`, nodes));
  }
  return out;
}
