// The riverwalk's plan as data (docs/features/maps/downtown.md → The riverwalk): a river sunk a
// storey below the streets, stone walks on both banks and rooms cut into the walls under the
// city, after San Antonio's. In map meters. The river runs in three reaches, A, B and C, bent
// so no line runs its length; everything along one is placed by `u`, meters from the reach's
// west end, and by its bank, n or s. Read by scripts/downtown-plan.mjs and downtown-river.mjs.

/** Heights: the street is at 0.15; the walk, the water and the bed under it. */
export const STREET = 0.15;
export const WALK = -4.6;
export const WATER = -5.05;
export const BED = -5.85;
/** Half the water's width, and half the whole cut's. */
export const HALF_RIVER = 5;
export const HALF = 11;

const A0 = [5, 281];
const B0 = [122, 281];
const C0 = [200, 260];
const C1 = [383, 260];
const len = Math.hypot(C0[0] - B0[0], C0[1] - B0[1]);
const d = [(C0[0] - B0[0]) / len, (C0[1] - B0[1]) / len];
export const REACHES = {
  A: { at: A0, dir: [1, 0], len: B0[0] - A0[0] },
  B: { at: B0, dir: d, len },
  C: { at: C0, dir: [1, 0], len: C1[0] - C0[0] },
};
/** A point of a reach in map meters: `u` along it, `o` across it (south is over 0). */
export const at = (r, u, o) => {
  const { at: [x, z], dir: [a, b] } = REACHES[r];
  return [x + a * u - b * o, z + b * u + a * o];
};
/** Where the lines `o` off the middle meet at a bend: 1 between A and B, 2 between B and C. */
export const miter = (bend, o) => {
  const [x, z] = bend === 1 ? B0 : C0;
  const t = (o - d[0] * o) / d[1];
  return [x - d[1] * o + d[0] * t, z + o];
};
/** The cut's outline at an offset: its corners from west to east. */
export const line = (o) => [at('A', 0, o), miter(1, o), miter(2, o), at('C', REACHES.C.len, o)];

/** The jazz club's stair down to its cellar: [x0, z0, x1, z1], the foot west, the head east. Its south side runs in under the club's wall, so no lip of floor is left to walk along. */
export const CELLAR_STAIR = [35.4, 303.3, 44.2, 305.82];
/** How much level ground its foot has. */
export const CELLAR_LANDING = 2.4;
/**
 * Rooms in the walls, from `u` [from, to], `deep` into the bank. `door` is the way in and
 * `tail` a back stair up to the street: [from u, to u, its length], the room's second way out.
 * Only the fronts, the stage and the stairs are built from here: the rooms behind are laid out in
 * downtown-riverrooms-plan.mjs, or for `front` by the bank's builder. `door` names the bays with a way in, `blind` a shuttered one. `well` is a stair up into the
 * building over it, in a slot behind the back wall: map meters, its foot at the west end.
 */
