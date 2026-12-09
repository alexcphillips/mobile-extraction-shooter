// The tug base's tugs (the user's pick: a tug base where the East Quay's shops were; then
// "make them look like real tugs"), used by scripts/port-tug-grounds.mjs. One harbor tug,
// built in her own frame: x across her (−x her port side), z along her (bow at −z), the deck a
// step under the quay. Two of her kind lie bow north, one alongside the landing stage and one
// rafted outboard.
//
// - What makes her read as a tug: a short beamy hull with a pointed bow and its sheer rising
//   forward; the heavy black fender belt round her at deck level, the push fender on her bow
//   and tires across her stern; a tall wheelhouse over the deckhouse, glazed all round under
//   a sun visor, a fire monitor on its roof and a mast with the radar; twin funnels aft of it;
//   the towing arch over the aft deck, the winch under it.
// - Boardable by the AI: a gap in the bulwark each side aft, so the quay, the inner tug and
//   the outer one join. The deck is flat, the side decks a body wide; the bulwark is cover,
//   waist high aft and higher forward.
// - The deckhouse: her mess inside, doors aft and to both sides; a stair up inside to the
//   wheelhouse. One way up: the wheelhouse is a small pick over the quay, not a building's
//   top floor. Its roof and the deckhouse's are out of reach from the bulwark.
//
// What looks structural collides (the hull, bulwark, deckhouse, funnels, the arch's legs);
// fenders, trims and the mast are drawn. No loot (the user's).
import { along, box, drawn, prefab } from './mapkit/nodes.mjs';
import { paint } from './mapkit/lettering.mjs';
import { railing } from './mapkit/railing.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

export const TUG_LOOK = {
  hull: '#1f2429',
  boot: '#b23a2e', // the red boot top, cap rail and funnel bands
  house: '#e8e5dc',
  inside: '#cfcabe',
  deck: '#6a6f6c',
  fender: '#26282a',
  steel: '#3b3e42',
  glass: '#2c3e4a',
  letters: '#ece9e0',
};
/** Her size: half her beam, her bow tip and stern (z), the deck, the bulwark's top aft. */
export const TUG = { hx: 5, bow: -12.8, stern: 12, deck: -0.3, rail: 0.7, gap: [5, 7] };
/** Her deck's outline, port side from aft to the bow tip (x, z); the starboard mirrors it. */
const OUTLINE = [
  [-5, 12],
  [-5, -6],
  [-4.4, -9],
  [-3.2, -11],
  [-1.4, -12.4],
  [0, -12.8],
];

