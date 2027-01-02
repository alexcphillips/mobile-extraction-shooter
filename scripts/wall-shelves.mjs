// The shop wall shelves, one frame and its goods by trade, so you can tell across the room what a
// shop sells (the user's note on Downtown; docs/props.md → Store shelves by trade). Writes:
//   retail-wall-shelf     homeware: pots, lidded boxes, towels, lamps (its `body` recolors the frame)
//   hunting-wall-shelf    the gunsmith's: long cases, decoy ducks, paper targets, boots
//   surplus-wall-shelf    jerry cans, rolled bedding, folded fatigues, packs
//   clothes-wall-shelf    shoes, folded knitwear, handbags, hat boxes
//   grocery-wall-shelf    water, cereal, cans, jars
//   camera-wall-shelf     boxed cameras, tripods, film
//   toy-wall-shelf        bears, balls, blocks, boxed cars
// All 3 × 2.2 × 0.5 m, back at -z, origin on the floor under the middle; the frame and its shelves
// collide, the goods are drawn and hold no loot.
//
//   node scripts/wall-shelves.mjs [--dry-run]
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const r3 = (n) => Math.round(n * 1000) / 1000;
const b = (x0, x1, y0, y1, z0, z1, color, more = {}) => ({ type: 'box', pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)], size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)], color, ...more });
const at = (x, y, z, w, h, d, color, more = {}) => b(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, color, { collide: false, ...more });
const cyl = (x, y, z, radius, height, color, more = {}) => ({ type: 'cylinder', pos: [r3(x), r3(y), r3(z)], radius, height: r3(height), sides: 10, color, collide: false, ...more });
const lieZ = (x, yc, z, radius, length, color, more) => cyl(x, yc - length / 2, z, radius, length, color, { pitch: 90, ...more });
/** n places across the shelf, in its two bays. */
const across = (n) => Array.from({ length: n }, (_, i) => { const half = Math.ceil(n / 2), left = i < half, k = left ? i : i - half, m = left ? half : n - half; return r3((left ? -1.41 : 0.05) + (1.36 * (k + 0.5)) / m); });
const pick = (list, i) => list[i % list.length];

const LEVELS = [0.16, 0.655, 1.115, 1.575];
function frame() {
  const n = [b(-1.5, 1.5, 0, 0.16, -0.25, 0.25, 'edge'), b(-1.5, 1.5, 0.16, 2.0, -0.25, -0.2, 'back'), b(-1.5, 1.5, 1.98, 2.16, -0.2, 0.25, 'body'), at(0, 2.16, 0, 3.04, 0.04, 0.52, 'edge'), at(0, 1.965, 0.14, 2.86, 0.015, 0.06, 'lit'), at(0, 2.03, 0.254, 2.7, 0.08, 0.008, 'edge')];
  for (const x of [-1.475, 1.475]) n.push(b(x - 0.025, x + 0.025, 0.16, 1.98, -0.2, 0.24, 'body'));
  n.push(at(0, 0.16, -0.02, 0.03, 1.82, 0.36, 'body'));
  for (const y of LEVELS.slice(1)) n.push(b(-1.45, 1.45, y - 0.035, y, -0.2, 0.22, 'body'), at(0, y - 0.045, 0.224, 2.9, 0.05, 0.008, 'edge'));
  return n;
}
const FRAME = { body: '#b3aea3', back: '#8f8a80', edge: '#55524d', lit: '#f4ecd8' };
const prefabs = [];
const shelf = (id, name, colors, levels) => prefabs.push({ formatVersion: 3, id, name, tags: ['store'], front: 0, colors: { ...FRAME, ...colors }, nodes: [...frame(), ...levels.flatMap((fill, k) => fill(LEVELS[k] + 0.001))] });

/** A pair of boots side by side, toes to the front. */
const boots = (x, y, tall = 0.24) => [-0.06, 0.06].flatMap((o) => [at(x + o, y + 0.004, -0.03, 0.09, tall, 0.12, 'boot', { top: [0.095, 0.13] }), at(x + o, y + 0.015, 0.06, 0.088, 0.085, 0.16, 'boot', { top: [0.07, 0.13] }), at(x + o, y - 0.001, 0.02, 0.095, 0.021, 0.252, 'sole')]);
/** A pile of folded cloth. */
const folded = (x, y, color, count, w = 0.3, h = 0.045) => Array.from({ length: count }, (_, i) => at(x + (i % 2 ? 0.008 : -0.005), y + i * (h + 0.002), 0.02, w, h, 0.27, pick(color, i), { bulge: [0.008, 0.008, 0, 0, 0, 0.014] }));
const lidded = (x, y, w, h, color, lid) => [at(x, y, 0.02, w, h * 0.78, 0.26, color), at(x, y + h * 0.72, 0.02, w + 0.02, h * 0.28, 0.28, lid)];

