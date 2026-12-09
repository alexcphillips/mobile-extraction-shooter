// The berth's grounds (roadmap PT-12e, the cargo docks), used by gen-port.mjs, in the quay's
// frame as port-berth.mjs: x along the quay, z inland, the quay's edge at z 0. Dressed by
// what a break-bulk berth is, by area, nothing random (docs/exteriors.md → Grounds):
//
// - The west apron, between the shed's quay face and the water: cargo staged to go aboard
//   (timber, reels, a coil row, lashing gear), eye-height pieces from the water's side and
//   the shed's in turn. The shed's two big doors keep their lanes to the edge clear.
// - The middle apron, off the ship's superstructure: her hatch covers, lifted off the holds
//   being worked and set down two high on dunnage, staggered, with a forklift in the lane
//   between them and a gear container toward the stockyard.
// - The gangways' apron, between and under the cranes: what waits to go up each gangway
//   (stores, lashing gear), the gangway watch's booth, a reel stack under the east crane.
//   The last few meters before each stair's foot stay open: boarding is the exposed part.
// - Behind the shed: the trucks' side. A coil trailer backed onto the east truck door, a
//   reel laydown toward the Shipyard's trees, a skip against the wall; a timber truck
//   waiting on the docks road, outside the fence.
// - Bollards along the water and flood light masts.
//
// No loot: the user's.
import { box, prefab, r2 } from './mapkit/nodes.mjs';

/** The berth's grounds' nodes. */
export function berthGrounds() {
  const out = [];
  const put = (name, x, z, id, yaw = 0) =>
    out.push(prefab(name, x, z, { id: `bg-${id}`, ...(yaw ? { yaw } : {}) }));

  // bollards along the edge, clear of the gangways' stairs
  for (const [k, x] of [8, 28, 46, 66, 86, 112, 145].entries())
    put('quay-bollard', x, 1.4, `bollard-${k + 1}`);
  put('flood-light', 39, 2.2, 'flood-1');
  put('flood-light', 78, 9.5, 'flood-2');
  put('flood-light', 131, 19, 'flood-3');
  put('flood-light', 35, 45, 'flood-4');

  // ---------------------------------------------------------------- the west apron
  put('timber-package-stack', 5.5, 7.5, 'west-timber-1');
  put('paper-reel-stack', 11, 3.6, 'west-reels-1');
  put('steel-coil-row', 28, 9.6, 'west-coils');
  put('paper-reel-pair', 27, 4, 'west-reels-2');
  put('timber-package-stack', 43, 9.8, 'west-timber-2');
  put('lashing-cage', 51, 4, 'west-cage');
  put('paper-reel-stack', 54.6, 8.6, 'west-reels-3');

  // ---------------------------------------------------------------- the middle apron
  put('hatch-cover-stack', 66, 5.5, 'hatch-1');
  put('hatch-cover-stack', 83, 15, 'hatch-2');
  put('hatch-cover-stack', 68, 25, 'hatch-3', 3);
  put('hatch-cover', 84, 5.5, 'hatch-4');
  put('paper-reel-stack', 62, 15, 'mid-reels');
  put('forklift', 73.5, 12.5, 'mid-forklift', 80);
  put('shipping-container-closed-doors', 93, 26.5, 'mid-gear-container', 90);
  put('steel-coil-row', 77, 31, 'mid-coils');
  put('timber-package-stack', 100, 21.5, 'mid-timber');

  // ---------------------------------------------------------------- the gangways' apron
  put('crate-pallet', 100, 9.5, 'g3-stores-1');
  put('crate-pallet', 101.4, 9.8, 'g3-stores-2', 10);
  put('lashing-cage', 110.5, 7.5, 'g3-cage');
  put('guard-booth', 113, 15.5, 'gangway-watch', 180);
  put('pallet-stack-double', 131, 12, 'g2-pallets');
  put('lashing-cage', 132.6, 8.2, 'g2-cage', 90);
  put('sack-pallet', 147, 7, 'g1-stores-1');
  put('stock-cartons', 148.4, 7.2, 'g1-stores-2');
  put('paper-reel-stack', 150, 13.5, 'g1-reels');
  put('lashing-cage', 160.5, 9.5, 'g1-cage', 90);
  put('skip-bin', 111.5, 27.5, 'tower-skip', 90);
  put('box-van', 110, 34.5, 'tower-van', 90);

  // ---------------------------------------------------------------- behind the shed
  put('coil-trailer', 41, 45.6, 'coil-trailer');
  put('semi-tractor', 41, 55.8, 'coil-tractor');
  put('timber-package-stack', 31, 59, 'back-timber', 80);
  put('paper-reel-stack', 50, 50, 'back-reels-1');
  put('paper-reel-stack', 53.5, 55, 'back-reels-2');
  put('paper-reel-stack', 49.5, 59.5, 'back-reels-3');
  put('paper-reel-pair', 56, 46.5, 'back-reels-4');
  put('skip-bin', 34, 41, 'back-skip');
  // across the strip toward the Shipyard, where lines ran 80 m along the map's x
  put('paper-reel-stack', 45, 64.4, 'back-reels-5');
  put('paper-reel-stack', 76, 42.8, 'back-reels-6');
  put('hatch-cover-stack', 70, 40, 'hatch-5', 113.33); // north–south on the map
  put('timber-package-stack', 138, 26, 'east-timber', 113.33); // north–south on the map

  // ---------------------------------------------------------------- the docks road
  // A timber truck waiting for the berth, half on the road's east side (square to the map's
  // north, the road's line there), the west half left for traffic: it breaks the road's run
  // between the Container Yard and the berth.
  put('timber-trailer', 2.3, 31.35, 'road-trailer', -156.67);
  put('semi-tractor', -1.5, 22.54, 'road-tractor', -156.67);
  return out;
}

