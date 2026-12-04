// The Port's Dorms (roadmap PT-9; the image's Worker Barracks), used by gen-port.mjs: the
// image's three long blocks round a courtyard. Each block is built in its own frame (x along
// its length, z across it with +z to the courtyard, origin at its middle on the ground) and
// turned to the image's angle.
//
// No two blocks or floors alike (the user's call: less symmetry, more tactical):
// - Each block's corridor runs in segments either side of a full-depth hub, offset from one
//   another, so no line runs a block's length; rooms of mixed sizes off them.
// - North block: its stairwell at the west end (where the skybridge lands), the rec room and
//   lounge in its hub, the infirmary; its second stairwell short of the east end, a room beyond.
// - South block: a stairwell at its east end and another in its hub; an outside gallery
//   along its courtyard side upstairs, motel-style, up an outside stair: the fast, exposed way
//   up against the hidden ones.
// - West block: the mess hall downstairs; a stairwell at its south end and one in its hub;
//   the skybridge from its upstairs lobby over the corner to the north block.
// - The courtyard: drying sheds, a smoking shelter, planter walls and a minibus, so crossing
//   it is cover to cover.
//
// No loot yet: loot comes last, from the user.
import { box, drawn, prefab } from './mapkit/nodes.mjs';
import { roomWalls, union } from './mapkit/rooms.mjs';

const ided = (id, node) => ({ id, ...node });
const G = 3.4; // the ground floor's ceiling
const U = 3.6; // the upper floor
const UT = 7; // its ceiling, the roof
const C2 = 1.2; // half a corridor's width
const RUN = 6; // a flight's length

/**
 * Each block's plan: its stairs (a lane, the flight's z, rising +z or −z, which side of the
 * lane is open), and per floor its halls (full-depth rooms) and corridor segments, each side's
 * rooms as [width, kind].
 */
