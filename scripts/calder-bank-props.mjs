// The Calder bank's own props (scripts/calder-bank.mjs), written through the guarded writer. None
// holds loot. Origin on the floor under the middle, front on +z.
//   atm              a cash machine a head tall: screen, keypad, slots, its safe below: eye
//   note-sorter      a banknote sorting line: feeder, reject bins, strapped notes at the end, along x: eye
//   coin-pallet      boxed coin stacked over head height and strapped, so nothing sees through: eye
//   vault-door-round the second vault's shut round door in its steel wall, back at z = 0
//
//   node scripts/calder-bank-props.mjs
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
/** A solid box by its ends. */
const b = (x0, x1, y0, y1, z0, z1, color, extra = {}) => ({
  type: 'box',
  pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)],
  size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)],
  color,
  ...extra,
});
/** Drawn only. */
const d = (...a) => ({ ...b(...a), collide: false });
/** A drawn disc or bar about its center, its axis on z. */
const disc = (x, y, z, radius, length, color, sides = 12) => ({
  type: 'cylinder',
  pos: [r3(x), r3(y - length / 2), r3(z)],
  radius,
  height: length,
  sides,
  color,
  collide: false,
  pitch: 90,
});

const atm = {
  id: 'atm',
  name: 'Cash machine',
  tags: ['store', 'office'],
  front: 0,
  colors: { body: '#6f7a80', dark: '#2f353a', top: '#3f6470', screen: '#8fb3ad', steel: '#a5abae', key: '#d6d8d5', slot: '#1d2022', stripe: '#c9a53a' },
  nodes: [
    b(-0.42, 0.42, 0.06, 1.95, -0.42, 0.24, 'body'),
    d(-0.4, 0.4, 0, 0.06, -0.4, 0.22, 'dark'),
    // the safe in its foot, a step proud, with its lock
    b(-0.4, 0.4, 0.06, 0.92, 0.24, 0.4, 'body'),
    d(-0.33, 0.33, 0.14, 0.82, 0.4, 0.412, 'steel'),
    d(0.18, 0.26, 0.44, 0.52, 0.412, 0.44, 'dark'),
    // the ledge: keypad and the notes' slot
    d(-0.42, 0.42, 0.92, 0.98, 0.22, 0.44, 'dark'),
    d(-0.14, 0.14, 0.98, 1.0, 0.28, 0.42, 'key'),
    d(-0.24, 0.24, 1.04, 1.1, 0.24, 0.262, 'slot'),
    // the screen between its cheeks, and the card slot
    d(-0.28, 0.2, 1.2, 1.56, 0.24, 0.256, 'screen'),
    d(-0.31, 0.23, 1.17, 1.2, 0.24, 0.28, 'dark'),
    d(-0.31, 0.23, 1.56, 1.59, 0.24, 0.28, 'dark'),
    d(0.28, 0.36, 1.3, 1.44, 0.24, 0.27, 'slot'),
    // its lit head
    b(-0.42, 0.42, 1.68, 1.95, 0.24, 0.36, 'top'),
    d(-0.42, 0.42, 1.64, 1.68, 0.24, 0.366, 'stripe'),
  ],
};

const noteSorter = {
  id: 'note-sorter',
  name: 'Banknote sorter',
  tags: ['office', 'industrial'],
  front: 0,
  colors: { body: '#c5c7c3', dark: '#3a4046', panel: '#8c9499', blue: '#46697d', note: '#6d9a68', band: '#efe6c8', screen: '#8fb3ad', slot: '#23272a' },
  nodes: [
    // the feeder end, tall; the line of bins; the strapping end
    b(-1.28, -0.5, 0.08, 1.75, -0.48, 0.36, 'body'),
    b(-0.5, 0.72, 0.08, 1.72, -0.48, 0.24, 'panel'),
    b(0.72, 1.28, 0.08, 1.7, -0.48, 0.3, 'body'),
    d(-1.24, 1.24, 0, 0.08, -0.42, 0.22, 'dark'),
    // the operator's shelf along the front
    b(-0.5, 0.72, 0.78, 0.86, 0.24, 0.48, 'dark'),
    // the feeder: hopper of notes, screen
    d(-1.18, -0.86, 0.9, 1.2, 0.36, 0.44, 'dark'),
    d(-1.14, -0.9, 1.0, 1.16, 0.44, 0.452, 'note'),
    d(-0.8, -0.56, 1.24, 1.5, 0.36, 0.375, 'screen'),
    d(-1.281, -0.499, 0.4, 0.52, -0.3, 0.365, 'blue'),
    // four sorting pockets, notes standing in three
    ...[-0.34, -0.04, 0.26, 0.56].flatMap((x, i) => [
      d(x - 0.12, x + 0.12, 0.96, 1.36, 0.24, 0.252, 'slot'),
      ...(i === 2 ? [] : [d(x - 0.09, x + 0.09, 0.96, 1.08 + i * 0.05, 0.25, 0.262, 'note')]),
    ]),
    d(-0.48, 0.7, 1.46, 1.56, 0.24, 0.256, 'blue'),
    // bricks strapped at the end
    d(0.84, 1.16, 0.88, 1.2, 0.3, 0.312, 'slot'),
    d(0.88, 1.12, 0.88, 1.06, 0.312, 0.324, 'note'),
    d(0.97, 1.03, 0.88, 1.06, 0.324, 0.33, 'band'),
  ],
};

