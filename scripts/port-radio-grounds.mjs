// The Radio Hut's field (roadmap PT-12b), used by gen-port.mjs, in map meters. The grass
// between the west woods, the north palisade, the hut and the ring road, on the way to the
// North extraction.
//
// - The feeder-cable works: the Substation's new cable to the hut and the checkpoint, trenched
//   along the ring road's north verge (where a cable runs). The run under the woods is
//   backfilled, its skip where it ends, across the line down the woods' edge; the open
//   section is the field's: its spoil heaped on the field side in two
//   heaps with a gap between them, site fence on the road side where the verge is narrowest,
//   the excavator at the dig face, the crew's van on the verge ahead of it, and the drum
//   trailer at the hut end paying the cable out. Every piece lies along the trench.
// - The laydown against the hut's west wall: the cable drums still to lay, the trench plates
//   and the bags for the drawpit, kept off the hut's doors (its road side).
// - The hut's front: the generator's diesel tank beside its door, end-on to the road, so
//   the apron facing the North extraction's road isn't bare.
// - The strip along the palisade stays open grass, its runs under the cap: the field reads as
//   a works on a verge, not a yard.
//
// No loot: loot is the user's to place.
import { drawn, prefab } from './mapkit/nodes.mjs';

/** The trench's line: from the woods' edge to the hut's south-west corner, 7.75 m off the road's middle. */
const TRENCH = [
  [147.8, 24.2],
  [162.5, 18.8],
  [179, 15.6],
];

/** The point `s` m along the trench and `off` m to its north (the field side), and the yaw along it. */
function along(s, off = 0) {
  let left = s;
  for (let k = 0; k < TRENCH.length - 1; k++) {
    const [[ax, az], [bx, bz]] = [TRENCH[k], TRENCH[k + 1]];
    const len = Math.hypot(bx - ax, bz - az);
    if (left <= len || k === TRENCH.length - 2) {
      const [dx, dz] = [(bx - ax) / len, (bz - az) / len];
      // north of an eastward line: (dz, −dx)
      const [x, z] = [ax + dx * left + dz * off, az + dz * left - dx * off];
      // a prefab's local +z lies along (sin yaw, cos yaw)
      const yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
      return {
        x: Math.round(x * 100) / 100,
        z: Math.round(z * 100) / 100,
        yaw: Math.round(yaw * 10) / 10,
      };
    }
    left -= len;
  }
  throw new Error('unreachable');
}

/** The Radio Hut's field, in map meters. */
export function radioGrounds() {
  const out = [];
  const put = (name, x, z, id, yaw = 0) =>
    out.push(prefab(name, x, z, { id: `rg-${id}`, ...(yaw ? { yaw } : {}) }));
  const on = (name, s, off, id, turn = 0) => {
    const p = along(s, off);
    put(name, p.x, p.z, id, Math.round((p.yaw + turn) * 10) / 10);
  };

  // ---------------------------------------------------------------- the works
  // the open trench: dug earth from the backfilled run to the dig face, drawn just over the
  // grass (above the paving's layer), walked over
  const [t0, t1] = [4, 19.6];
  const [m0, m1] = [along(t0), along(t1)];
  const mid = along((t0 + t1) / 2);
  const len = Math.hypot(m1.x - m0.x, m1.z - m0.z);
  out.push({
    id: 'rg-trench',
    ...drawn(-0.45, -len / 2, 0.45, len / 2, 0, 0.04, '#4a3b2c'),
    pos: [mid.x, 0, mid.z],
    yaw: mid.yaw,
  });
  // the skip where the backfilled run ends: what the reinstatement left over
  on('skip-bin', -6, 0, 'skip', 90);
  // the open trench's spoil, field side, a walk-through gap between the heaps
  on('spoil-heap', 7.5, 2.7, 'spoil-1');
  on('spoil-heap', 14.6, 2.7, 'spoil-2');
  // site fence on the road side of the open trench, two panels where the verge is narrowest
  on('site-fence', 9.4, -1.3, 'fence-1', 90);
  on('site-fence', 13.1, -1.3, 'fence-2', 90);
  // the excavator just past the dig face, the crew's van on the verge ahead of it
  on('mini-excavator', 21.6, 0.9, 'excavator', 180); // its bucket back over the trench
  on('box-van', 25.5, -1.6, 'crew-van');
  // the drum trailer at the hut end, paying the cable back along the trench
  on('cable-drum-trailer', 29.5, 3, 'drum-trailer');

  // ---------------------------------------------------------------- the laydown
  // against the hut's west wall (x 179.3), between the palisade and the hut's front
  // one row along the palisade side: the trench plates, the bags, the drums by the wall
  put('plate-stack', 171.6, 4.4, 'plates', 90);
  put('concrete-bag-pallet-1', 174, 4.4, 'bags');
  put('cable-drum', 176.8, 4.2, 'drum-1');
  put('cable-drum', 176.8, 6.6, 'drum-2');
  put('cable-drum-small', 177, 8.7, 'drum-small');

  // ---------------------------------------------------------------- the hut's front
  // the generator's diesel tank on its bund, beside the generator room's door (x 192.3),
  // end-on to the road so a tanker fills it from the kerb
  put('oil-tank-horizontal', 195.4, 14.8, 'diesel-tank', 90);

  return out;
}