/** One tug's nodes, ids from `id`, her name painted on. */
export function tug({ id, name }) {
  const L = TUG_LOOK;
  const { hx, stern, deck: D, rail: R, gap } = TUG;
  const n = [];
  const ided = (k, node) => n.push({ id: `${id}-${k}`, ...node });
  const put = (name_, x, z, k, yaw = 0) =>
    n.push(prefab(name_, x, z, { id: `${id}-${k}`, ...(yaw ? { yaw } : {}) }, D));

  // ---------------------------------------------------------------- the hull
  // bands narrowing to the bow, inside the outline (the bulwark and fender close the edges)
  for (const [k, [z0, z1, w]] of [
    [-6, stern, hx],
    [-9, -6, 4.6],
    [-11, -9, 3.7],
    [-12.4, -11, 2.2],
    [-12.8, -12.4, 0.7],
  ].entries())
    ided(`hull-${k + 1}`, box(-w, z0, w, z1, k ? -2.2 : -2.8, D, L.hull));
  ided('deck', drawn(-hx + 0.2, -6, hx - 0.2, stern - 0.2, D, D + 0.02, L.deck));
  ided('boot', drawn(-hx - 0.02, -6, hx + 0.02, stern + 0.02, D - 1.15, D - 0.95, L.boot));
  // the outline, both sides, from aft forward, as edges [a, b]
  const side = (s) => OUTLINE.map(([x, z]) => [s * x, z]);
  const edges = [];
  for (const s of [-1, 1]) {
    const p = side(s);
    for (let k = 0; k < p.length - 1; k++) edges.push({ s, k, a: p[k], b: p[k + 1] });
  }
  // the bulwark along the outline: waist high aft, rising forward (the sheer), open at the
  // boarding gaps; segments stop short of each corner so they don't lap
  const wall = (k, a, b, top, inset = 0.1) => {
    const L2 = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / L2, (b[1] - a[1]) / L2];
    const pa = [a[0] + d[0] * inset, a[1] + d[1] * inset];
    const pb = [b[0] - d[0] * inset, b[1] - d[1] * inset];
    const y = (D + top) / 2;
    ided(k, along([pa[0], y, pa[1]], [pb[0], y, pb[1]], 0.2, top - D, L.hull, { collide: true }));
    ided(
      `${k}-cap`,
      along([pa[0], top + 0.03, pa[1]], [pb[0], top + 0.03, pb[1]], 0.26, 0.06, L.boot),
    );
  };
  for (const { s, k, a, b } of edges) {
    const tag = `bulwark-${s < 0 ? 'p' : 's'}-${k + 1}`;
    const x = s * (hx - 0.1);
    if (k === 0) {
      // the long side: aft of the gap, the gap, forward of it
      wall(`${tag}a`, [x, stern - 0.1], [x, gap[1]], R, 0);
      wall(`${tag}b`, [x, gap[0]], [x, -2], R, 0);
      wall(`${tag}c`, [x, -2], [x, -6], R + 0.25, 0.05);
    } else
      wall(
        tag,
        a.map((v, i) => (i ? v : v - s * 0.1)),
        b.map((v, i) => (i ? v : v - s * 0.1)),
        R + 0.5,
      );
  }
  ided('bulwark-stern', box(-hx + 0.2, stern - 0.2, hx - 0.2, stern, D, R, L.hull));
  ided(
    'bulwark-stern-cap',
    drawn(-hx + 0.25, stern - 0.23, hx - 0.25, stern + 0.03, R, R + 0.06, L.boot),
  );
  // the sheer strake outside, rising forward, and the fender belt round her at deck level
  for (const s of [-1, 1]) {
    ided(
      `sheer-${s < 0 ? 'p' : 's'}`,
      along([s * (hx + 0.02), R - 0.1, stern], [s * (hx + 0.02), R + 0.15, -6], 0.04, 0.3, L.hull),
    );
  }
  const belt = (k, a, b, w, h, y) =>
    ided(k, along([a[0], y, a[1]], [b[0], y, b[1]], w, h, L.fender));
  for (const { s, k, a, b } of edges) {
    const out = (p) => [
      p[0] + s * 0.3 * (Math.abs(p[0]) > 0.1 ? 1 : 0),
      p[1] - (p[1] < -12.5 ? 0.3 : 0),
    ];
    belt(`belt-${s < 0 ? 'p' : 's'}-${k + 1}`, out(a), out(b), 0.5, 0.6, D - 0.6);
  }
  belt('belt-stern', [-hx - 0.3, stern + 0.25], [hx + 0.3, stern + 0.25], 0.5, 0.6, D - 0.6);
  // the push fender: a thick rubber block wrapping the bow, deck to waterline
  for (const s of [-1, 1])
    belt(
      `push-fender-${s < 0 ? 'p' : 's'}`,
      [s * 1.6, -12.55],
      [s * 0.05, -12.95],
      0.7,
      1.9,
      D - 0.5,
    );
  // tires across the stern and hung along her sides
  for (let k = 0; k < 6; k++)
    n.push({
      type: 'cylinder',
      id: `${id}-stern-tire-${k + 1}`,
      pos: [-3.75 + k * 1.5, -1.05 - 0.15, stern + 0.6],
      radius: 0.5,
      height: 0.3,
      sides: 10,
      pitch: 90,
      color: L.fender,
      collide: false,
    });
  for (let z = -4; z <= stern - 2; z += 3)
    for (const s of [-1, 1])
      n.push({
        type: 'cylinder',
        id: `${id}-tire-${s < 0 ? 'p' : 's'}-${z + 10}`,
        pos: [s * (hx + 0.42), -1.5, z],
        radius: 0.4,
        height: 0.25,
        sides: 10,
        roll: 90,
        color: L.fender,
        collide: false,
      });

  // ---------------------------------------------------------------- the deckhouse and wheelhouse
  const dh = { x0: -3.4, x1: 3.4, z0: -6, z1: 2, top: D + 3.3 };
  const wh = { x0: -3, x1: 3, z0: -5.6, z1: 1, top: dh.top + 2.4 };
  const glass = L.glass;
  const shell = roomWalls({
    rooms: [
      { r: [dh.x0, dh.z0, dh.x1, dh.z1], yb: D, yt: dh.top },
      { r: [wh.x0, wh.z0, wh.x1, wh.z1], yb: dh.top, yt: wh.top },
    ],
    openings: [
      // the deckhouse: doors aft and both sides, portholes
      {
        axis: 'x',
        c: dh.z1,
        at: -1.2,
        w: 1,
        y: D,
        h: 2.1,
        door: { color: L.steel, name: 'Tug mess' },
      },
      {
        axis: 'z',
        c: dh.x0,
        at: -0.6,
        w: 0.9,
        y: D,
        h: 2.1,
        door: { color: L.steel, name: 'Tug mess (port)' },
      },
      {
        axis: 'z',
        c: dh.x1,
        at: -5.3,
        w: 0.9,
        y: D,
        h: 2.1,
        door: { color: L.steel, name: 'Tug mess (starboard)' },
      },
      { axis: 'z', c: dh.x0, at: -3.8, w: 0.6, y: D + 1.3, h: 0.6, glass },
      { axis: 'z', c: dh.x1, at: -2.2, w: 0.6, y: D + 1.3, h: 0.6, glass },
      { axis: 'x', c: dh.z0, at: -2.2, w: 0.6, y: D + 1.3, h: 0.6, glass },
      { axis: 'x', c: dh.z0, at: 2.2, w: 0.6, y: D + 1.3, h: 0.6, glass },
      // the wheelhouse: glass all round, its front nearly its full width
      { axis: 'x', c: wh.z0, at: 0, w: 5.6, y: dh.top + 0.85, h: 1.3, glass },
      { axis: 'z', c: wh.x0, at: -2.3, w: 5.8, y: dh.top + 0.85, h: 1.3, glass },
      { axis: 'z', c: wh.x1, at: -2.3, w: 5.8, y: dh.top + 0.85, h: 1.3, glass },
      { axis: 'x', c: wh.z1, at: -0.6, w: 4, y: dh.top + 0.85, h: 1.3, glass },
    ],
    inside: L.inside,
    outside: L.house,
  });
  n.push(...shell.map((w, k) => (w.id ? w : { ...w, id: `${id}-wall-${k + 1}` })));
  // the deckhouse's roof (the wheelhouse's floor and the funnels' strip) with the stair's hole;
  // the stair up inside along the starboard side, rising forward from by the aft door
  const sx = [1.75, 2.85];
  const run = (dh.top - D) * 1.55;
  const sz1 = 0.6;
  const sz0 = sz1 - run;
  n.push(
    ...union(
      [[dh.x0, dh.z0, dh.x1, dh.z1]],
      [[sx[0], sz0, sx[1], sz1]],
      dh.top - 0.2,
      dh.top,
      L.house,
    ).map((b, k) => ({ id: `${id}-house-top-${k + 1}`, ...b })),
  );
  n.push({
    type: 'stairs',
    id: `${id}-stairs`,
    color: L.steel,
    pos: [(sx[0] + sx[1]) / 2, D, (sz0 + sz1) / 2],
    yaw: 180,
    size: [sx[1] - sx[0], dh.top - D, run],
    thickness: 0.15,
  });
  n.push(
    ...railing(`${id}-stairs-rail`, [sx[0] - 0.05, sz1], [sx[0] - 0.05, sz0], D, L.steel, dh.top),
  );
  // the deckhouse's red band, the wheelhouse's roof with its sun visor over the front glass
  ided(
    'house-band',
    drawn(
      dh.x0 - 0.13,
      dh.z0 - 0.13,
      dh.x1 + 0.13,
      dh.z1 + 0.13,
      dh.top - 0.35,
      dh.top - 0.1,
      L.boot,
    ),
  );
  ided(
    'wheelhouse-roof',
    box(wh.x0 - 0.25, wh.z0 - 0.25, wh.x1 + 0.25, wh.z1 + 0.25, wh.top, wh.top + 0.15, L.house),
  );
  ided(
    'visor',
    drawn(
      wh.x0 - 0.1,
      wh.z0 - 0.9,
      wh.x1 + 0.1,
      wh.z0 - 0.25,
      wh.top - 0.05,
      wh.top + 0.05,
      L.house,
      { pitch: -8 },
    ),
  );
  ided(
    'wheelhouse-band',
    drawn(
      wh.x0 - 0.28,
      wh.z0 - 0.28,
      wh.x1 + 0.28,
      wh.z1 + 0.28,
      wh.top + 0.15,
      wh.top + 0.3,
      L.boot,
    ),
  );
  // on its roof: the fire monitor forward, the mast with the radar's scanner and lights
  const rt = wh.top + 0.3;
  ided('monitor-base', drawn(-0.35, wh.z0 + 0.3, 0.35, wh.z0 + 1.0, rt, rt + 0.5, L.boot));
  ided(
    'monitor-barrel',
    along([0, rt + 0.75, wh.z0 + 0.7], [0, rt + 1.0, wh.z0 - 0.4], 0.16, 0.16, L.boot),
  );
  for (const s of [-1, 1])
    ided(
      `mast-leg-${s < 0 ? 'p' : 's'}`,
      along([s * 1.1, rt, -1.2], [s * 0.15, rt + 3.4, -1.2], 0.12, 0.12, L.house),
    );
  ided('mast-yard', drawn(-1.3, -1.28, 1.3, -1.12, rt + 2.4, rt + 2.52, L.house));
  ided('radar', drawn(-1.0, -1.35, 1.0, -1.05, rt + 3.45, rt + 3.6, L.steel));
  ided('radar-post', drawn(-0.08, -1.28, 0.08, -1.12, rt + 3.3, rt + 3.45, L.steel));
  ided('mast-light', drawn(-0.1, -1.3, 0.1, -1.1, rt + 3.6, rt + 3.8, '#c23a2a'));
  ided('searchlight', drawn(-1.6, wh.z0 + 0.1, -1.1, wh.z0 + 0.6, rt, rt + 0.35, L.steel));
  // twin funnels on the deckhouse's roof aft of the wheelhouse, banded, black topped
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'p' : 's';
    n.push({
      type: 'cylinder',
      id: `${id}-funnel-${k}`,
      pos: [s * 2.55, dh.top, 1.55],
      radius: 0.38,
      height: 3.3,
      sides: 10,
      color: L.house,
    });
    n.push({
      type: 'cylinder',
      id: `${id}-funnel-${k}-band`,
      pos: [s * 2.55, dh.top + 2.2, 1.55],
      radius: 0.4,
      height: 0.4,
      sides: 10,
      color: L.boot,
      collide: false,
    });
    n.push({
      type: 'cylinder',
      id: `${id}-funnel-${k}-top`,
      pos: [s * 2.55, dh.top + 3.3, 1.55],
      radius: 0.36,
      height: 0.35,
      sides: 10,
      color: L.hull,
      collide: false,
    });
  }

  // ---------------------------------------------------------------- deck gear
  // the towing arch over the aft deck: solid legs inside the bulwark, its beam drawn (nobody
  // stands on it)
  for (const s of [-1, 1])
    ided(
      `arch-leg-${s < 0 ? 'p' : 's'}`,
      box(s * 3.9 - 0.15, 8.35, s * 3.9 + 0.15, 8.65, D, D + 3.4, L.boot),
    );
  ided('arch-beam', drawn(-4.05, 8.32, 4.05, 8.68, D + 3.4, D + 3.75, L.boot));
  put('towing-winch', 0, 4.6, 'winch', 180);
  put('h-bitt', 0, 10.4, 'h-bitt');
  put('h-bitt', 0, -9.6, 'bitt-fwd', 180);
  put('table-and-chairs', -1.4, -3.4, 'mess-table', 0);
  put('sink-counter', -0.4, -5.6, 'galley', 0);
  ided('hatch-aft', box(-3.6, 9.6, -2.4, 11, D, D + 0.5, L.steel));

  // ---------------------------------------------------------------- her name
  // on the bulwark's outside forward on both sides, and across the stern (the fender belt
  // has the hull's side below)
  for (const s of [-1, 1])
    n.push(
      ...paint(name, {
        at: [s * (hx + 0.02), D + 0.3, -4],
        out: [s, 0],
        cell: 0.1,
        color: L.letters,
      }),
    );
  n.push(
    ...paint(name, { at: [0, D + 0.3, stern + 0.02], out: [0, 1], cell: 0.1, color: L.letters }),
  );
  return n;
}