const coinPallet = {
  id: 'coin-pallet',
  name: 'Coin on a pallet',
  tags: ['store'],
  colors: { pallet: '#a07a4e', 'wood-dark': '#7d5c38', box: '#8d7656', 'box-light': '#a18a66', strap: '#3a4046', seal: '#b08d45', seam: '#6f5c42' },
  nodes: [
    b(-0.6, 0.6, 0, 0.14, -0.5, 0.5, 'pallet'),
    ...[-0.36, 0, 0.36].map((x) => d(x - 0.14, x + 0.14, 0.03, 0.11, -0.506, 0.506, 'wood-dark')),
    b(-0.56, 0.56, 0.14, 1.88, -0.46, 0.46, 'box'),
    // courses of boxes: a lighter one, the seams between them
    d(-0.566, 0.566, 0.6, 1.02, -0.466, 0.466, 'box-light'),
    d(-0.566, 0.566, 1.46, 1.9, -0.466, 0.466, 'box-light'),
    ...[0.58, 1.02, 1.44].map((y) => d(-0.57, 0.57, y, y + 0.02, -0.47, 0.47, 'seam')),
    d(-0.01, 0.01, 0.14, 1.907, -0.472, 0.472, 'seam'),
    // strapped both ways, sealed on the front
    ...[-0.3, 0.3].map((x) => d(x - 0.03, x + 0.03, 0.14, 1.915, -0.478, 0.478, 'strap')),
    d(-0.578, 0.578, 0.14, 1.91, -0.03, 0.03, 'strap'),
    ...[-0.3, 0.3].map((x) => d(x - 0.05, x + 0.05, 1.18, 1.26, 0.478, 0.488, 'seal')),
  ],
};

const Y = 1.28;
const spoke = (a, r, w, z0, z1, color) => {
  // eight spokes as four bars through the hub, square ones only: no tilted slivers
  const along = a === 'x';
  return along ? d(-r, r, Y - w / 2, Y + w / 2, z0, z1, color) : d(-w / 2, w / 2, Y - r, Y + r, z0, z1, color);
};
const vaultDoor = {
  id: 'vault-door-round',
  name: 'Vault door, shut',
  tags: ['store', 'structure'],
  front: 0,
  colors: { steel: '#8d9296', 'steel-light': '#a9aeb0', dark: '#4a4f54', brass: '#c8a24b', black: '#2b2f33' },
  nodes: [
    // the steel wall it's set in
    b(-1.35, 1.35, 0, 2.75, 0, 0.16, 'steel'),
    d(-1.35, 1.35, 0, 0.1, 0.16, 0.2, 'dark'),
    ...[-1.24, 1.24].flatMap((x) => [0.35, 1.0, 1.65, 2.3].map((y) => d(x - 0.045, x + 0.045, y - 0.045, y + 0.045, 0.16, 0.18, 'dark'))),
    // what a body meets: the door's bulk
    b(-0.85, 0.85, 0.43, 2.13, 0.16, 0.42, 'steel', { invisible: true }),
    // ring, door, its stepped face
    disc(0, Y, 0.2, 1.14, 0.12, 'dark', 16),
    disc(0, Y, 0.29, 1.02, 0.2, 'steel-light', 16),
    disc(0, Y, 0.4, 0.78, 0.06, 'steel', 16),
    // bolts round the rim
    ...Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + Math.PI / 8).map((t) => disc(Math.cos(t) * 0.9, Y + Math.sin(t) * 0.9, 0.4, 0.05, 0.05, 'brass', 6)),
    // the wheel, and the two dials over it
    spoke('x', 0.4, 0.05, 0.47, 0.51, 'brass'),
    spoke('y', 0.4, 0.05, 0.472, 0.512, 'brass'),
    disc(0, Y, 0.49, 0.12, 0.13, 'brass', 8),
    ...[[-0.4, 0], [0.4, 0], [0, -0.4], [0, 0.4]].map(([x, y]) => disc(x, Y + y, 0.5, 0.055, 0.08, 'black', 8)),
    ...[-0.24, 0.24].map((x) => disc(x, Y + 0.5, 0.45, 0.08, 0.05, 'black', 8)),
    // the hinge: a heavy post and two arms
    b(0.98, 1.2, 0.5, 2.06, 0.16, 0.44, 'dark'),
    ...[0.78, 1.62].map((y) => d(0.5, 1.22, y, y + 0.16, 0.42, 0.47, 'dark')),
  ],
};

const all = [atm, noteSorter, coinPallet, vaultDoor];
await writePrefabs(all.map(({ id, name, tags, colors, front, nodes }) => ({ formatVersion: 3, id, name, tags, ...(front === undefined ? {} : { front }), colors, nodes })), { by: import.meta.url });
console.log(all.map((p) => `${p.id} ${p.nodes.length}`).join(', '));