export const ROOMS = [
  { r: 'A', bank: 'n', u: [32, 48], deep: 9, name: 'River restaurant', wall: '#a8745a', accent: '#8a3b2c', canvas: '#b5402f', sign: 'fork', tables: '#d9a32f' },
  { r: 'A', bank: 'n', u: [51, 61], deep: 9, name: 'Taqueria', wall: '#d0a24e', accent: '#2f7f86', canvas: '#2f7f86', sign: 'taco', tables: '#c94f36' },
  { r: 'A', bank: 'n', u: [66, 81], deep: 10.5, name: 'Wine cellar', wall: '#8f8474', accent: '#5c2a3a', sign: 'wine', tail: [72, 75, 9] },
  { r: 'A', bank: 'n', u: [84, 93], deep: 8, name: 'Souvenir shop', wall: '#b9a88a', accent: '#a8583a', canvas: '#d9a32f', sign: 'bag' },
  { r: 'A', bank: 'n', u: [97, 107], deep: 8, name: 'Guitar shop', wall: '#7d5a48', accent: '#3b2a22', sign: 'guitar' },
  { r: 'A', bank: 's', u: [22, 40], deep: 11, name: 'Jazz cellar', wall: '#5a4a5c', accent: '#7a3f8a', sign: 'sax', tables: '#7a3f8a', well: CELLAR_STAIR },
  { r: 'A', bank: 's', u: [44, 58], deep: 9, name: 'Taproom', wall: '#8a5f4a', accent: '#2f4a3b', canvas: '#2f4a3b', sign: 'mug', tables: '#2f6b4a' },
  { r: 'A', bank: 's', u: [76, 84], deep: 7, name: 'Ice cream parlor', wall: '#d8c6b4', accent: '#c8708a', canvas: '#d98aa0', sign: 'scoop', tables: '#e6a0b4' },
  { r: 'A', bank: 's', u: [88, 97], deep: 7, name: 'Candy shop', wall: '#b7c2b4', accent: '#a8382c', canvas: '#c0392b', sign: 'candy' },
  { r: 'B', bank: 'n', u: [6, 15], deep: 7, name: 'Flower shop', wall: '#a9ad92', accent: '#4f7a4a', canvas: '#4f7a4a', sign: 'candy', plants: true },
  { r: 'B', bank: 'n', u: [66, 75], deep: 7, name: 'Boat tickets', wall: '#8fa3a8', accent: '#2f6f9a', canvas: '#2f6f9a', sign: 'boat' },
  { r: 'B', bank: 's', u: [5, 18], deep: 9, name: 'Karaoke den', wall: '#4d4660', accent: '#c2389a', sign: 'mic' },
  { r: 'B', bank: 's', u: [29, 51], deep: 9, name: 'River stage', wall: '#b9a88a', accent: '#8a3b2c', stage: true },
  { r: 'B', bank: 's', u: [57, 72], deep: 9, name: 'Steakhouse', wall: '#7a4a3a', accent: '#2a1f1b', canvas: '#6d2f22', sign: 'fork', tables: '#8f2f2f' },
  { r: 'C', bank: 'n', u: [8, 20], deep: 5, name: 'Oyster bar', wall: '#a3b3b0', accent: '#2f5c6b', canvas: '#2f5c6b', sign: 'fish', tables: '#3f8fa8' },
  { r: 'C', bank: 'n', u: [27, 36], deep: 5, name: 'Hat shop', wall: '#c2a578', accent: '#5b3a28', canvas: '#8a5a2e', sign: 'hanger' },
  { r: 'C', bank: 'n', u: [51, 61], deep: 5, name: 'Espresso bar', wall: '#9a6a4c', accent: '#3b2a22', canvas: '#5b3a28', sign: 'coffee', tables: '#c98a3f' },
  { r: 'C', bank: 'n', u: [84, 100], deep: 5, name: 'Boathouse', wall: '#6f8a94', accent: '#e6c04a', sign: 'boat', door: [1], blind: [3] },
  { r: 'C', bank: 'n', u: [130, 144], deep: 5, name: 'Dive shop', wall: '#5c6f7c', accent: '#c8b98a', canvas: '#39506b', sign: 'mask' },
  { r: 'C', bank: 's', u: [6, 21], deep: 9, name: 'Dance hall', wall: '#8a4a4f', accent: '#d8a23f', sign: 'note', tables: '#d8703f' },
  // the bank's builder makes its inside: its back wall is broken through (scripts/downtown-bank.mjs)
  { r: 'C', bank: 's', u: [42, 52], deep: 5.9, name: 'Luggage shop', wall: '#8b6b5c', accent: '#5a2f3a', canvas: '#5a2f3a', sign: 'suitcase', front: true, door: [2] },
  { r: 'C', bank: 's', u: [76, 92], deep: 10.5, name: 'Cantina', wall: '#c98a52', accent: '#7a2f3a', canvas: '#a8382c', sign: 'wine', tables: '#3b8a5a', tail: [82, 85, 9] },
  { r: 'C', bank: 's', u: [97, 107], deep: 8, name: 'Engraver', wall: '#a59b88', accent: '#3f4f6b', canvas: '#3f4f6b', sign: 'paper' },
  { r: 'C', bank: 's', u: [131, 147], deep: 9, name: 'Cocktail cellar', wall: '#4f5a50', accent: '#b8953a', sign: 'martini', tables: '#b8953a' },
];
/** The river stage's two side doors, [from, to] across from the river's middle. */
export const STAGE_DOOR = [13.6, 15.2];
/** A front's openings along its wall: doors and windows, evenly spaced. */
export function bays(m) {
  const [a, b] = m.u, n = Math.max(2, Math.round((b - a) / 3.7)), doors = m.door ?? (n > 3 ? [1, n - 2] : [Math.floor(n / 2)]);
  return Array.from({ length: n }, (_, i) => ({ at: a + ((b - a) * (i + 0.5)) / n, top: 3, ...(doors.includes(i) ? { door: true, width: 2.1, bottom: 0 } : { width: 2.5, bottom: 0.6, blind: (m.blind ?? []).includes(i) }) }));
}
/** Stairs down the wall from the street: the landing's `u`, and which way the flight runs. */
export const STAIRS = [
  { r: 'A', bank: 'n', u: 20, way: 1 }, { r: 'A', bank: 's', u: 62, way: 1 }, { r: 'C', bank: 'n', u: 66, way: 1 },
  { r: 'C', bank: 's', u: 60, way: -1 }, { r: 'C', bank: 's', u: 152, way: 1 },
];
/** The plaza's steps down to the water: a riverside theater facing the stage. */
export const THEATER = { r: 'B', u: [22, 58], deep: 11.5, tiers: 8, flights: [[22, 24.5], [38, 42], [55.5, 58]] };
/** Streets carried over, by map x. */
export const ROAD_BRIDGES = [{ r: 'A', x: [5, 23] }, { r: 'C', x: [312, 326] }];
/** An iron footbridge at street level, a stone one at the walk's, and the floodgate's catwalk. */
export const IRON_BRIDGE = { r: 'C', u: 44, w: 3 };
export const STONE_BRIDGE = { r: 'B', u: 62, w: 2.8 };
export const FLOODGATE = { r: 'A', u: 9 };
/** Boats: three tied side by side make a way across, the rest are moored by a bank. */
export const BOATS = [
  ['river-barge', 'A', 58.5, -3.08, { paint: '#b5402f' }], ['river-barge', 'A', 58.5, 0, { paint: '#2f7f86', seat: '#b5402f' }], ['river-barge', 'A', 58.5, 3.08, { paint: '#4f7a3f' }],
  ['river-barge', 'A', 100, 3.4, { paint: '#d9a32f', trim: '#7a2f3a' }], ['river-barge', 'B', 72, -3.4, { paint: '#2f6f9a' }], ['party-barge', 'C', 92, 2.94],
  ['river-barge', 'C', 24, 3.4, { paint: '#7a3f8a' }], ['river-barge', 'C', 168, -3.4, { paint: '#b5402f' }],
];
/** Strings of lamps across the cut. */
export const LAMPS = [['A', 27], ['A', 36], ['A', 45], ['A', 54], ['A', 84], ['A', 93], ['B', 9], ['B', 17], ['B', 76], ['C', 12], ['C', 21], ['C', 30], ['C', 56], ['C', 80], ['C', 88], ['C', 97], ['C', 134], ['C', 143]];
/** The way out by water: the boat at the east tunnel. */
export const TAXI = { r: 'C', u: [163, 173], o: [-10, -1.8] };