shelf('retail-wall-shelf', 'Wall shelf of homeware', { 'goods-a': '#9a5a3c', 'goods-b': '#4b6880', 'goods-c': '#d8cfb8', 'goods-d': '#6b7f5a', brass: '#b08d45', shade: '#e6dcc2' }, [
  (y) => across(6).flatMap((x, i) => lidded(x, y, 0.38, i % 2 ? 0.3 : 0.24, pick(['goods-b', 'goods-c', 'goods-a'], i), pick(['goods-c', 'goods-a', 'goods-c'], i))),
  (y) => across(8).flatMap((x, i) => folded(x, y, [pick(['goods-c', 'goods-b', 'goods-d', 'goods-a'], i)], 3 + (i % 3), 0.28, 0.06)),
  (y) => across(8).flatMap((x, i) => (i % 2 ? Array.from({ length: 4 }, (_, k) => cyl(x, y + k * 0.032, 0.03, 0.07, 0.05, pick(['goods-c', 'goods-d'], i >> 1), { radiusTop: 0.125, sides: 12 })) : [cyl(x, y, 0.02, 0.06, 0.14, pick(['goods-a', 'goods-b'], i >> 1), { radiusTop: 0.11 }), cyl(x, y + 0.14, 0.02, 0.11, 0.1, pick(['goods-a', 'goods-b'], i >> 1), { radiusTop: 0.045 }), cyl(x, y + 0.24, 0.02, 0.045, 0.05, pick(['goods-a', 'goods-b'], i >> 1), { radiusTop: 0.06 })])),
  (y) => across(6).flatMap((x, i) => (i % 2 ? [cyl(x, y, 0.02, 0.15, 0.1, 'goods-d', { radiusTop: 0.17 }), cyl(x, y + 0.1, 0.02, 0.175, 0.025, 'goods-c'), cyl(x, y + 0.125, 0.02, 0.022, 0.035, 'brass')] : [cyl(x, y, 0.02, 0.07, 0.02, 'brass'), cyl(x, y + 0.02, 0.02, 0.013, 0.16, 'brass'), cyl(x, y + 0.16, 0.02, 0.13, 0.17, 'shade', { radiusTop: 0.08, sides: 12 })])),
]);

shelf('hunting-wall-shelf', 'Gunsmith’s wall shelf', { body: '#8a6f54', back: '#6a543f', edge: '#3b332b', case: '#2f3438', 'case-b': '#57603f', latch: '#a4abaf', drake: '#3f6a4c', duck: '#8a7458', 'duck-light': '#cfc4ac', bill: '#c9a13c', paper: '#ece4cf', ring: '#24272a', bull: '#b5382f', boot: '#6b4a2e', sole: '#25211d' }, [
  (y) => [-0.73, 0.73].flatMap((x, i) => [0, 1, 2].flatMap((k) => { const c = (i + k) % 2 ? 'case' : 'case-b', h = y + k * 0.125; return [at(x, h, 0.02, 1.2 - k * 0.04, 0.115, 0.34, c), at(x, h + 0.053, 0.02, 1.215 - k * 0.04, 0.012, 0.35, 'edge'), at(x, h + 0.035, 0.205, 0.18, 0.03, 0.03, 'latch'), ...[-0.4, 0.4].map((o) => at(x + o, h + 0.03, 0.196, 0.05, 0.05, 0.014, 'latch'))]; })),
  (y) => across(6).flatMap((x, i) => { const head = i % 2 ? 'duck' : 'drake'; return [at(x, y, 0.02, 0.32, 0.12, 0.16, i % 2 ? 'duck' : 'duck-light', { top: [0.24, 0.08] }), at(x - 0.15, y + 0.06, 0.02, 0.12, 0.05, 0.07, 'duck', { lean: [-0.03, 0], top: [0.08, 0.03] }), at(x + 0.1, y + 0.1, 0.02, 0.06, 0.1, 0.06, head), at(x + 0.12, y + 0.18, 0.02, 0.1, 0.075, 0.08, head, { top: [0.07, 0.05] }), at(x + 0.19, y + 0.195, 0.02, 0.06, 0.025, 0.045, 'bill')]; }),
  // a gap at the right end, where a loot spot can stand
  (y) => [...across(6).slice(0, 3), 0.24, 0.61].flatMap((x) => [at(x, y, -0.05, 0.36, 0.39, 0.012, 'paper'), ...[[0.15, 'ring'], [0.115, 'paper'], [0.08, 'ring'], [0.04, 'bull']].map(([r, c], k) => lieZ(x, y + 0.2, -0.042 + k * 0.004, r, 0.004, c, { sides: 16 }))]),
  (y) => across(6).flatMap((x) => boots(x, y, 0.27)),
]);

