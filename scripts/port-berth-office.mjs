// The outside of the office on the berth shed's mezzanine, used by port-berth.mjs, in the
// quay's frame: a boarded cabin in the stevedores' green, its name over its door, a deep flat
// roof with the plant on it. The roof collides; the rest is drawn.
import { dresser } from './mapkit/cladding.mjs';
import { box, drawn, prefab } from './mapkit/nodes.mjs';

const LOOK = {
  wall: '#dad6ca',
  batten: '#cbc6b8',
  green: '#2e6b3f',
  frame: '#3b3f42',
  roof: '#59605c',
  cream: '#ece9e0',
};

/** @param {{ nodes: any[], rooms: any[], rect: number[], dy: number }} o */
export function deckOffice({ nodes, rooms, rect: [x0, z0, x1, z1], dy }) {
  const L = LOOK;
  const top = dy + 2.8;
  const d = dresser({ id: 'bb-office', nodes, rooms, colors: [L.wall] });
  // the north and west sides: the others are against the shed's walls
  for (const f of d.faces.filter((q) => q.s < 0)) {
    d.cover(f, dy, dy + 0.95, 0.03, L.green, 'dado');
    d.cover(f, dy + 0.95, dy + 1.02, 0.06, L.frame, 'rail');
    d.ribs(f, dy + 1.02, top, { step: 0.45, color: L.batten });
    d.trims(f, { color: L.frame, p: 0.07 });
    d.bars(f, { color: L.frame, pane: 1, cross: false });
    for (const o of f.ops.filter((q) => q.door))
      d.skin(f, o.a - 0.2, o.b + 0.2, o.top + 0.1, o.top + 0.17, 0.5, L.frame, 'hood');
  }
  d.corners([[x0, z0, -1, -1]], dy, top, L.frame);
  // the roof, its green fascia
  d.put(box(x0 - 0.1, z0 - 0.1, x1 + 0.1, z1 + 0.1, top, top + 0.15, L.roof), 'roof');
  const e = 0.35;
  d.put(drawn(x0 - e, z0 - e, x1 + 0.1, z0 - 0.1, top - 0.05, top + 0.3, L.green), 'fascia');
  d.put(drawn(x0 - e, z0 - 0.1, x0 - 0.1, z1 + 0.1, top - 0.05, top + 0.3, L.green), 'fascia');
  d.put(prefab('rooftop-condenser', 53.6, 35, {}, top + 0.15), 'condenser');
  // the name, read from the stair up and from the hall
  const north = d.face('-z', dy + 1.7, z0);
  const west = d.face('-x', dy + 1.7, x0);
  d.sign(north, 'CHECKERS', 53.6, dy + 2.32, 0.06, { board: L.green, color: L.cream, p: 0.08 });
  d.sign(west, 'CHECKERS', 30.2, dy + 2.36, 0.055, { board: L.green, color: L.cream, p: 0.08 });
  return d.out;
}
