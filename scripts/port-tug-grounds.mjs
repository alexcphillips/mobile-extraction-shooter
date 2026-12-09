// The tug base's quay and yard (the user's pick: a tug base where the East Quay's shops
// were), used by gen-port.mjs, in map meters. Between the cargo berth (north), the Shipyard's
// steel shed (west) and the slipway's yard (south), on the east quay's edge; between the East
// and Boat extractions, so a stop on the way out is contested.
//
// - The tugs: one alongside the landing stage, the other rafted outboard of her (a plank
//   across), bows north toward the cargo ship they handle. Their boarding gaps line up, so
//   the AI walks from the quay onto the outer tug.
// - The landing stage: timber over the water between the inner tug and the stepped edge,
//   flush with the quay but for a lip, so nobody drops in.
// - The apron between the station and the stage: what tugs use (spare hawser drums, tire
//   fenders, a propeller on show), the crew van, a stores container; eye-height pieces from
//   the station's side and the water's in turn, the stage's way to the tugs left clear.
// - The yard behind the station: the workshop container and its bench, the lube tanks, a
//   spare anchor, a skip.
//
// No loot: the user's.
import { paint } from './mapkit/lettering.mjs';
import { box, group, prefab } from './mapkit/nodes.mjs';
import { tug, TUG } from './port-tugs.mjs';

const ided = (id, node) => ({ id, ...node });

/** The tug base's quay, tugs and yard, in map meters. */
export function tugGrounds({ C }) {
  const out = [];
  const put = (name, x, z, id, yaw = 0) =>
    out.push(prefab(name, x, z, { id: `tg-${id}`, ...(yaw ? { yaw } : {}) }));
  // the tugs: the inner one's quay side at x 578.6, the outer rafted a hand's width off her
  const inner = [578.6 + TUG.hx, 155.5];
  const outer = [inner[0] + 2 * TUG.hx + 0.4, 156];
  out.push(
    group('Tug Stalwart', tug({ C, id: 'tug-a', name: 'STALWART' }), {
      pos: [inner[0], 0, inner[1]],
    }),
  );
  out.push(
    group('Tug Vigil', tug({ C, id: 'tug-b', name: 'VIGIL' }), { pos: [outer[0], 0, outer[1]] }),
  );
  const gz = [
    Math.max(inner[1], outer[1]) + TUG.gap[0] + 0.1,
    Math.min(inner[1], outer[1]) + TUG.gap[1] - 0.1,
  ];
  out.push(
    ided(
      'tg-plank',
      box(
        inner[0] + TUG.hx - 0.1,
        gz[0],
        outer[0] - TUG.hx + 0.1,
        gz[1],
        TUG.deck,
        TUG.deck + 0.05,
        '#6b5a44',
      ),
    ),
  );
  // the landing stage: the quay's solid faces reach x 578 north of z 154, 576 to z 162, 574
  // to z 168 (the shore's boxes, gen-port.mjs)
  const W = 578.55;
  for (const [k, [x, z0, z1]] of [
    [578, 144, 154],
    [576, 154, 162],
    [574, 162, 168],
  ].entries())
    out.push(ided(`tg-stage-${k + 1}`, box(x, z0, W, z1, -0.3, 0.03, '#6b5a44')));
  for (const [k, z] of [146, 158, 166].entries())
    out.push(
      ided(
        `tg-stage-pile-${k + 1}`,
        box(W - 0.35, z - 0.15, W - 0.05, z + 0.15, -2.5, -0.3, '#4e4234'),
      ),
    );

  // ---------------------------------------------------------------- the apron
  put('quay-bollard', 577, 147, 'bollard-1');
  put('quay-bollard', 573, 166.5, 'bollard-2');
  put('quay-bollard', 569, 175, 'bollard-3');
  put('ship-propeller', 555.5, 130.5, 'propeller', 20); // on show by the berth's side
  put('box-van', 561, 146, 'crew-van');
  put('cable-drum', 570.5, 171, 'hawser-drum', 90);
  // spare tire fenders (the tire's origin is its middle: set 0.4 m up)
  out.push(prefab('truck-tire-1', 566.2, 152.2, { id: 'tg-fender-1' }, 0.4));
  out.push(prefab('truck-tire-1', 567.9, 153.6, { id: 'tg-fender-2', yaw: 40 }, 0.4));
  put('shipping-container-closed-doors', 562, 175.5, 'stores');
  put('flood-light', 558.5, 158, 'flood');
  put('lashing-cage', 566.5, 182, 'tug-gear');

  // ---------------------------------------------------------------- the yard behind the station
  put('shipping-container-open-no-doors', 536, 150, 'workshop', 90);
  put('workbench', 541.6, 150, 'workshop-bench', -90);
  put('lube-tank-bank', 540, 133.5, 'lube-tanks'); // across the run north of the station
  put('ship-anchor', 535, 171, 'spare-anchor', 30);
  put('skip-bin', 529, 140, 'skip');
  put('pallet-stack-double', 552, 175, 'pallets');
  put('cable-drum-small', 538.5, 162, 'drum');
  // the base's name on the stores container's end, to the apron
  out.push(
    ...paint('TUGS', { at: [562, 1.2, 171.5 - 0.02], out: [0, -1], cell: 0.16, color: '#b23a2e' }),
  );
  return out;
}