// ---------------------------------------------------------------- the berth's fence
// The berth's security fence (the user's call), in map meters: steel palisade, too tall to
// jump, along the docks road's east side from the quay's west end, round behind the shed
// and the reel laydown, north of the Shipyard's gas compound and trees, to its steel shed.
// The east stays open toward the East Quay and the stockyard, so the fence makes entries,
// not a trap. The ways through, each its own kind:
// - The vehicle gate off the docks road, opposite the shed's truck doors: heavy posts, the
//   gate man's booth inside, a barrier arm across the in lane; the out lane open (the AI's).
// - The staff gap near the quay: a bay left out (the AI's too).
// - A bay knocked flat by the gas compound (palisade-fence-down): walked over (the AI's too).
// - A climb further east: timber stacked against both sides, a vault over the top either
//   way: a player's way.
// Bays are chained, each starting where the last ended, so corners close: a run ends a
// hand's width short of its corner and the next turns from there.
const BAY = 3.12;
/** The fence's corners: runs between them, the gate between its two. */
const FENCE = {
  quay: [
    [420.4, 47.6],
    [414.2, 52.6],
    [414.2, 85.5],
  ],
  gate: [416.3, 97.5],
  back: [
    [416.3, 97.5],
    [423.2, 114.2],
    [429.5, 127.0],
    [477.0, 127.0],
    [480.6, 131.9],
  ],
};

/** Bays along the corners from the first, chained; `kinds` maps a run's bay to its prefab. */
function chain(id, pts, kinds = {}) {
  const out = [];
  let p = pts[0];
  pts.slice(1).forEach((t, run) => {
    const L = Math.hypot(t[0] - p[0], t[1] - p[1]);
    const d = [(t[0] - p[0]) / L, (t[1] - p[1]) / L];
    const n = Math.max(1, Math.round(L / BAY));
    const yaw = r2((Math.atan2(d[1], d[0]) * -180) / Math.PI);
    for (let k = 0; k < n; k++) {
      const key = `${run}-${k}`;
      const kind = key in kinds ? kinds[key] : 'palisade-fence';
      if (!kind) continue;
      const [x, z] = [p[0] + d[0] * (k + 0.5) * BAY, p[1] + d[1] * (k + 0.5) * BAY];
      out.push(
        prefab(kind, r2(x), r2(z), { id: `${id}-${run + 1}-${k + 1}`, ...(yaw ? { yaw } : {}) }),
      );
    }
    p = [p[0] + d[0] * (n * BAY + 0.12), p[1] + d[1] * (n * BAY + 0.12)];
  });
  return { nodes: out, end: p };
}

/** The fence and its ways through, in map meters. */
export function berthFence() {
  // the staff gap: the quay run's second bay down the road side
  const quay = chain('bf-quay', FENCE.quay, { '1-2': null });
  // the back: a bay down by the gas compound (run 3, the long one), the climb further on
  const back = chain('bf-back', FENCE.back, { '2-5': 'palisade-fence-down' });
  const out = [...quay.nodes, ...back.nodes];
  const put = (name, x, z, id, yaw = 0) =>
    out.push(prefab(name, r2(x), r2(z), { id: `bf-${id}`, ...(yaw ? { yaw } : {}) }));
  // the gate: heavy posts at the fence's two ends, the booth inside, the in lane's barrier
  const [g0, g1] = [quay.end, FENCE.gate];
  const gl = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]);
  const gd = [(g1[0] - g0[0]) / gl, (g1[1] - g0[1]) / gl];
  const inward = [gd[1], -gd[0]]; // east, into the berth
  for (const [k, [x, z]] of [g0, g1].entries())
    out.push({
      id: `bf-gate-post-${k + 1}`,
      ...box(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 2.9, '#3f4a44'),
    });
  const at = (a, b) => [g0[0] + gd[0] * a + inward[0] * b, g0[1] + gd[1] * a + inward[1] * b];
  const armYaw = r2((Math.atan2(gd[1], gd[0]) * -180) / Math.PI);
  put('boom-barrier-post', ...at(0.6, 0.6), 'gate-barrier-post', armYaw);
  put('boom-barrier', ...at(0.6, 0.6), 'gate-barrier', armYaw);
  // the booth an island between the in lane (under the arm) and the out lane
  put('guard-booth', ...at(6.2, 2.2), 'gate-booth', armYaw);
  // the climb: a timber package and a stack against each side, a vault over the top (the
  // sim walks it both ways; a skip doesn't do: it's hollow, and from inside it the top is
  // out of reach)
  put('timber-package', 459.8, 125.6, 'climb-low');
  put('timber-package-stack', 465.4, 125.95, 'climb-high');
  put('timber-package-stack', 465.4, 127.65, 'climb-high-out');
  put('timber-package', 470.9, 128.0, 'climb-low-out');
  return out;
}