shelf('surplus-wall-shelf', 'Army surplus wall shelf', { body: '#77766a', back: '#5c5c50', edge: '#36382f', olive: '#55603a', 'olive-dark': '#3f4a2d', tan: '#a8946a', strap: '#2f3226', steel: '#8b9094', boot: '#332b25', sole: '#1d1b19' }, [
  (y) => across(6).flatMap((x, i) => (i % 3 === 2 ? boots(x, y, 0.28) : [at(x, y, 0.02, 0.34, 0.36, 0.17, 'olive', { top: [0.33, 0.16] }), { ...at(x, y + 0.16, 0.109, 0.38, 0.018, 0.008, 'olive-dark'), roll: 42 }, { ...at(x, y + 0.16, 0.109, 0.38, 0.018, 0.008, 'olive-dark'), roll: -42 }, at(x - 0.04, y + 0.4, 0.02, 0.2, 0.022, 0.1, 'olive-dark'), ...[-0.13, -0.04, 0.05].map((o) => at(x + o, y + 0.36, 0.02, 0.022, 0.045, 0.1, 'olive-dark')), at(x + 0.13, y + 0.36, 0.02, 0.06, 0.04, 0.07, 'steel')])),
  (y) => across(8).flatMap((x, i) => [lieZ(x, y + 0.145, 0.01, 0.145, 0.36, i % 3 ? 'olive' : 'tan', { sides: 12 }), lieZ(x, y + 0.145, 0.194, 0.085, 0.01, 'olive-dark', { sides: 12 }), lieZ(x, y + 0.145, 0.08, 0.149, 0.03, 'strap', { sides: 12 })]),
  (y) => across(8).flatMap((x, i) => folded(x, y, i % 3 === 1 ? ['tan'] : ['olive', 'olive-dark'], 4 + (i % 3), 0.29, 0.05)),
  (y) => across(6).flatMap((x, i) => { const c = i % 3 === 1 ? 'tan' : 'olive'; return [at(x, y, -0.02, 0.3, 0.3, 0.2, c, { top: [0.25, 0.16] }), at(x, y + 0.27, -0.02, 0.29, 0.07, 0.22, 'olive-dark', { top: [0.22, 0.14] }), at(x, y + 0.03, 0.1, 0.22, 0.14, 0.07, c, { top: [0.2, 0.05] }), ...[-0.08, 0.08].map((o) => at(x + o, y + 0.05, 0.13, 0.025, 0.24, 0.02, 'strap', { lean: [0, -0.05] }))]; }),
]);

shelf('clothes-wall-shelf', 'Wall shelf of clothes', { body: '#7a5f48', back: '#9a8468', edge: '#4a382b', knit: '#7c3f48', 'knit-b': '#3f566e', cream: '#dcd2bd', moss: '#62704f', hide: '#8a5a38', brass: '#b9974c', boot: '#3a2a22', sole: '#1f1a17', ribbon: '#2f3a46' }, [
  (y) => across(8).flatMap((x, i) => (i % 2 ? lidded(x, y, 0.3, 0.13, 'cream', 'ribbon').concat(lidded(x, y + 0.135, 0.3, 0.13, 'cream', i % 4 === 1 ? 'knit' : 'ribbon')) : boots(x, y, i % 4 ? 0.1 : 0.3))),
  (y) => across(8).flatMap((x, i) => folded(x, y, [pick(['knit', 'cream', 'knit-b', 'moss'], i)], 3 + ((i * 2) % 3), 0.29, 0.07)),
  (y) => across(8).flatMap((x, i) => folded(x, y, [pick(['knit-b', 'moss', 'cream', 'knit'], i), 'cream'], 4 + (i % 3), 0.29, 0.05)),
  (y) => across(6).flatMap((x, i) => (i % 2 ? [cyl(x, y, 0.01, 0.17, 0.17, 'cream', { sides: 14 }), cyl(x, y + 0.16, 0.01, 0.18, 0.05, 'ribbon', { sides: 14 }), cyl(x, y + 0.07, 0.01, 0.173, 0.025, 'ribbon', { sides: 14 })] : [at(x, y, 0.02, 0.3, 0.19, 0.13, pick(['hide', 'knit'], i >> 1), { top: [0.24, 0.08] }), at(x, y + 0.1, 0.07, 0.27, 0.1, 0.04, 'hide', { top: [0.22, 0.02], lean: [0, -0.02] }), at(x, y + 0.11, 0.092, 0.04, 0.03, 0.015, 'brass'), ...[-0.07, 0.07].map((o) => at(x + o, y + 0.18, 0.02, 0.016, 0.11, 0.016, 'hide', { lean: [-o * 0.35, 0] })), at(x, y + 0.285, 0.02, 0.1, 0.016, 0.016, 'hide')])),
]);