function plans(hx, hz) {
  return {
    bn: {
      stairs: [
        { k: 'w', lane: [-hx + 0.2, -hx + 2.4], fz: [-1, 5], dir: -1, open: 1 },
        { k: 'e', lane: [17.7, 19.9], fz: [-6.5, -0.5], dir: 1, open: 1 },
      ],
      floors: [
        {
          halls: [
            { x0: -hx, x1: -hx + 6, kind: 'stairs', doors: [['z', -hx, -5]] },
            { x0: -2, x1: 6, kind: 'rec', doors: [['x', hz, 2]] },
            { x0: 17.5, x1: 23.5, kind: 'stairs', doors: [['x', hz, 21.5]] },
            { x0: 23.5, x1: hx, kind: 'store', doors: [['z', hx, -1]] },
          ],
          segs: [
            {
              x0: -hx + 6,
              x1: -2,
              cz: -1.6,
              n: [
                [5.5, 'dorm'],
                [5.5, 'dorm'],
                [4.5, 'wash'],
                [5.975, 'dorm'],
              ],
              s: [
                [7, 'dorm'],
                [7, 'dorm'],
                [7.475, 'dorm'],
              ],
            },
            {
              x0: 6,
              x1: 17.5,
              cz: 1.6,
              n: [
                [5.75, 'infirmary'],
                [5.75, 'infirmary'],
              ],
              s: [
                [3.8, 'laundry'],
                [3.8, 'store'],
                [3.9, 'laundry'],
              ],
            },
          ],
        },
        {
          halls: [
            { x0: -hx, x1: -hx + 6, kind: 'stairs' },
            { x0: -2, x1: 6, kind: 'lounge' },
            { x0: 17.5, x1: 23.5, kind: 'stairs' },
            { x0: 23.5, x1: hx, kind: 'lounge' },
          ],
          segs: [
            {
              x0: -hx + 6,
              x1: -2,
              cz: -1.6,
              n: [
                [5.5, 'dorm'],
                [4.5, 'wash'],
                [5.5, 'dorm'],
                [5.975, 'dorm'],
              ],
              s: [
                [7.475, 'dorm'],
                [7, 'dorm'],
                [7, 'dorm'],
              ],
            },
            {
              x0: 6,
              x1: 17.5,
              cz: 1.6,
              n: [
                [5.75, 'dorm'],
                [5.75, 'dorm'],
              ],
              s: [
                [3.8, 'single'],
                [3.8, 'store'],
                [3.9, 'single'],
              ],
            },
          ],
        },
      ],
    },
    bs: {
      stairs: [
        { k: 'e', lane: [hx - 2.4, hx - 0.2], fz: [-5, 1], dir: 1, open: 0 },
        { k: 'hub', lane: [-11.8, -9.6], fz: [0.5, 6.5], dir: -1, open: 1 },
      ],
      gallery: { x0: -27.5, x1: hx - 6 },
      floors: [
        {
          halls: [
            {
              x0: -12,
              x1: -4,
              kind: 'entry',
              doors: [
                ['x', hz, -6],
                ['x', -hz, -5.2],
              ],
            },
            { x0: hx - 6, x1: hx, kind: 'stairs', doors: [['z', hx, 5]] },
          ],
          segs: [
            {
              x0: -hx,
              x1: -12,
              cz: -1.4,
              endDoor: true,
              n: [
                [5.5, 'dorm'],
                [6, 'wash'],
                [5.975, 'dorm'],
              ],
              s: [
                [8.7, 'dorm'],
                [8.775, 'dorm'],
              ],
            },
            {
              x0: -4,
              x1: hx - 6,
              cz: 1.4,
              n: [
                [7, 'dorm'],
                [6.5, 'dorm'],
                [7, 'dorm'],
                [6.975, 'dorm'],
              ],
              s: [
                [4.5, 'lockers'],
                [4.5, 'wash'],
                [5, 'lockers'],
                [4.5, 'store'],
                [4.5, 'single'],
                [4.475, 'single'],
              ],
            },
          ],
        },
        {
          halls: [
            { x0: -12, x1: -4, kind: 'stairs', doors: [['x', hz, -6]] },
            { x0: hx - 6, x1: hx, kind: 'stairs' },
          ],
          segs: [
            {
              x0: -hx,
              x1: -12,
              cz: -1.4,
              gallery: true,
              n: [
                [5.975, 'dorm'],
                [6, 'dorm'],
                [5.5, 'wash'],
              ],
              s: [
                [8.775, 'dorm'],
                [8.7, 'dorm'],
              ],
            },
            {
              x0: -4,
              x1: hx - 6,
              cz: 1.4,
              gallery: true,
              n: [
                [6.975, 'dorm'],
                [7, 'dorm'],
                [6.5, 'store'],
                [7, 'dorm'],
              ],
              s: [
                [4.5, 'single'],
                [4.5, 'single'],
                [5, 'single'],
                [4.5, 'wash'],
                [4.5, 'single'],
                [4.475, 'single'],
              ],
            },
          ],
        },
      ],
    },
    bw: {
      stairs: [
        { k: 's', lane: [-hx + 0.2, -hx + 2.4], fz: [-5, 1], dir: 1, open: 1 },
        { k: 'hub', lane: [11.6, 13.8], fz: [1, 7], dir: -1, open: 0 },
      ],
      floors: [
        {
          halls: [
            { x0: -hx, x1: -hx + 6, kind: 'stairs', doors: [['z', -hx, 5]] },
            { x0: -hx + 6, x1: 6, kind: 'mess', doors: [['x', hz, -10]] },
            { x0: 6, x1: 14, kind: 'entry', doors: [['x', hz, 8.5]] },
          ],
          segs: [
            {
              x0: 14,
              x1: hx,
              cz: -1,
              endDoor: true,
              n: [
                [8.4, 'kitchen'],
                [8.425, 'store'],
              ],
              s: [
                [6, 'wash'],
                [5, 'store'],
                [5.825, 'lockers'],
              ],
            },
          ],
        },
        {
          halls: [
            { x0: -hx, x1: -hx + 6, kind: 'stairs' },
            { x0: 6, x1: 14, kind: 'stairs' },
          ],
          segs: [
            {
              x0: -hx + 6,
              x1: 6,
              cz: 1.5,
              n: [
                [7.5, 'dorm'],
                [7.5, 'dorm'],
                [7.5, 'wash'],
                [8.325, 'dorm'],
              ],
              s: [
                [5, 'single'],
                [5, 'single'],
                [5, 'dorm'],
                [5, 'single'],
                [5, 'single'],
                [5.825, 'dorm'],
              ],
            },
            {
              x0: 14,
              x1: hx,
              cz: -1.5,
              n: [
                [5.6, 'dorm'],
                [5.6, 'dorm'],
                [5.625, 'store'],
              ],
              s: [
                [4, 'lobby'],
                [6, 'dorm'],
                [6.825, 'dorm'],
              ],
            },
          ],
        },
      ],
    },
  };
}

