// Downtown's street and facade prefabs (docs/features/maps/downtown.md), written into
// content/prefabs: fire escape, striped awning, picture signs, wall lantern, hotel marquee,
// rooftop pieces, bus stop, bike rack, hydrant, flagpole and the site's bare columns. None
// holds loot. Wall pieces have their origin on the wall, facing +z; the rest stand on the
// floor under their middle.
//
//   node scripts/downtown-kit.mjs [--dry-run]
import { along, box, drawn } from './mapkit/nodes.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const prefabs = [];
const add = (id, name, tags, colors, nodes, extra = {}) =>
  prefabs.push({ formatVersion: 3, id, name, tags, ...extra, colors, nodes });
const cyl = (x, y, z, radius, height, color, extra = {}) => ({ type: 'cylinder', pos: [x, y, z], radius, height, sides: 8, color, ...extra });
const deco = { collide: false };

// One storey of fire escape, 3.4 m: a grated landing, its rails and the flight up to the next.
{
  const n = [box(-2, 0.04, 2, 1.2, 0, 0.08, 'iron')];
  for (const x of [-1.96, 1.96]) n.push(box(x - 0.03, 1.12, x + 0.03, 1.18, 0.08, 1.1, 'iron'), drawn(x - 0.02, 0.05, x + 0.02, 1.12, 1.04, 1.1, 'iron'));
  n.push(drawn(-1.93, 1.13, 1.93, 1.17, 1.04, 1.1, 'iron'), drawn(-1.93, 1.13, 1.93, 1.17, 0.55, 0.59, 'iron'));
  for (let i = 1; i < 8; i++) n.push(drawn(-2 + i * 0.5 - 0.012, 1.138, -2 + i * 0.5 + 0.012, 1.162, 0.08, 1.04, 'iron'));
  for (const z of [0.5, 1]) n.push(along([-1.5, 0.12, z], [1.5, 3.42, z], 0.05, 0.16, 'iron'));
  for (let i = 0; i < 9; i++) n.push(drawn(-1.42 + i * 0.33, 0.53, -1.2 + i * 0.33, 0.97, 0.32 + i * 0.363, 0.35 + i * 0.363, 'tread'));
  for (const x of [-1.6, 1.6]) n.push(along([x, -0.7, 0.05], [x, 0, 1], 0.06, 0.06, 'iron'));
  add('fire-escape', 'Fire escape', ['street', 'structure'], { iron: '#2b2e31', tread: '#43484c' }, n);
}
// A striped canvas awning, 3 m along x, its back on the wall and its foot at head height.
{
  const n = [];
  for (let i = 0; i < 6; i++) {
    const [a, b] = [-1.5 + i * 0.5, -1 + i * 0.5];
    const color = i % 2 ? 'stripe' : 'canvas';
    n.push({ type: 'hull', pos: [0, 0, 0], color, points: [[a, 0.75, 0.02], [b, 0.75, 0.02], [a, 0.68, 0.02], [b, 0.68, 0.02], [a, 0.22, 1.25], [b, 0.22, 1.25], [a, 0.15, 1.25], [b, 0.15, 1.25]] });
    n.push(drawn(a, 1.22, b, 1.25, 0, 0.16, color));
  }
  for (const x of [-1.45, 1.45]) n.push(along([x, 0.1, 0.02], [x, 0.2, 1.2], 0.03, 0.03, 'arm'));
  add('shop-awning', 'Striped awning', ['street', 'store'], { canvas: '#8a3b34', stripe: '#e6dcc6', arm: '#3a3d40' }, n);
}
// Picture signs: what a shop is, told without words. Hung square to the wall, read both ways.
{
  const ICONS = {
    coffee: ['...#.#...', '....#.#..', '.........', '.######..', '.#######.', '.######.#', '.#######.', '..####...', '.######..'],
    hanger: ['....##...', '......#..', '.....#...', '....#....', '...#.#...', '..#...#..', '.#.....#.', '#########', '.........'],
    martini: ['#########', '.#.....#.', '..#####..', '...###...', '....#....', '....#....', '....#....', '..#####..', '.........'],
    basket: ['...###...', '..#...#..', '.#.....#.', '#########', '#.#.#.#.#', '#.#.#.#.#', '.#######.', '.........', '.........'],
    note: ['...######', '...#....#', '...######', '...#....#', '...#....#', '.###..###', '####.####', '.##...##.', '.........'],
    fork: ['#.#.#..##', '#.#.#..##', '#.#.#..##', '.###...##', '..#....##', '..#.....#', '..#.....#', '..#.....#', '..#.....#'],
    hammer: ['.######..', '########.', '.######.#', '...##....', '...##....', '...##....', '...##....', '...##....', '...##....'],
    star: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..##.##..', '.##...##.', '.........'],
    book: ['.........', '###...###', '####.####', '#########', '####.####', '####.####', '####.####', '.###.###.', '.........'],
    bed: ['.........', '#........', '#........', '#.##.....', '#.#######', '#########', '#########', '#.......#', '.........'],
    gem: ['.........', '..#####..', '.#.#.#.#.', '#########', '.#..#..#.', '..#.#.#..', '...###...', '....#....', '.........'],
    column: ['....#....', '..#####..', '#########', '.#.#.#.#.', '.#.#.#.#.', '.#.#.#.#.', '.#.#.#.#.', '#########', '.........'],
    mug: ['.######..', '.######..', '.#.##.###', '.#.##.#.#', '.#.##.#.#', '.#.##.###', '.######..', '.######..', '.........'],
    sax: ['.....###.', '....#..#.', '....#....', '....#....', '.#..#....', '###.#....', '###.#....', '.####....', '..##.....'],
    mic: ['....###..', '...#####.', '...#####.', '...#####.', '....###..', '...##....', '..##.....', '.##......', '#........'],
    taco: ['.........', '..#.#.#..', '.#######.', '##.###.##', '#.#####.#', '#########', '#########', '.........', '.........'],
    fish: ['.........', '...###..#', '.#####.##', '##.######', '#########', '.#####.##', '...###..#', '.........', '.........'],
    scoop: ['...###...', '..#####..', '..#####..', '.#######.', '..#####..', '..#.#.#..', '...###...', '...#.#...', '....#....'],
    bag: ['...###...', '..#...#..', '#########', '#########', '#########', '#########', '#########', '#########', '.........'],
    suitcase: ['...###...', '..#...#..', '#########', '#.#####.#', '#.#####.#', '#.#####.#', '#.#####.#', '#########', '.#.....#.'],
    guitar: ['......##.', '......##.', '.....#...', '....#....', '.###.....', '######...', '##.###...', '######...', '.###.....'],
    boat: ['....#....', '....##...', '....###..', '....####.', '....#....', '#########', '.#######.', '..#####..', '.........'],
    candy: ['#.......#', '##.###.##', '.#######.', '.##.#.##.', '.#.#.#.#.', '.##.#.##.', '.#######.', '##.###.##', '#.......#'],
    wine: ['..#####..', '..#...#..', '..#####..', '..#####..', '...###...', '....#....', '....#....', '....#....', '..#####..'],
    shirt: ['..##.##..', '.#######.', '#########', '##.###.##', '...###...', '...###...', '...###...', '...###...', '.........'],
    key: ['..####...', '.##..##..', '.##..##..', '..####...', '...##....', '...##....', '...####..', '...##....', '...####..'],
    letter: ['.........', '#########', '##.....##', '#.#...#.#', '#..#.#..#', '#...#...#', '#.......#', '#########', '.........'],
    coin: ['..#####..', '.##...##.', '##.###.##', '##.#...##', '##.###.##', '##...#.##', '##.###.##', '.##...##.', '..#####..'],
    camera: ['..###....', '#########', '###...###', '##.###.##', '##.###.##', '##.###.##', '###...###', '#########', '.........'],
    glove: ['...####..', '..######.', '.########', '#########', '#########', '.########', '..######.', '..#####..', '..#####..'],
    target: ['....#....', '..#####..', '.#..#..#.', '.#.....#.', '###.#.###', '.#.....#.', '.#..#..#.', '..#####..', '....#....'],
    helmet: ['.........', '..#####..', '.#######.', '#########', '#########', '#########', '.#.....#.', '..#...#..', '...###...'],
    mask: ['.........', '.......##', '########.', '#.##.##.#', '#..#..#.#', '#..#..#.#', '.###.##.#', '.......#.', '......##.'],
    shield: ['#########', '#########', '####.####', '###...###', '####.####', '.###.###.', '.#######.', '..#####..', '....#....'],
    frame: ['#########', '#.......#', '#.....#.#', '#.#.....#', '#.##..#.#', '#.#######', '#.#######', '#.......#', '#########'],
    wrench: ['..#...#..', '.##...##.', '.##...##.', '.#######.', '..#####..', '...###...', '...###...', '...###...', '...###...'],
    paper: ['########.', '#......#.', '#.####.##', '#......##', '#.##.#.##', '#.##.#.##', '#......##', '#########', '.........'],
  };
  for (const [k, rows] of Object.entries(ICONS)) {
    const n = [drawn(-0.03, 0, 0.03, 1.35, 1.06, 1.11, 'iron'), drawn(-0.05, 0, 0.05, 0.04, 0.9, 1.3, 'iron'), drawn(-0.05, 0.25, 0.05, 1.3, 0, 1.05, 'frame'), drawn(-0.06, 0.31, 0.06, 1.24, 0.06, 0.99, 'board')];
    const c = 0.088;
    rows.forEach((row, r) => {
      for (const q of row.matchAll(/#+/g)) {
        const [a, b] = [0.38 + q.index * c, 0.38 + (q.index + q[0].length) * c];
        n.push(drawn(-0.075, a, 0.075, b, 0.9 - (r + 1) * c + 0.02, 0.9 - r * c + 0.02, 'icon'));
      }
    });
    add(`blade-sign-${k}`, `Picture sign, ${k}`, ['street', 'store'], { iron: '#2b2e31', frame: '#3a3430', board: '#5a3b2a', icon: '#f0dfb4' }, n);
  }
}
add('wall-lantern', 'Wall lantern', ['street'], { iron: '#26292b', glow: '#f3cf86' }, [
  drawn(-0.06, 0, 0.06, 0.04, 0.05, 0.4, 'iron'), drawn(-0.02, 0.04, 0.02, 0.2, 0.36, 0.4, 'iron'),
  drawn(-0.1, 0.12, 0.1, 0.32, 0, 0.3, 'glow'), drawn(-0.13, 0.09, 0.13, 0.35, 0.3, 0.36, 'iron'), drawn(-0.12, 0.1, 0.12, 0.34, -0.04, 0, 'iron'),
]);
// The hotel's marquee: a deep canopy on two posts, a row of bulbs round its edge, a runner.
{
  const n = [box(-3.2, 0.05, 3.2, 3.4, 3.1, 3.55, 'canopy'), drawn(-3.3, 0.05, 3.3, 3.5, 3.55, 3.65, 'gold'), drawn(-3.27, 0.05, 3.27, 3.47, 3.02, 3.1, 'gold')];
  for (const x of [-2.9, 2.9]) n.push(cyl(x, 0, 3.1, 0.11, 3.02, 'gold'), cyl(x, 0, 3.1, 0.22, 0.25, 'canopy', deco));
  for (let i = 0; i < 11; i++) n.push(drawn(-3.05 + i * 0.6, 3.4, -2.95 + i * 0.6, 3.46, 3.25, 3.37, 'bulb'));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) n.push(drawn(s > 0 ? 3.2 : -3.26, 0.5 + i * 0.6, s > 0 ? 3.26 : -3.2, 0.6 + i * 0.6, 3.25, 3.37, 'bulb'));
  n.push(drawn(-1.2, 0.05, 1.2, 3.3, 0.01, 0.045, 'carpet'));
  add('hotel-marquee', 'Hotel marquee', ['street', 'structure'], { canopy: '#6f2424', gold: '#b8954a', bulb: '#ffe7a8', carpet: '#7a2020' }, n);
}
// ---- roofs
add('roof-skylight', 'Roof skylight', ['structure'], { frame: '#5b6166', glass: '#7fa3b2' }, [
  box(-2, -0.9, 2, 0.9, 0, 0.35, 'frame'),
  { type: 'hull', pos: [0, 0.35, 0], color: 'glass', points: [[-1.9, 0, -0.8], [1.9, 0, -0.8], [-1.9, 0, 0.8], [1.9, 0, 0.8], [-1.9, 0.6, 0], [1.9, 0.6, 0]] },
  ...[-1.27, -0.635, 0, 0.635, 1.27].flatMap((x) => [along([x, 0.38, -0.83], [x, 1, 0], 0.06, 0.05, 'frame'), along([x, 0.38, 0.83], [x, 1, 0], 0.06, 0.05, 'frame')]),
]);
add('roof-duct', 'Kitchen exhaust duct', ['structure', 'industrial'], { metal: '#9aa0a4', dark: '#5d6367' }, [
  box(-2.2, -0.35, 1, 0.35, 0.3, 0.95, 'metal'), box(1, -0.35, 1.7, 0.35, 0, 1.9, 'metal'), cyl(1.35, 1.9, 0, 0.5, 0.45, 'dark'),
  ...[-1.6, -0.6, 0.4].flatMap((x) => [drawn(x, -0.39, x + 0.07, 0.39, 0.26, 0.99, 'dark'), drawn(x - 0.05, -0.25, x + 0.12, 0.25, 0, 0.3, 'dark')]),
  box(-3.2, -0.6, -2.2, 0.6, 0, 1.2, 'metal'), drawn(-3.24, -0.45, -3.2, 0.45, 0.2, 1, 'dark'),
]);
add('roof-hut', 'Roof stair hut', ['structure'], { wall: '#8a8178', trim: '#5f5953', door: '#4a5258' }, [
  box(-1.6, -2, 1.6, 2, 0, 2.7, 'wall'), box(-1.75, -2.15, 1.75, 2.15, 2.7, 2.88, 'trim'),
  drawn(-0.55, 2, 0.55, 2.05, 0.05, 2.15, 'door'), drawn(-0.7, 1.98, 0.7, 2.03, 0.02, 2.3, 'trim'), drawn(-0.4, 2.05, 0.4, 2.07, 1.9, 1.95, 'trim'), drawn(-0.8, 2, 0.8, 2.6, 2.4, 2.48, 'trim'),
]);
add('roof-dish', 'Satellite dish', ['structure'], { metal: '#c4c7c8', dark: '#565b5f' }, [
  box(-0.5, -0.5, 0.5, 0.5, 0, 0.15, 'dark'), cyl(0, 0.15, 0, 0.06, 1, 'dark'),
  { ...cyl(0, 1.15, 0.05, 0.12, 0.3, 'metal', deco), radiusTop: 0.8, sides: 10, pitch: 55 }, along([0, 1.2, 0.1], [0, 1.75, 0.95], 0.04, 0.04, 'dark'),
]);
add('roof-chiller', 'Rooftop chiller', ['structure', 'industrial'], { metal: '#a4a9ab', dark: '#4f5559' }, [
  box(-1.9, -1, 1.9, 1, 0.2, 1.9, 'metal'), drawn(-1.8, -0.9, 1.8, 0.9, 0, 0.2, 'dark'),
  ...[-1.1, 0, 1.1].map((x) => cyl(x, 1.9, 0, 0.45, 0.14, 'dark', { sides: 10 })),
  ...[-1, 1].flatMap((s) => [-1.25, -0.4, 0.45].map((x) => (s > 0 ? drawn(x, 1, x + 0.75, 1.04, 0.45, 1.65, 'dark') : drawn(x, -1.04, x + 0.75, -1, 0.45, 1.65, 'dark')))),
]);
// ---- street
{
  const n = [box(-2.4, -0.8, 2.4, 0.95, 2.5, 2.66, 'frame'), drawn(-2.45, -0.85, 2.45, 1, 2.58, 2.63, 'accent')];
  for (const x of [-2.3, 2.3]) n.push(box(x - 0.06, -0.75, x + 0.06, -0.63, 0, 2.5, 'frame'));
  n.push(drawn(-2.24, -0.7, 2.24, -0.68, 2.3, 2.5, 'frame'), drawn(-2.24, -0.7, 2.24, -0.68, 0.1, 0.18, 'frame'));
  n.push({ type: 'glass', pos: [0, 0.2, -0.69], size: [4.4, 2.1], color: 'glass' });
  n.push(box(1.6, -0.3, 2.3, 0.75, 0, 0.12, 'frame'), box(1.85, -0.2, 2.02, 0.7, 0.12, 2.5, 'accent'), drawn(1.82, -0.12, 2.05, 0.62, 0.5, 2.2, 'poster'));
  n.push(box(-2, -0.55, 1.2, -0.15, 0.42, 0.5, 'bench'), box(-1.8, -0.4, -1.7, -0.3, 0, 0.42, 'frame'), box(0.9, -0.4, 1, -0.3, 0, 0.42, 'frame'));
  add('bus-stop', 'Bus stop', ['street'], { frame: '#3b4146', accent: '#2f6f9a', glass: '#a8c8d8', poster: '#d8c9a6', bench: '#8a6a48' }, n);
}
add('bike-rack', 'Bike rack', ['street'], { steel: '#8c9398' }, [
  drawn(-1.6, -0.05, 1.6, 0.05, 0, 0.04, 'steel'),
  ...[-1.4, -0.7, 0, 0.7, 1.4].flatMap((x) => [box(x - 0.025, -0.35, x + 0.025, -0.3, 0, 0.8, 'steel'), box(x - 0.025, 0.3, x + 0.025, 0.35, 0, 0.8, 'steel'), box(x - 0.025, -0.35, x + 0.025, 0.35, 0.8, 0.85, 'steel')]),
]);
add('fire-hydrant', 'Fire hydrant', ['street'], { paint: '#a8382c', cap: '#c9c4b6' }, [
  cyl(0, 0, 0, 0.2, 0.08, 'paint', deco), cyl(0, 0.08, 0, 0.13, 0.52, 'paint'), { ...cyl(0, 0.6, 0, 0.17, 0.16, 'paint', deco), radiusTop: 0.06 }, cyl(0, 0.76, 0, 0.04, 0.06, 'cap', deco),
  drawn(-0.22, -0.06, 0.22, 0.06, 0.38, 0.5, 'cap'), drawn(-0.08, 0.1, 0.08, 0.2, 0.34, 0.5, 'cap'),
]);
add('flagpole', 'Flagpole', ['street', 'landmark'], { stone: '#b9b4aa', pole: '#d4d6d6', flag: '#2f5fa8', band: '#e8e4d8' }, [
  cyl(0, 0, 0, 0.55, 0.35, 'stone'), cyl(0, 0.35, 0, 0.07, 9, 'pole'), cyl(0, 9.35, 0, 0.12, 0.16, 'pole', deco),
  drawn(0.08, -0.02, 1.9, 0.02, 7.9, 9.1, 'flag'), drawn(0.1, -0.03, 1.88, 0.03, 8.35, 8.65, 'band'),
]);
add('street-bollard', 'Street bollard', ['street'], { iron: '#33373a', band: '#c9c4b6' }, [
  cyl(0, 0, 0, 0.11, 0.9, 'iron'), cyl(0, 0.68, 0, 0.125, 0.09, 'band', deco), { ...cyl(0, 0.9, 0, 0.11, 0.09, 'iron', deco), radiusTop: 0.03 },
]);
// A cast column of the half-built block, its bars standing out of the top.
add('site-column', 'Bare concrete column', ['construction', 'structure'], { concrete: '#a7a39a', dark: '#89857c', steel: '#7a4a32' }, [
  box(-0.3, -0.3, 0.3, 0.3, 0, 3.3, 'concrete'), drawn(-0.33, -0.33, 0.33, 0.33, 0, 0.12, 'dark'), drawn(-0.32, -0.32, 0.32, 0.32, 1.6, 1.64, 'dark'),
  ...[[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2], [0, 0.2], [0, -0.2]].map(([x, z], i) => drawn(x - 0.02, z - 0.02, x + 0.02, z + 0.02, 3.3, 4.1 + (i % 3) * 0.12, 'steel')),
]);
// ---- the riverwalk
// A bald cypress: a flared, ribbed foot, a bare trunk past street height, feathery tiers over it.
{
  const n = [cyl(0, 0, 0, 0.42, 9, 'bark'), { ...cyl(0, -0.2, 0, 0.95, 1.7, 'bark', deco), radiusTop: 0.42 }];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI + 0.3; n.push(along([Math.cos(a) * 1.25, -0.1, Math.sin(a) * 1.25], [Math.cos(a) * 0.35, 1.9, Math.sin(a) * 0.35], 0.24, 0.3, 'bark-dark')); }
  for (const [x, z, h] of [[1.5, 0.5, 0.4], [-1.3, 0.9, 0.3], [0.2, -1.6, 0.36]]) n.push({ ...cyl(x, -0.05, z, 0.14, h, 'bark-dark', deco), radiusTop: 0.04, sides: 6 });
  // clumps of soft leaf, broad and uneven, thinning to a rounded top
  const clump = (x, y, z, r, h, turn, color) => {
    const pts = [];
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * Math.PI + turn; const q = r * [1, 0.86, 0.95][i % 3]; pts.push([Math.cos(a) * q * 0.72, -h * 0.4, Math.sin(a) * q * 0.72], [Math.cos(a) * q, 0, Math.sin(a) * q], [Math.cos(a) * q * 0.6, h * 0.5, Math.sin(a) * q * 0.6]); }
    pts.push([0, h * 0.66, 0], [0, -h * 0.5, 0]);
    n.push({ type: 'hull', pos: [x, y, z], color, foliage: true, points: pts.map((p) => p.map((v) => Math.round(v * 100) / 100)) });
  };
  clump(1.5, 6.9, 0.5, 1.9, 1.9, 0, 'leaf-dark'); clump(-1.4, 7.5, -0.7, 1.9, 2, 0.5, 'leaf'); clump(-0.2, 8.1, 1.5, 1.7, 1.9, 0.9, 'leaf-dark');
  clump(0.7, 9, -0.8, 1.9, 2.3, 0.3, 'leaf'); clump(-0.4, 10.5, 0.2, 1.6, 2.4, 0.7, 'leaf-dark'); clump(0.1, 12, 0, 1, 2, 0.1, 'leaf');
  for (const [a, b] of [[[0, 5.2, 0], [1.6, 6.7, 0.5]], [[0, 5.6, 0], [-1.5, 7.2, -0.7]]]) n.push(along(a, b, 0.14, 0.14, 'bark-dark'));
  add('bald-cypress', 'Bald cypress', ['nature', 'street'], { bark: '#7b6350', 'bark-dark': '#65503f', leaf: '#6f8f4a', 'leaf-dark': '#557a3c' }, n);
}
// Flat tour boats, long along x, their deck at the origin's height: walked straight onto from
// the bank. One open with benches down the middle, one with a lit canopy, a bar and a dance floor.
{
  const hull = (L, W) => [
    box(-L / 2 + 0.6, -W / 2, L / 2 - 0.6, W / 2, -0.7, 0, 'deck'),
    { type: 'hull', pos: [0, 0, 0], color: 'paint', points: [[-L / 2, 0.02, -W / 2 + 0.5], [-L / 2, 0.02, W / 2 - 0.5], [L / 2, 0.02, -W / 2 + 0.5], [L / 2, 0.02, W / 2 - 0.5], [-L / 2 + 0.6, 0.02, -W / 2 - 0.06], [L / 2 - 0.6, 0.02, -W / 2 - 0.06], [-L / 2 + 0.6, 0.02, W / 2 + 0.06], [L / 2 - 0.6, 0.02, W / 2 + 0.06], [-L / 2 + 0.7, -0.7, -W / 2 + 0.2], [L / 2 - 0.7, -0.7, -W / 2 + 0.2], [-L / 2 + 0.7, -0.7, W / 2 - 0.2], [L / 2 - 0.7, -0.7, W / 2 - 0.2]] },
    drawn(-L / 2 + 0.7, -W / 2 + 0.12, L / 2 - 0.7, W / 2 - 0.12, 0.02, 0.04, 'deck'),
    ...[-1, 1].map((s) => box(-L / 2 + 0.6, s > 0 ? W / 2 - 0.1 : -W / 2, L / 2 - 0.6, s > 0 ? W / 2 : -W / 2 + 0.1, 0.02, 0.3, 'trim')),
  ];
  const bench = (x) => [box(x - 0.45, -0.75, x + 0.45, 0.75, 0.04, 0.46, 'seat'), box(x - 0.05, -0.75, x + 0.05, 0.75, 0.46, 0.95, 'trim')];
  add('river-barge', 'River tour boat', ['vehicle', 'street'], { paint: '#b5402f', trim: '#e6c04a', deck: '#8a6f52', seat: '#2f7f86' }, [...hull(9, 3), ...bench(-2.6), ...bench(0), ...bench(2.6), box(3.55, -0.3, 3.75, 0.3, 0.04, 1.05, 'trim')]);
  const p = [...hull(12, 4)];
  for (const x of [-4.8, -1.6, 1.6, 4.8]) for (const z of [-1.75, 1.75]) p.push(box(x - 0.05, z - 0.05, x + 0.05, z + 0.05, 0.01, 2.45, 'trim'));
  p.push(box(-5.1, -2, 5.1, 2, 2.45, 2.57, 'canopy'), drawn(-5.15, -2.05, 5.15, 2.05, 2.36, 2.45, 'trim'));
  for (let i = 0; i < 11; i++) for (const z of [-2.06, 2.06]) p.push(drawn(-4.95 + i * 0.98, z - 0.05, -4.83 + i * 0.98, z + 0.05, 2.22, 2.34, i % 2 ? 'bulb' : 'bulb-pink'));
  p.push(box(-4.7, -1.2, -4, 1.2, 0.04, 1.1, 'seat'), drawn(-4.75, -1.25, -3.9, 1.25, 1.1, 1.16, 'trim'));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) p.push(drawn(0.2 + i * 0.95, -1.4 + j * 0.95, 1.1 + i * 0.95, -0.5 + j * 0.95, 0.04, 0.055, (i + j) % 2 ? 'bulb-pink' : 'seat'));
  add('party-barge', 'Party boat', ['vehicle', 'street', 'leisure'], { paint: '#3a2f5c', trim: '#d8c28a', deck: '#8a6f52', seat: '#5a3f7a', canopy: '#c2389a', bulb: '#ffe7a8', 'bulb-pink': '#e86fc4' }, p);
}
// A string of colored lamps sagging 22 m across the river, along z, its ends at the origin's height.
{
  const n = [];
  const y = (t) => -1.5 * (1 - (2 * t - 1) ** 2);
  for (let i = 0; i < 8; i++) n.push(along([0, y(i / 8), -11 + i * 2.75], [0, y((i + 1) / 8), -8.25 + i * 2.75], 0.03, 0.03, 'wire'));
  for (let i = 1; i < 16; i++) n.push(drawn(-0.09, -11.09 + i * 1.375, 0.09, -10.91 + i * 1.375, y(i / 16) - 0.24, y(i / 16) - 0.02, ['warm', 'red', 'green', 'blue'][i % 4]));
  add('string-lights', 'String of lamps', ['street', 'leisure'], { wire: '#26292b', warm: '#ffd98a', red: '#e0604a', green: '#7fc06a', blue: '#5aa9d6' }, n);
}
// Ivy hanging over a wall's top, its origin on the wall at the top.
{
  const n = [];
  [[-1.5, 0.9, 1.5], [-0.75, 1.1, 2.3], [0.05, 1, 1.2], [0.8, 1, 2.7], [1.5, 0.8, 1.7]].forEach(([x, w, h], i) =>
    n.push({ type: 'hull', pos: [x, (i % 2) * 0.035, (i % 2) * 0.02], color: i % 2 ? 'leaf' : 'leaf-dark', foliage: true, points: [[-w / 2, 0.18, -0.1], [w / 2, 0.18, -0.1], [-w / 2, 0.1, 0.32], [w / 2, 0.1, 0.32], [-w / 2, -h * 0.5, 0.02], [w / 2, -h * 0.6, 0.02], [-w * 0.3, -h * 0.5, 0.3], [w * 0.3, -h * 0.6, 0.26], [0, -h, 0.02], [0.08, -h, 0.12]] }));
  for (const [x, y] of [[-1.1, -0.3], [0.4, -0.5], [1.2, -0.25]]) n.push(drawn(x - 0.09, 0.28, x + 0.09, 0.38, y, y + 0.16, 'bloom'));
  add('ivy-drape', 'Hanging ivy', ['nature', 'street'], { leaf: '#5d8245', 'leaf-dark': '#466a38', bloom: '#c8508a' }, n);
}
// A low stone planter in flower, 3 m along x, for the foot of a wall.
add('stone-planter', 'Stone flower planter', ['street', 'nature'], { stone: '#b3a78f', cap: '#c9bfa8', leaf: '#5d8245', bloom: '#d9527a', gold: '#e6b53f' }, [
  box(-1.5, -0.4, 1.5, 0.4, 0, 0.5, 'stone'), drawn(-1.56, -0.46, 1.56, 0.46, 0.5, 0.58, 'cap'),
  ...[-1, 0, 1].map((x, i) => ({ type: 'hull', pos: [x, 0.58, 0], color: 'leaf', points: [[-0.55, 0, -0.32], [0.55, 0, -0.32], [-0.55, 0, 0.32], [0.55, 0, 0.32], [-0.3, 0.32 + i * 0.05, -0.12], [0.32, 0.3, 0.1], [0, 0.42, 0]] })),
  ...[[-1.25, 0.1], [-0.8, -0.12], [-0.2, 0.12], [0.3, -0.1], [0.85, 0.14], [1.2, -0.08]].map(([x, z], i) => drawn(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 0.78, 0.94 + (i % 2) * 0.06, i % 2 ? 'gold' : 'bloom')),
]);
// A lamp for the walk: a short iron post with a lantern head.
add('walk-lamp', 'Riverwalk lamp', ['street'], { iron: '#26292b', glow: '#f3cf86' }, [
  cyl(0, 0, 0, 0.16, 0.3, 'iron', deco), cyl(0, 0, 0, 0.06, 2.5, 'iron'), drawn(-0.16, -0.16, 0.16, 0.16, 2.5, 2.56, 'iron'),
  drawn(-0.12, -0.12, 0.12, 0.12, 2.56, 2.92, 'glow'), { ...cyl(0, 2.92, 0, 0.24, 0.2, 'iron', deco), radiusTop: 0.04, sides: 6 },
]);
const files = await writePrefabs(prefabs, { by: import.meta.url, dryRun: process.argv.includes('--dry-run') });
console.log(`downtown-kit: ${files.length} prefabs`);
