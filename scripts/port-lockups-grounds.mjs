// The lockup court's grounds (docs/exteriors.md → Grounds round a building), used by
// gen-port.mjs. In the warehouse's frame, as the court is (port-lockups.mjs):
//
// - The scrap compound south of the motor works, out to the long avenue: palisade round it,
//   its gate from the works' south door and a vehicle gate onto the avenue. Crushed cars
//   stacked three high (above the eye) and a stripped car up on axle stands set as a maze,
//   so the way from gate to gate weaves; scrap tires, an engine, waste oil. The
//   alley along the warehouse runs on past its west side to the avenue.
// - The court: a lockup tenant's van parked beside the skip, breaking its long lines; the
//   lockups' fronts and the works' court door kept clear.
// - The cold store's apron: KEEP CLEAR hatching painted on it, so the rule reads on the
//   ground (port-lockups.mjs keeps it clear).
// - By the works' road door: worn tires stacked, the door kept clear.
import { along, drawn, prefab } from './mapkit/nodes.mjs';

const YELLOW = '#c9a227';
// the crushed cars' old paint, one per car in a stack
const PAINTS = ['#5f7b8c', '#8a3b2e', '#c9c6bd', '#4f5f4c', '#7a6a3a'];

export function lockupGrounds() {
  const n = [];
  let k = 0;
  const add = (node, name) => n.push({ id: `court-gr-${name}-${++k}`, ...node });
  const put = (name, x, z, id, yaw = 0, y = 0, extra = {}) =>
    n.push(prefab(name, x, z, { id: `court-gr-${id}`, ...(yaw ? { yaw } : {}), ...extra }, y));

  // ---------------------------------------------------------------- the scrap compound
  const [X0, Z0, Z1] = [57.6, 40.0, 49.3];
  const P = 3.1; // a palisade panel
  // north side: its gate in line with the works' south door
  [0, 1, 3, 4].forEach((i) =>
    put('palisade-fence', X0 + P * (i + 0.5), Z0, `scrap-fence-n-${i + 1}`),
  );
  // south side onto the avenue: the vehicle gate
  [0, 1, 2, 4].forEach((i) =>
    put('palisade-fence', X0 + P * (i + 0.5), Z1, `scrap-fence-s-${i + 1}`),
  );
  // the ends
  for (const [side, x] of [
    ['w', X0],
    ['e', X0 + P * 5],
  ])
    [0, 1, 2].forEach((i) =>
      put('palisade-fence', x, Z0 + P * (i + 0.5), `scrap-fence-${side}-${i + 1}`, 90),
    );
  // crushed cars in stacks three high, square, so their sides are sheer (never a ladder),
  // and the stripped car: a maze between the gates. Nothing over a meter tall stands within
  // a climb of a stack.
  const stack = (id, x, z, yaw, high = 3) => {
    for (let i = 0; i < high; i++)
      put('crushed-car', x, z, `${id}-${i + 1}`, yaw, i * 0.7, {
        colors: { paint: PAINTS[(i + id.length) % PAINTS.length] },
      });
  };
  stack('scrap-a', 59.6, 45.2, 0);
  stack('scrap-b', 64.2, 47.3, 90);
  stack('scrap-c', 71.3, 43.0, 0);
  put('car-on-stands', 66.0, 43.2, 'stands-car', 90);
  put('tire-stack', 62.0, 41.0, 'scrap-tires-1');
  put('tire-stack', 62.7, 41.1, 'scrap-tires-2');
  put('tire-stack', 62.3, 41.7, 'scrap-tires-3');
  put('engine-stand', 69.0, 47.6, 'scrap-engine');
  put('spill-pallet-drums', 72.1, 47.8, 'scrap-oil');

  // ---------------------------------------------------------------- the court and the road door
  put('box-van', 66.6, 15.5, 'tenant-van');
  put('tire-stack', 73.2, 25.3, 'road-tires-1');
  put('tire-stack', 73.2, 32.2, 'road-tires-2');

  // ---------------------------------------------------------------- the apron's hatching
  const [ax0, az0, ax1, az1] = [57.2, -6.4, 69.5, 2.4];
  const y = [0.04, 0.05];
  const w = 0.15;
  add(drawn(ax0, az0, ax1, az0 + w, ...y, YELLOW), 'keep-clear');
  add(drawn(ax0, az1 - w, ax1, az1, ...y, YELLOW), 'keep-clear');
  add(drawn(ax1 - w, az0 + w, ax1, az1 - w, ...y, YELLOW), 'keep-clear');
  // the hatch: criss-cross diagonals inside the outline, each clipped to it
  const [hx0, hx1, hz0, hz1] = [ax0 + w, ax1 - w, az0 + w, az1 - w];
  const clip = (xa, dir) => {
    // the line x = xa + dir * (z - hz0), kept within [hx0, hx1]
    let [za, zb] = [hz0, hz1];
    const xAt = (z) => xa + dir * (z - hz0);
    for (const [lim, lo] of [
      [hx0, true],
      [hx1, false],
    ]) {
      const zc = hz0 + (lim - xa) / dir;
      const insideAtA = lo ? xAt(za) >= lim : xAt(za) <= lim;
      if (zc > za && zc < zb) {
        if (insideAtA) zb = zc;
        else za = zc;
      } else if (!insideAtA) return null;
    }
    return zb - za > 0.3
      ? [
          [xAt(za), za],
          [xAt(zb), zb],
        ]
      : null;
  };
  // the second way 1.2 cm over the first: crossing lines never at one height
  for (const dir of [1, -1])
    for (let xa = hx0 - (hz1 - hz0); xa < hx1 + (hz1 - hz0); xa += 1.8) {
      const seg = clip(xa, dir);
      if (seg)
        add(
          along(
            [seg[0][0], y[1] + (dir < 0 ? 0.012 : 0), seg[0][1]],
            [seg[1][0], y[1] + (dir < 0 ? 0.012 : 0), seg[1][1]],
            0.12,
            0.01,
            YELLOW,
          ),
          'keep-clear-hatch',
        );
    }
  return n;
}