/**
 * One dorm block, L × D, its plan by id ('bn', 'bs', 'bw'); `extra` openings (the
 * skybridge's) go in with the rest.
 * @param {{ C: Record<string, any>, id: string, L: number, D: number,
 *   extra?: Record<string, any>[] }} o
 */
export function barracksBlock({ C, id, L, D, extra = [] }) {
  const n = [];
  const steel = C.fence;
  const glass = C['ship-glass'];
  const door = (name) => ({ color: steel, name });
  const [hx, hz] = [L / 2, D / 2];
  const plan = plans(hx, hz)[id];
  const rooms = [];
  const openings = [...extra];
  const furnish = [];

  plan.floors.forEach((fl, f) => {
    const [yb, yt] = f ? [U, UT] : [0, G];
    const tag = f ? 'upper' : 'ground';
    // halls: full depth; their own doors and windows; through to an adjoining hall
    fl.halls.forEach((h, k) => {
      rooms.push({ r: [h.x0, -hz, h.x1, hz], yb, yt });
      for (const [axis, c, at] of h.doors ?? [])
        openings.push({
          axis,
          c,
          at,
          w: 1.4,
          y: yb,
          h: 2.3,
          door: door(`Dorms ${id} ${h.kind} ${tag}`),
        });
      const next = fl.halls[k + 1];
      if (next && next.x0 === h.x1)
        openings.push({ axis: 'z', c: h.x1, at: 0, w: 2.2, y: yb, h: 2.3 });
      if (h.kind !== 'stairs')
        openings.push({
          axis: 'x',
          c: -hz,
          at: (h.x0 + h.x1) / 2,
          w: 2.4,
          y: yb + 0.9,
          h: 1.3,
          glass,
        });
      furnish.push({ kind: h.kind, r: [h.x0, -hz, h.x1, hz], y: yb, f });
    });
    // corridor segments: the corridor, rooms off both sides, through to the halls at its ends
    for (const s of fl.segs) {
      const [z0, z1] = [s.cz - C2, s.cz + C2];
      rooms.push({ r: [s.x0, z0, s.x1, z1], yb, yt });
      for (const h of fl.halls)
        if (h.x1 === s.x0 || h.x0 === s.x1)
          openings.push({
            axis: 'z',
            c: h.x1 === s.x0 ? s.x0 : s.x1,
            at: s.cz,
            w: 2.2,
            y: yb,
            h: 2.2,
          });
      if (s.endDoor && !f)
        openings.push({
          axis: 'z',
          c: s.x0 === -hx ? -hx : hx,
          at: s.cz,
          w: 1.4,
          y: 0,
          h: 2.3,
          door: door(`Dorms ${id} end`),
        });
      // the doors: north ones at alternating ends; each south one at whichever end of its
      // room keeps it 1.6 m from every north one, as two open leaves face to face would close
      // the corridor
      const northDoors = [];
      for (const [side, list] of [
        ['n', s.n],
        ['s', s.s],
      ]) {
        let x = s.x0;
        list.forEach(([w, kind], k) => {
          const [x0, x1] = [x, x + w];
          x = x1;
          const r = side === 'n' ? [x0, -hz, x1, z0] : [x0, z1, x1, hz];
          rooms.push({ r, yb, yt });
          let at = k % 2 ? x1 - 1 : x0 + 1;
          if (side === 'n') northDoors.push(at);
          else {
            const clear = (t) => northDoors.every((d) => Math.abs(d - t) >= 1.6);
            at = [x1 - 1, x0 + 1, (x0 + x1) / 2].find(clear) ?? x1 - 1;
          }
          openings.push({
            axis: 'x',
            c: side === 'n' ? z0 : z1,
            at,
            w: 1,
            y: yb,
            h: 2.1,
            door: door(`Dorms ${id} ${tag} ${side}${k + 1}`),
          });
          if (s.gallery && f && side === 's') {
            // the courtyard-side rooms upstairs open onto the gallery too
            openings.push({
              axis: 'x',
              c: hz,
              at: x0 + 1,
              w: 1,
              y: yb,
              h: 2.1,
              door: door(`Dorms ${id} gallery ${k + 1}`),
            });
            openings.push({ axis: 'x', c: hz, at: x1 - 1.6, w: 1.6, y: yb + 0.9, h: 1.3, glass });
          } else if (kind !== 'lobby')
            // (the lobby's outer wall has the skybridge's opening instead)
            openings.push({
              axis: 'x',
              c: side === 'n' ? -hz : hz,
              at: (x0 + x1) / 2,
              w: Math.min(2, w - 1.4),
              y: yb + 0.9,
              h: 1.3,
              glass,
            });
          furnish.push({ kind, r, y: yb, side, f });
        });
      }
    }
  });
  n.push(...roomWalls({ rooms, openings, inside: C['ship-inside'], outside: C.barracks }));

  // The upper floor (holed over the flights), the roof.
  const holes = plan.stairs.map((s) => [s.lane[0], s.fz[0], s.lane[1], s.fz[1]]);
  n.push(
    ...union([[-hx, -hz, hx, hz]], holes, G, U, C.deck).map((b, k) =>
      ided(`${id}-floor-${k + 1}`, b),
    ),
  );
  n.push(
    ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.3, UT, UT + 0.3, C.barracks)),
  );

  // The stairs: each flight walled on its open side below, railed round its hole above.
  for (const s of plan.stairs) {
    const [l0, l1] = s.lane;
    n.push({
      type: 'stairs',
      id: `${id}-stairs-${s.k}`,
      color: steel,
      pos: [(l0 + l1) / 2, 0, (s.fz[0] + s.fz[1]) / 2],
      yaw: s.dir > 0 ? 0 : 180,
      size: [l1 - l0, U, RUN],
    });
    const wx = s.open ? [l1, l1 + 0.1] : [l0 - 0.1, l0];
    n.push(ided(`${id}-stairs-${s.k}-wall`, box(wx[0], s.fz[0], wx[1], s.fz[1], 0, G, steel)));
    n.push(
      ided(`${id}-stairs-${s.k}-rail`, box(wx[0], s.fz[0], wx[1], s.fz[1], U, U + 1.1, C.crane)),
    );
    const zFoot = s.dir > 0 ? s.fz[0] : s.fz[1];
    n.push(
      ided(
        `${id}-stairs-${s.k}-rail-foot`,
        box(l0, zFoot - 0.05, l1, zFoot + 0.05, U, U + 1.1, C.crane),
      ),
    );
  }

  // The south block's gallery: a walkway along the courtyard side upstairs, the outside stair
  // up its west end (rising west onto a landing), columns under it, railed.
  if (plan.gallery) {
    const { x0: g0, x1: g1 } = plan.gallery;
    const [ga, gb] = [hz + 0.1, hz + 2.2];
    n.push(ided(`${id}-gallery`, box(g0, ga, g1, gb, U - 0.2, U, C.deck)));
    n.push(ided(`${id}-gallery-landing`, box(g0, gb, g0 + 2, gb + 2.3, U - 0.2, U, C.deck)));
    n.push({
      type: 'stairs',
      id: `${id}-gallery-stairs`,
      color: steel,
      pos: [g0 + 5, 0, gb + 1.15],
      yaw: -90,
      size: [2.3, U, RUN],
    });
    // the stair walled both sides (a drop under the gallery one side, the yard the other)
    n.push(
      ided(
        `${id}-gallery-stairs-side-o`,
        box(g0 + 2, gb + 2.3, g0 + 8, gb + 2.4, 0, U + 1.1, steel),
      ),
    );
    n.push(
      ided(`${id}-gallery-stairs-side-i`, box(g0 + 2, gb - 0.1, g0 + 8, gb, 0, U - 0.2, steel)),
    );
    n.push(ided(`${id}-gallery-rail`, box(g0 + 2, gb - 0.1, g1, gb, U, U + 1.1, C.crane)));
    n.push(ided(`${id}-gallery-rail-e`, box(g1 - 0.1, ga, g1, gb - 0.1, U, U + 1.1, C.crane)));
    n.push(ided(`${id}-landing-rail-w`, box(g0, ga, g0 + 0.1, gb + 2.3, U, U + 1.1, C.crane)));
    n.push(
      ided(`${id}-landing-rail-o`, box(g0 + 0.1, gb + 2.2, g0 + 2, gb + 2.3, U, U + 1.1, C.crane)),
    );
    for (let k = 0; k < 7; k++) {
      const x = g0 + 9 + (k * (g1 - g0 - 10)) / 6;
      n.push(
        ided(
          `${id}-gallery-column-${k + 1}`,
          box(x - 0.15, gb - 0.4, x + 0.15, gb - 0.1, 0, U - 0.2, steel),
        ),
      );
    }
  }

  // Furnishings by kind (no loot).
  const put = (name, x, z, pid, yaw = 0, y = 0) => n.push(prefab(name, x, z, { id: pid, yaw }, y));
  furnish.forEach(({ kind, r: [x0, z0, x1, z1], y, side, f }, j) => {
    const pid = `${id}-${f ? 'u' : 'g'}${j + 1}`;
    const south = side === 's';
    const back = south ? z1 - 1.2 : z0 + 1.2;
    const wallZ = south ? z1 - 0.4 : z0 + 0.4;
    const yaw = south ? 180 : 0;
    const mx = (x0 + x1) / 2;
    if (kind === 'dorm') {
      put('bunk-bed', x0 + 1, back, `${pid}-bunk-1`, yaw, y);
      if (x1 - x0 > 5) put('bunk-bed', x1 - 1, back, `${pid}-bunk-2`, yaw, y);
    } else if (kind === 'single') put('bunk-bed', mx, back, `${pid}-bunk`, yaw, y);
    else if (kind === 'wash') {
      put('toilet', x0 + 1, south ? z1 - 0.5 : z0 + 0.5, `${pid}-toilet-1`, yaw, y);
      put('toilet', x0 + 2.3, south ? z1 - 0.5 : z0 + 0.5, `${pid}-toilet-2`, yaw, y);
    } else if (kind === 'infirmary') {
      put('exam-bed', x0 + 1.2, back, `${pid}-bed`, 0, y);
      put('medicine-cabinet', x1 - 1, z0 + 0.15, `${pid}-cabinet`, 0, y);
      put('medical-crate', (x0 + x1) / 2 + 0.4, z0 + 0.5, `${pid}-crate`, 0, y);
    } else if (kind === 'laundry' || kind === 'store')
      put('metal-shelving', mx, wallZ, `${pid}-shelf`, yaw, y);
    else if (kind === 'lockers') put('locker-bank', mx, wallZ, `${pid}-lockers`, yaw, y);
    else if (kind === 'kitchen') {
      // 0.42: the worktop overhangs the run's back by 1 cm; at 0.4 it sank into a window sill
      // at the same height and the two tops tore (coplanar-faces.mjs)
      put('kitchen-run', mx, z0 + 0.42, `${pid}-kitchen`, 0, y);
      put('fridge-v2', x1 - 0.8, z0 + 0.8, `${pid}-fridge`, 0, y);
    } else if (kind === 'rec') {
      put('pool-table', mx, -4.5, `${pid}-pool`, 90, y);
      put('foosball-table', mx, 4.5, `${pid}-foosball`, 0, y);
      put('arcade-cabinet', x1 - 0.6, z0 + 0.6, `${pid}-arcade`, 0, y);
    } else if (kind === 'lounge') {
      put('couch', mx, z0 + 1, `${pid}-couch`, 0, y);
      put('table-and-chairs', mx, 4.5, `${pid}-table`, 0, y);
    } else if (kind === 'mess') {
      for (let c = 0; c < 3; c++)
        for (const zz of [-4, 4])
          put(
            'food-court-table',
            x0 + 6 + c * 9,
            zz,
            `${pid}-table-${c}-${zz > 0 ? 's' : 'n'}`,
            0,
            y,
          );
      put('bar-counter', x1 - 2.6, z0 + 1, `${pid}-counter`, 0, y);
    } else if (kind === 'entry') put('mall-bench', mx, z0 + 0.8, `${pid}-bench`, 0, y);
    else if (kind === 'lobby') put('vending-machine', x0 + 0.6, z0 + 0.6, `${pid}-vending`, 0, y);
  });
  return n;
}