shelf('grocery-wall-shelf', 'Grocery wall shelf', { body: '#c9ccc6', back: '#a8ada8', edge: '#3f6a52', water: '#a9cfdc', cap: '#3a6f9a', wrap: '#e7ecec', red: '#b5402f', gold: '#d6a23a', green: '#4f7f4a', blue: '#3a5f8f', cream: '#ece3cc', tin: '#a9b0b4', jam: '#8a2f3a' }, [
  (y) => across(4).flatMap((x) => [-0.18, 0, 0.18].flatMap((o) => [cyl(x + o, y, 0.03, 0.08, 0.27, 'water', { sides: 8 }), cyl(x + o, y + 0.27, 0.03, 0.08, 0.06, 'water', { radiusTop: 0.03, sides: 8 }), cyl(x + o, y + 0.33, 0.03, 0.032, 0.03, 'cap', { sides: 8 })]).concat([at(x, y + 0.09, 0.03, 0.55, 0.1, 0.17, 'wrap')])),
  (y) => across(12).flatMap((x, i) => { const c = pick(['red', 'gold', 'blue', 'green'], i >> 1); return [at(x, y, 0.06, 0.19, 0.33, 0.08, c), at(x, y + 0.17, 0.102, 0.15, 0.1, 0.006, 'cream'), lieZ(x, y + 0.09, 0.103, 0.05, 0.008, pick(['gold', 'cream', 'gold', 'cream'], i >> 1))]; }),
  (y) => across(14).flatMap((x, i) => [0, 1].flatMap((k) => (k && i % 5 === 3 ? [] : [cyl(x, y + k * 0.15, 0.08, 0.062, 0.148, 'tin', { sides: 8 }), cyl(x, y + k * 0.15 + 0.022, 0.08, 0.065, 0.1, pick(['red', 'green', 'gold', 'blue'], i >> 1), { sides: 8 })]))),
  (y) => across(12).flatMap((x, i) => [cyl(x, y, 0.06, 0.075, 0.17, pick(['jam', 'gold', 'green'], i >> 1), { sides: 8 }), cyl(x, y + 0.17, 0.06, 0.077, 0.03, pick(['cream', 'red', 'tin'], i >> 1), { sides: 8 }), at(x, y + 0.05, 0.132, 0.08, 0.07, 0.008, 'cream')]),
]);

const boxed = (x, y, c) => [at(x, y, 0.02, 0.26, 0.2, 0.22, 'box'), at(x, y + 0.14, 0.02, 0.265, 0.062, 0.225, c), at(x, y + 0.025, 0.132, 0.15, 0.085, 0.006, 'body-black'), lieZ(x, y + 0.067, 0.137, 0.036, 0.008, 'ring', { sides: 12 }), lieZ(x, y + 0.067, 0.142, 0.024, 0.006, 'lens', { sides: 12 })];
shelf('camera-wall-shelf', 'Camera shop wall shelf', { body: '#62686e', back: '#474c52', edge: '#2b2e32', box: '#e3e1da', 'band-a': '#c9922f', 'band-b': '#3f6f9a', 'body-black': '#24272a', ring: '#8f969a', lens: '#4a6a8a', leg: '#3a3e43', film: '#d3a83a', canvas: '#6a6450' }, [
  (y) => across(6).flatMap((x, i) => (i % 2 ? [at(x, y, 0.02, 0.36, 0.24, 0.24, 'canvas', { top: [0.33, 0.2] }), at(x, y + 0.13, 0.06, 0.37, 0.12, 0.19, 'body-black', { top: [0.33, 0.14] }), at(x, y + 0.04, 0.145, 0.24, 0.09, 0.03, 'canvas')] : [-0.1, 0.02, 0.14].flatMap((o) => [at(x + o, y, 0.0, 0.05, 0.36, 0.05, 'leg', { top: [0.07, 0.07] }), at(x + o, y + 0.36, 0.0, 0.05, 0.05, 0.08, 'ring')]))),
  (y) => across(8).flatMap((x, i) => [...boxed(x, y, i % 3 ? 'band-a' : 'band-b'), ...(i % 4 === 1 ? [] : boxed(x, y + 0.204, i % 3 ? 'band-a' : 'band-b'))]),
  (y) => across(8).flatMap((x, i) => boxed(x, y, i % 3 === 1 ? 'band-a' : 'band-b')),
  (y) => across(12).flatMap((x, i) => [0, 1, 2].slice(0, 2 + (i % 2)).map((k) => at(x, y + k * 0.072, 0.05, 0.17, 0.07, 0.16, pick(['film', 'box', 'band-b'], i + k)))),
]);

