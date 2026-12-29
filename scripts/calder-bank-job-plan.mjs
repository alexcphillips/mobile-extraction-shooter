// The bank job's proposal for Calder's vault level (docs/features/raid-events.md → The bank
// job), for the user's review: a second vault dug where the plan closes the floor off, its
// shut door in the lobby's south wall, and the looters' drill beside it only in a bank job
// raid. Kept apart from calder-bank-plan.mjs because calder-bank.mjs builds from that file:
// once approved, fold this in there and delete it. Prints what a player can watch from each
// spot that matters, now and as proposed.
//
//   node scripts/calder-bank-job-plan.mjs [out.png]   (default node_modules/.cache/calder-bank-job-plan.png)
import { resolve } from 'node:path';
import { BANK, FOOT } from './calder-bank-plan.mjs';
import { D, P, placer, space, walls } from './calder-office-plan.mjs';
import { sheet } from './calder-shop-plans.mjs';

const T = placer({
  desk: [1.6, 0.75], 'office-chair': [0.61, 0.65], 'vault-drill': [2.17, 1.41, true], 'cable-drum-small': [0.76, 1],
  'crate-pallet': [1.2, 1, true], 'bullion-pallet': [1.2, 1], 'cash-shelf': [1.2, 0.5],
});
const NOW = BANK.floors[1];
const lobby = NOW.rooms.find((r) => r.key === 'lobby');
const keep = lobby.things.filter((t) => t.name === 'stair' || ['reception-desk', 'wood-pallet-boxes'].includes(t.prefab));

/** Only there in a bank job raid. */
const EVENT = [T('vault-drill', 107.45, 150.55, 0, 'drill (event)'), T('cable-drum-small', 107.0, 149.25, 90)];

export const VAULT = {
  ...NOW,
  doors: [...NOW.doors, D(109.7, 152, 1.8, 'x', 'locked')], // the second vault: the drill opens it
  rooms: [
    ...NOW.rooms.filter((r) => r !== lobby && r.name !== 'Closed off'),
    {
      ...lobby,
      label: [111.6, 146.4],
      loot: "the booth's desk; the desk's key chance",
      things: [
        ...keep,
        // one viewing booth left, between the second vault's door and the deposit room's
        P('', 111.5, 149.5, 0.12, 2.4, true),
        T('desk', 113.1, 151.4, 0),
        T('office-chair', 113.1, 150.5, 180),
        P('', 114.7, 149.5, 0.12, 2.4, true),
        // crated coin before the deposit door: nobody in the lobby watches the stair's foot, the
        // cash vault's arch and the drill from one spot. Keep it tall.
        T('crate-pallet', 117, 148.25, 90, 'crates'),
        T('crate-pallet', 117, 149.45, 90),
        ...EVENT,
      ],
    },
    space('Second vault', 'room', [106, 152, 114, 162], {
      key: 'bullion',
      why: 'shut in every other raid; crated coin inside the door hides who is in there',
      loot: 'event raids only: one or two top finds at the back',
      hot: true,
      label: [110, 158.6],
      things: [
        T('crate-pallet', 109.1, 155, 0, 'crates'),
        T('crate-pallet', 110.3, 155, 0),
        T('bullion-pallet', 107, 157.6, 90),
        T('bullion-pallet', 113, 157.6, 90),
        T('bullion-pallet', 109.2, 161.2, 0, 'bullion'),
        T('bullion-pallet', 110.8, 161.2, 0, 'bullion'),
        T('cash-shelf', 106.45, 154.4, 90),
        T('cash-shelf', 113.55, 154.4, 90),
      ],
    }),
  ],
};

// ---------------------------------------------------------------- who can watch what
const blockers = (f) => [
  ...walls(f, FOOT),
  ...f.rooms.filter((r) => r.kind === 'sealed').map((r) => r.rect),
  ...f.rooms.flatMap((r) => r.things.filter((t) => t.tall).map((t) => t.rect)),
];
const inside = ([x, z], [a, c, d, e], m = 0) => x > a - m && x < d + m && z > c - m && z < e + m;
const sees = (tall, p, q) => {
  const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05);
  for (let i = 1; i < n; i++) {
    const at = [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n];
    if (tall.some((b) => inside(at, b))) return false;
  }
  return true;
};
const STAIR = [111.4, 143.4];
const ARCH = [120, 150];
export function watch(f, drill, prize) {
  const tall = blockers(f);
  const things = f.rooms.flatMap((r) => r.things.map((t) => t.rect));
  const floor = [];
  for (const r of f.rooms.filter((q) => q.kind !== 'sealed'))
    for (let x = r.rect[0] + 0.5; x < r.rect[2]; x += 0.5)
      for (let z = r.rect[1] + 0.5; z < r.rect[3]; z += 0.5)
        if (!things.some((b) => inside([x, z], b, 0.3))) floor.push({ at: [x, z], room: r.key });
  const marks = { stair: STAIR, arch: ARCH, drill, prize };
  const lob = floor.filter((s) => s.room === 'lobby');
  const row = (at, share = true) => ({
    ...Object.fromEntries(Object.entries(marks).map(([k, m]) => [k, sees(tall, at, m)])),
    lobby: share && Math.round((100 * lob.filter((s) => sees(tall, at, s.at)).length) / lob.length),
  });
  const all = floor.map((s) => ({ ...s, ...row(s.at, false) }));
  return { row, all };
}

if (import.meta.filename === process.argv[1]) {
  for (const [name, f, drill, prize] of [
    ['now', NOW, [114.7, 149.5], [117, 151.4]],
    ['proposed', VAULT, [107.9, 149.5], [109.7, 151.4]],
  ]) {
    const { row, all } = watch(f, drill, prize);
    console.log(`== ${name} (sees: stair foot, cash vault arch, the drill, the prize door; share of the lobby)`);
    for (const [spot, at] of Object.entries({
      'stair foot': STAIR, 'arch, lobby side': [119.4, 150], 'arch, behind the crates': [122.2, 150.6], 'behind the boxes': [118.9, 145.1],
      'booth': [113.1, 149.9], 'drill': drill, 'vault door, just inside': [109.7, 152.9], 'vault, west of the crates': [107.9, 156], 'vault, back': [110, 159.6],
    })) console.log(spot.padEnd(26), JSON.stringify(row(at)));
    for (const room of ['lobby', 'cash', 'bullion']) {
      const r = all.filter((s) => s.room === room);
      if (!r.length) continue;
      const both = r.filter((s) => s.stair && s.arch);
      console.log(`${room}: ${r.length} spots; see both ways in ${both.length}; both and the drill ${both.filter((s) => s.drill).length}; the drill ${r.filter((s) => s.drill).length}; furthest sight of the drill ${Math.max(0, ...r.filter((s) => s.drill).map((s) => Math.hypot(s.at[0] - drill[0], s.at[1] - drill[1]))).toFixed(1)} m`);
    }
  }
  await sheet(
    { ...BANK, name: 'Bank vault level (bank job)', was: 360, scale: 38, floors: [VAULT] },
    resolve(process.argv[2] ?? 'node_modules/.cache/calder-bank-job-plan.png'),
  );
}