/**
 * The skybridge between the west block's upstairs lobby and the north block's stairwell, in
 * the map, enclosed and glazed, on columns; and the courtyard's cover.
 * @param {{ C: Record<string, any>, x0: number, x1: number, z: number,
 *   yard: [number, number, number, number] }} o the bridge's ends (x) and middle (z); the
 *   courtyard's rectangle in the map
 */
export function dormsYard({ C, x0, x1, z, yard }) {
  const n = [];
  const glass = C['ship-glass'];
  const [z0, z1] = [z - 1.5, z + 1.5];
  const [b0, b1] = [x0 + 0.1, x1 - 0.1];
  n.push(ided('sky-floor', box(b0, z0, b1, z1, U - 0.2, U, C.deck)));
  n.push(
    ...roomWalls({
      rooms: [{ r: [b0, z0, b1, z1], yb: U, yt: U + 2.6 }],
      openings: [
        { axis: 'z', c: b0, at: z, w: 2.6, y: U, h: 2.4 },
        { axis: 'z', c: b1, at: z, w: 2.6, y: U, h: 2.4 },
        { axis: 'x', c: z0, at: (b0 + b1) / 2, w: b1 - b0 - 3, y: U + 0.9, h: 1.3, glass },
        { axis: 'x', c: z1, at: (b0 + b1) / 2, w: b1 - b0 - 3, y: U + 0.9, h: 1.3, glass },
      ],
      inside: C['ship-inside'],
      outside: C.barracks,
    }).map((w, k) => ({ ...w, id: `sky-wall-${k + 1}` })),
  );
  n.push(ided('sky-roof', box(b0, z0 - 0.2, b1, z1 + 0.2, U + 2.6, U + 2.85, C.barracks)));
  const mid = (b0 + b1) / 2;
  for (const [k, zz] of [
    ['n', z0 + 0.35],
    ['s', z1 - 0.35],
  ])
    n.push(
      ided(
        `sky-column-${k}`,
        box(mid - 0.25, zz - 0.25, mid + 0.25, zz + 0.25, 0, U - 0.2, C.fence),
      ),
    );

  // The courtyard: drying sheds (roofs on posts), the smoking shelter, planter walls, a minibus.
  const [yx0, yz0, yx1, yz1] = yard;
  const at = (fx, fz) => [yx0 + fx * (yx1 - yx0), yz0 + fz * (yz1 - yz0)];
  const shed = (k, [cx, cz]) => {
    for (const [p, dx, dz] of [
      [1, -2.8, -1.3],
      [2, 2.8, -1.3],
      [3, -2.8, 1.3],
      [4, 2.8, 1.3],
    ])
      n.push(
        ided(
          `yard-shed-${k}-post-${p}`,
          box(cx + dx - 0.1, cz + dz - 0.1, cx + dx + 0.1, cz + dz + 0.1, 0, 2.6, C.fence),
        ),
      );
    n.push(
      ided(`yard-shed-${k}-roof`, box(cx - 3.1, cz - 1.6, cx + 3.1, cz + 1.6, 2.6, 2.75, C.shed)),
    );
    n.push(
      ided(`yard-shed-${k}-back`, box(cx - 2.7, cz - 1.5, cx + 2.7, cz - 1.3, 0, 2.2, C.shed)),
    );
    n.push(
      ided(
        `yard-shed-${k}-lines`,
        drawn(cx - 2.7, cz - 0.6, cx + 2.7, cz + 0.6, 1.7, 1.72, '#d9d4c7'),
      ),
    );
  };
  shed(1, at(0.25, 0.3));
  shed(2, at(0.62, 0.7));
  n.push(prefab('ad-shelter', ...at(0.08, 0.72), { id: 'yard-smoking-shelter', yaw: 90 }));
  for (const [k, fx, fz, w, d] of [
    [1, 0.42, 0.6, 6, 1.2],
    [2, 0.8, 0.3, 1.2, 6],
    [3, 0.47, 0.22, 1.2, 4],
  ]) {
    const [cx, cz] = at(fx, fz);
    n.push(
      ided(
        `yard-planter-${k}`,
        box(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, 0, 1, C.concrete),
      ),
    );
  }
  n.push(
    prefab('city-bus', ...at(0.9, 0.62), {
      id: 'yard-minibus',
      colors: { paint: '#d8d4c8', 'paint-dark': '#a9a59b' },
    }),
  );
  return n;
}