shelf('toy-wall-shelf', 'Toy wall shelf', { body: '#d9d2c0', back: '#a9bcc4', edge: '#a8483a', fur: '#9a6f48', 'fur-light': '#c9a77c', dark: '#2a2320', red: '#b8423a', blue: '#3f6f9f', gold: '#d9a93a', green: '#5a8a56', cream: '#ece3cc', wheel: '#26282b' }, [
  (y) => across(6).flatMap((x, i) => [cyl(x, y, 0.02, 0.07, 0.05, pick(['red', 'gold', 'blue'], i), { radiusTop: 0.15, sides: 12 }), cyl(x, y + 0.05, 0.02, 0.15, 0.05, pick(['red', 'gold', 'blue'], i), { radiusTop: 0.17, sides: 12 }), cyl(x, y + 0.1, 0.02, 0.172, 0.05, 'cream', { sides: 12 }), cyl(x, y + 0.15, 0.02, 0.17, 0.05, pick(['red', 'gold', 'blue'], i), { radiusTop: 0.15, sides: 12 }), cyl(x, y + 0.2, 0.02, 0.15, 0.05, pick(['red', 'gold', 'blue'], i), { radiusTop: 0.07, sides: 12 })]),
  (y) => across(6).flatMap((x, i) => { const c = pick(['red', 'blue', 'green'], i); return [at(x, y, 0.0, 0.38, 0.2, 0.22, 'cream'), at(x, y - 0.001, 0.0, 0.386, 0.041, 0.226, c), at(x, y + 0.08, 0.113, 0.22, 0.045, 0.006, c), at(x - 0.01, y + 0.12, 0.113, 0.11, 0.035, 0.006, c), ...[-0.07, 0.07].map((o) => lieZ(x + o, y + 0.075, 0.117, 0.022, 0.006, 'wheel', { sides: 8 }))]; }),
  (y) => across(6).flatMap((x, i) => { const f = i % 2 ? 'fur-light' : 'fur'; return [at(x, y, 0.02, 0.17, 0.17, 0.13, f, { top: [0.12, 0.1] }), at(x, y + 0.16, 0.025, 0.15, 0.13, 0.12, f, { top: [0.12, 0.09] }), at(x, y + 0.175, 0.095, 0.06, 0.05, 0.04, 'fur-light'), at(x, y + 0.205, 0.117, 0.022, 0.018, 0.008, 'dark'), ...[-0.06, 0.06].flatMap((o) => [at(x + o, y + 0.265, 0.01, 0.05, 0.05, 0.03, f), at(x + o * 1.2, y, 0.12, 0.065, 0.065, 0.12, f), at(x + o * 1.7, y + 0.06, 0.03, 0.045, 0.1, 0.06, f), at(x + o * 0.5, y + 0.235, 0.088, 0.014, 0.014, 0.006, 'dark')])]; }),
  (y) => across(6).flatMap((x, i) => [[-0.09, 0], [0.07, 0], [-0.01, 1]].map(([o, k], j) => at(x + o, y + k * 0.142, 0.03, 0.14, 0.14, 0.14, pick(['red', 'blue', 'gold', 'green'], i + j), { yaw: (i * 37 + j * 50) % 30 - 15 }))),
]);

const files = await writePrefabs(prefabs, { by: import.meta.url, replace: true, dryRun: process.argv.includes('--dry-run') });
console.log(files.length, 'prefabs');
