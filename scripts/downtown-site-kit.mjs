// The pieces Downtown's construction site needed (docs/features/maps/downtown.md), written into
// content/prefabs: what stands on a concrete frame while it goes up, a mixer truck, a wheel wash, the
// materials hoist with its car stopped at the third deck, and the bay of deck that fell. None holds loot.
//
//   node scripts/downtown-site-kit.mjs [--dry-run]
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, colors, nodes, tags = ['construction']) => prefabs.push({ formatVersion: 3, id, name, tags, front: 0, colors, nodes });
const cyl = (x, y, z, radius, height, color, more = {}) => ({ type: 'cylinder', pos: [x, y, z], radius, height, sides: 10, color, ...more });
const flat = { collide: false };
const pallet = (w, d) => [-w / 2, -0.06, w / 2 - 0.12].map((x) => box(x, -d / 2, x + 0.12, d / 2, 0, 0.1, 'timber')).concat(box(-w / 2, -d / 2, w / 2, d / 2, 0.1, 0.14, 'timber'));

// A pallet of concrete blocks, strapped: 1.2 by 1 m, over a standing eye.
{
  const n = [...pallet(1.2, 1), box(-0.57, -0.47, 0.57, 0.47, 0.14, 1.72, 'block')];
  for (let k = 1; k < 7; k++) n.push(drawn(-0.576, -0.476, 0.576, 0.476, 0.14 + k * 0.226 - 0.008, 0.14 + k * 0.226 + 0.008, 'joint'));
  n.push(box(-0.57, -0.47, 0.19, 0.1, 1.72, 1.94, 'block'));
  for (const x of [-0.3, 0.3]) n.push(drawn(x - 0.02, -0.482, x + 0.02, 0.482, 0.14, 1.725, 'strap'));
  add('block-pallet', 'Concrete blocks on a pallet', { timber: '#8a6a45', block: '#a19d94', joint: '#7f7b73', strap: '#3b4a58' }, n);
}
// Sheets of glass leaning on both sides of a timber frame, 2.4 by 1.2 m, boarded through the middle.
{
  const n = [box(-1.2, -0.6, 1.2, 0.6, 0.08, 0.2, 'timber'), ...[-1.1, 0.95].map((x) => box(x, -0.6, x + 0.15, 0.6, 0, 0.08, 'timber')), box(-1.05, -0.05, 1.05, 0.05, 0.2, 2.1, 'board')];
  for (const s of [-1, 1]) {
    n.push(box(-1.1, s > 0 ? 0.05 : -0.4, 1.1, s > 0 ? 0.4 : -0.05, 0.2, 0.55, 'timber'));
    for (const k of [0, 1, 2]) n.push(along([0, 0.22, s * (0.5 - k * 0.07)], [0, 1.95, s * (0.2 - k * 0.05)], 2.1 - k * 0.06, 0.02, k === 1 ? 'edge' : 'glass', flat));
  }
  for (const x of [-1.15, 1.05]) n.push(box(x, -0.14, x + 0.1, 0.14, 0.2, 2.2, 'timber'));
  n.push(drawn(-1.15, -0.1, 1.15, 0.1, 2.1, 2.18, 'timber'));
  add('glass-stillage', 'Glass on its frame', { timber: '#9a7448', board: '#b08a58', glass: '#9fc0c6', edge: '#6f9a97' }, n);
}
// Lengths of galvanized duct stacked on bearers, 3 by 1.2 m.
{
  const n = [-1.1, 0.95].map((x) => box(x, -0.6, x + 0.15, 0.6, 0, 0.12, 'timber'));
  for (const [x0, x1, y0, y1, z0, z1] of [[-1.5, 1.5, 0.12, 0.92, -0.6, 0.02], [-1.5, 1.5, 0.12, 0.92, 0.06, 0.6], [-1.3, 1.2, 0.92, 1.66, -0.42, 0.42]]) {
    n.push(box(x0, z0, x1, z1, y0, y1, 'duct'), drawn(x0 - 0.006, z0 + 0.06, x0, z1 - 0.06, y0 + 0.06, y1 - 0.06, 'dark'), drawn(x1, z0 + 0.06, x1 + 0.006, z1 - 0.06, y0 + 0.06, y1 - 0.06, 'dark'));
    for (const t of [0.25, 0.5, 0.75]) { const x = x0 + (x1 - x0) * t; n.push(drawn(x - 0.025, z0 - 0.012, x + 0.025, z1 + 0.012, y0 + 0.01, y1 + 0.012, 'seam')); }
  }
  add('duct-stack', 'Stacked ducts', { timber: '#8a6a45', duct: '#a9b0b2', seam: '#8a9295', dark: '#2c3033' }, n);
}
// Four steel props under a timber beam, holding up fresh concrete 2.9 m over the floor.
{
  const n = [drawn(-1.5, -0.09, 1.5, 0.09, 2.7, 2.89, 'timber')];
  for (const x of [-1.3, -0.43, 0.43, 1.3]) n.push(box(x - 0.045, -0.045, x + 0.045, 0.045, 0, 2.7, 'steel'), drawn(x - 0.1, -0.1, x + 0.1, 0.1, 0, 0.015, 'rust'), drawn(x - 0.1, -0.1, x + 0.1, 0.1, 2.68, 2.7, 'rust'), drawn(x - 0.065, -0.065, x + 0.065, 0.065, 1.4, 1.56, 'rust'));
  n.push(box(-1.3, -0.02, 1.3, 0.02, 0.95, 1, 'steel'));
  add('slab-props', 'Steel props under a slab', { steel: '#b5573a', rust: '#7d3d2b', timber: '#c09a5c' }, n);
}
// A column's plywood form, clamped and braced, its bars standing out of the top.
{
  const n = [box(-0.34, -0.34, 0.34, 0.34, 0, 2.5, 'ply')];
  for (const y of [0.3, 0.9, 1.5, 2.1]) n.push(box(-0.4, -0.4, 0.4, 0.4, y, y + 0.09, 'steel', flat));
  for (const x of [-0.22, 0, 0.22]) for (const z of [-0.22, 0.22]) n.push(drawn(x - 0.018, z - 0.018, x + 0.018, z + 0.018, 2.5, 3.1 + (x + z) * 0.3, 'bar'));
  n.push(drawn(-0.24, -0.24, 0.24, 0.24, 2.85, 2.88, 'bar'));
  add('column-form', 'Column form', { ply: '#b58f58', steel: '#5f6a72', bar: '#7a4a32' }, n);
}
// Plasterboard flat on bearers, 2.4 by 1.2 m, waist high.
{
  const n = [-1, -0.06, 0.88].map((x) => box(x, -0.6, x + 0.12, 0.6, 0, 0.1, 'timber'));
  n.push(box(-1.2, -0.6, 1.2, 0.6, 0.1, 0.94, 'board'));
  for (let k = 1; k < 5; k++) n.push(drawn(-1.206, -0.606, 1.206, 0.606, 0.1 + k * 0.168, 0.11 + k * 0.168, 'edge'));
  n.push(drawn(-1.15, -0.2, 0.2, 0.58, 0.94, 0.962, 'wrap'));
  add('board-stack', 'Plasterboard stack', { timber: '#8a6a45', board: '#c9c6ba', edge: '#9a968a', wrap: '#8fa3a8' }, n);
}
// Welded steel mats laid flat, 4.8 by 2.4 m; low enough to walk over.
{
  const n = [box(-2.4, -1.2, 2.4, 1.2, 0, 0.12, 'dark')];
  for (let i = 0; i < 9; i++) n.push(drawn(-2.38 + i * 0.585, -1.19, -2.34 + i * 0.585, 1.19, 0.12, 0.15, 'bar'));
  for (let i = 0; i < 5; i++) n.push(drawn(-2.39, -1.15 + i * 0.565, 2.39, -1.11 + i * 0.565, 0.15, 0.175, 'bar'));
  add('steel-mats', 'Steel mats', { dark: '#5b4438', bar: '#8a5a3f' }, n);
}
// Rolled steel beams on bearers, 3.4 by 1 m.
{
  const n = [-1.2, 1.05].map((x) => box(x, -0.5, x + 0.15, 0.5, 0, 0.12, 'timber'));
  for (const [z, y] of [[-0.32, 0.12], [0, 0.12], [0.32, 0.12], [-0.16, 0.44], [0.16, 0.44]]) n.push(box(-1.7, z - 0.13, 1.7, z + 0.13, y, y + 0.04, 'steel'), box(-1.7, z - 0.025, 1.7, z + 0.025, y + 0.04, y + 0.26, 'web'), box(-1.7, z - 0.13, 1.7, z + 0.13, y + 0.26, y + 0.3, 'steel'));
  add('steel-beams', 'Steel beams', { timber: '#8a6a45', steel: '#8f4f3c', web: '#7a4232' }, n);
}
// A surveyor's level on its tripod.
{
  const n = [0, 120, 240].map((a) => { const r = (a * Math.PI) / 180; return along([Math.sin(r) * 0.45, 0, Math.cos(r) * 0.45], [0, 1.3, 0], 0.05, 0.05, 'leg', flat); });
  n.push(box(-0.1, -0.1, 0.1, 0.1, 0, 1.3, 'leg', { invisible: true }), box(-0.1, -0.1, 0.1, 0.1, 1.3, 1.34, 'dark'), drawn(-0.07, -0.13, 0.07, 0.13, 1.36, 1.54, 'body'), drawn(-0.04, 0.13, 0.04, 0.2, 1.41, 1.49, 'dark'), drawn(-0.09, -0.05, 0.09, 0.05, 1.34, 1.36, 'dark'));
  add('survey-level', 'Surveyor\'s level', { leg: '#c9a24a', dark: '#2f3337', body: '#4f7f5a' }, n);
}
// A footing poured, its pier boxed and barred for the building that never came: 1.8 m square.
{
  const n = [box(-0.9, -0.9, 0.9, 0.9, 0, 0.42, 'concrete'), box(-0.55, -0.55, 0.55, 0.55, 0.42, 1.85, 'ply')];
  for (const y of [0.65, 1.2, 1.65]) n.push(drawn(-0.6, -0.6, 0.6, 0.6, y, y + 0.09, 'steel'));
  for (const x of [-0.4, 0, 0.4]) for (const z of [-0.4, 0.4]) n.push(drawn(x - 0.02, z - 0.02, x + 0.02, z + 0.02, 1.85, 2.5 + (x - z) * 0.2, 'bar'));
  n.push(drawn(-0.42, -0.42, 0.42, 0.42, 2.15, 2.18, 'bar'));
  add('footing-pier', 'Footing and pier', { concrete: '#a7a39a', ply: '#b58f58', steel: '#5f6a72', bar: '#7a4a32' }, n);
}
// A concrete mixer truck, 8.4 m along x, its cab at -x.
{
  const n = [box(-4.1, -0.5, 4.1, 0.5, 0.75, 1.05, 'frame'), box(-4.2, -1.2, -2.3, 1.2, 0.55, 1.6, 'cab'), { type: 'hull', pos: [-3.25, 1.6, 0], color: 'cab', points: [-1.15, 1.15].flatMap((z) => [[-0.95, 0, z], [0.95, 0, z], [-0.65, 1.15, z * 0.94], [0.95, 1.15, z * 0.94]]) }];
  n.push(along([-4.17, 1.72, 0], [-3.95, 2.58, 0], 2, 0.03, 'glass', flat), drawn(-3.7, -1.17, -2.6, 1.17, 1.7, 2.5, 'glass'), drawn(-4.26, -1.2, -4.2, 1.2, 0.5, 0.85, 'dark'), drawn(-4.23, -0.7, -4.2, 0.7, 0.95, 1.45, 'dark'));
  for (const z of [-0.95, 0.95]) n.push(drawn(-4.24, z - 0.16, -4.2, z + 0.16, 1, 1.2, 'lamp'));
  for (const x of [-3.2, 1.2, 2.6]) for (const z of [-1, 1]) n.push({ type: 'cylinder', pos: [x, 0.35, z], radius: 0.52, height: 0.34, sides: 12, pitch: 90, color: 'dark', collide: false }, { type: 'cylinder', pos: [x, 0.335, z], radius: 0.26, height: 0.37, sides: 8, pitch: 90, color: 'hub', collide: false });
  n.push(box(-3.7, -1.15, -2.7, 1.15, 0, 0.55, 'dark', { invisible: true }), box(0.7, -1.15, 3.1, 1.15, 0, 0.75, 'dark', { invisible: true }), box(-2.3, -0.7, 0.7, 0.7, 0.4, 0.75, 'frame'));
  // the drum: an eight-sided barrel, fat in the middle, tipped up to the back
  const ring = (x, y, r) => Array.from({ length: 8 }, (_, i) => [x, y + r * Math.cos(((i + 0.5) * Math.PI) / 4), r * Math.sin(((i + 0.5) * Math.PI) / 4)]);
  const drum = (a, b, color) => n.push({ type: 'hull', pos: [0, 0, 0], color, points: [...ring(...a), ...ring(...b)] });
  drum([-1.95, 1.75, 0.55], [-0.9, 1.98, 1.18], 'drum'); drum([-0.9, 1.98, 1.18], [0.6, 2.2, 1.2], 'stripe'); drum([0.6, 2.2, 1.2], [2.8, 2.6, 0.62], 'drum');
  n.push(box(-2.3, -0.9, -1.95, 0.9, 1.05, 2.2, 'frame'), box(2.5, -0.9, 2.75, 0.9, 1.05, 2, 'frame'), along([2.7, 2.3, 0], [3.9, 0.85, 0], 0.5, 0.08, 'frame', flat), { type: 'hull', pos: [3.1, 2.7, 0], color: 'frame', points: [-1, 1].flatMap((s) => [[-0.2, 0, s * 0.2], [0.2, 0, s * 0.2], [-0.35, 0.65, s * 0.5], [0.5, 0.65, s * 0.5]]) }, box(3.4, -1.1, 4.1, 1.1, 0.5, 0.75, 'frame'));
  add('mixer-truck', 'Concrete mixer truck', { cab: '#c5c2b6', frame: '#4a5056', dark: '#24272a', hub: '#8d9296', glass: '#28343c', lamp: '#e8e0c4', drum: '#c5c2b6', stripe: '#a8482f' }, n, ['construction', 'vehicle']);
}
// A wheel wash in the gateway: a grating lorries cross, 3.6 by 6 m, spray bars along both sides.
{
  const n = [box(-1.5, -3, 1.5, 3, 0, 0.1, 'grate')];
  for (let i = 0; i < 12; i++) n.push(drawn(-1.45, -2.9 + i * 0.5, 1.45, -2.82 + i * 0.5, 0.1, 0.115, 'dark'));
  for (const s of [-1, 1]) { n.push(box(s > 0 ? 1.55 : -1.8, -3, s > 0 ? 1.8 : -1.55, 3, 0, 0.9, 'panel'), drawn(s > 0 ? 1.52 : -1.83, -3.02, s > 0 ? 1.83 : -1.52, 3.02, 0.9, 0.96, 'rim')); for (const y of [0.3, 0.6]) n.push(drawn(s > 0 ? 1.5 : -1.55, -2.9, s > 0 ? 1.55 : -1.5, 2.9, y, y + 0.05, 'pipe')); }
  add('wheel-wash', 'Wheel wash', { grate: '#6b7074', dark: '#2f3336', panel: '#5f7482', rim: '#c9a53a', pipe: '#9aa2a6' }, n);
}
// The materials hoist, its car 6.4 m up with its open side to +z: mast, ties, mesh sides and a lid. Origin
// on the ground under the car's middle; the car is 4 by 4.2 m inside, and its floor the third deck's height.
{
  const Y = 6.4, n = [box(-2, -2.1, 2, 2.1, Y - 0.25, Y, 'floor'), drawn(-2.03, -2.13, 2.03, 2.08, Y - 0.2, Y - 0.08, 'hazard'), box(-2, -2.1, 2, 2.1, Y + 2.9, Y + 2.98, 'lid')];
  for (const x of [-1.5, -0.5, 0.5, 1.5]) n.push({ type: 'prefab', prefab: 'cage-panel', pos: [x, Y, -2.07] });
  for (const s of [-1, 1]) for (const z of [-1.53, -0.53, 0.47, 1.47]) n.push({ type: 'prefab', prefab: 'cage-panel', pos: [s * 1.97, Y, z], yaw: 90 });
  for (const x of [-0.5, 0.5]) for (const z of [-3.1, -2.3]) n.push(box(x - 0.06, z - 0.06, x + 0.06, z + 0.06, 0, Y + 5, 'mast'));
  for (let i = 0; i < 10; i++) { const a = 0.2 + i * 1.1, s = i % 2 ? 1 : -1; for (const z of [-3.1, -2.3]) n.push(along([-0.5 * s, a, z], [0.5 * s, a + 1.1, z], 0.06, 0.06, 'mast', flat)); for (const x of [-0.5, 0.5]) n.push(along([x, a, -2.7 - 0.4 * s], [x, a + 1.1, -2.7 + 0.4 * s], 0.06, 0.06, 'mast', flat)); }
  n.push(box(-0.9, -3.4, 0.9, -2.14, 0, 0.15, 'base'), drawn(-0.65, -3.2, 0.65, -2.2, Y + 5, Y + 5.3, 'motor'), box(0.7, -2.9, 1.3, -2.3, 0.15, 1.5, 'motor', {}), drawn(-0.75, -2.3, 0.75, -2.1, Y + 0.3, Y + 0.5, 'motor'), drawn(-0.75, -2.3, 0.75, -2.1, Y + 2.3, Y + 2.5, 'motor'));
  add('materials-hoist', 'Materials hoist', { floor: '#6b7074', lid: '#5a6066', hazard: '#c9a53a', mast: '#c98a2e', base: '#a09c93', motor: '#3f5f74' }, n, ['construction', 'industrial']);
}
// A bay of deck that fell at one end: 4 m wide, 8.5 m long, from the ground at -z to 3.2 m at +z, on the
// rubble of what it broke. One clean slope to walk; the ragged edges and bars beside it are drawn.
{
  const [W, L, H] = [4, 8.5, 3.2], n = [{ type: 'ramp', pos: [0, 0, 0], size: [W, H, L], color: 'slab' }];
  const y = (z) => (H * (z + L / 2)) / L;
  for (const s of [-1, 1]) {
    n.push({ type: 'hull', pos: [s * (W / 2 + 0.02), 0, 0], color: 'rubble', points: [-0.02, 0.03].flatMap((x) => [[x, 0, -L / 2 + 0.9], [x, 0, L / 2 - 0.03], [x, H - 0.34, L / 2 - 0.03]]) });
    [[-3.3, 0.42, 1.1], [-1.9, 0.26, 1.3], [-0.3, 0.5, 1.5], [1.4, 0.3, 1.2], [2.9, 0.46, 1.4]].forEach(([z, w, l], i) => {
      const t = s > 0 ? z : -z * 0.94, x = s * (W / 2 + w / 2);
      n.push(along([x, y(t - l / 2) - 0.02, t - l / 2], [x, y(t + l / 2) - 0.02, t + l / 2], w, 0.24, 'slab', flat));
      if (i % 2) n.push(along([x + s * w / 2, y(t) - 0.14, t], [x + s * (w / 2 + 0.5), y(t) - 0.4, t + 0.1], 0.03, 0.03, 'bar', flat), along([x + s * w / 2, y(t) - 0.14, t - 0.25], [x + s * (w / 2 + 0.4), y(t) - 0.05, t - 0.3], 0.03, 0.03, 'bar', flat));
    });
    [[-1.4, 0.34, 0.5], [0.4, 0.5, 0.7], [1.9, 0.44, 0.9], [3.3, 0.6, 0.8]].forEach(([z, w, d], i) => n.push({ ...box(s * 2.55 - w / 2, z - d / 2, s * 2.55 + w / 2, z + d / 2, 0, 0.24 + i * 0.06, i % 2 ? 'rubble' : 'slab', flat), yaw: 17 * (i + 1) * s }));
  }
  for (const [z, x0, x1] of [[-2.1, -2, 1.1], [0.5, -0.9, 2], [2.6, -2, 2]]) n.push(along([x0, y(z) + 0.006, z], [x1, y(z + 0.3) + 0.006, z + 0.3], 0.07, 0.012, 'rubble', flat));
  add('fallen-bay', 'Fallen bay of deck', { slab: '#a7a39a', rubble: '#7f7a71', bar: '#7a4a32' }, n, ['construction', 'debris']);
}

await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
