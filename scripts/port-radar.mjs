// The Port's radar compound (the user's call: a site round the Radar Tower, which the image
// shows only as woods), used by gen-port.mjs: on the flat at the knoll's north foot, open to
// the tower on its south side, fenced on the other three with a gap in each, so it's a place
// to cross, not a pen. In its own frame (x east, z toward the tower, origin at its middle on
// the ground) and placed there:
//
// - The crew hut (scripts/port-small.mjs's hut).
// - The generator shed: one room, its wide door to the yard, the generator and its drums,
//   the switchgear outside.
// - The fuel tank on its pad, the floodlights at the open corners.
//
// No loot yet: loot comes last, from the user.
import { box, group, prefab } from './mapkit/nodes.mjs';
import { roomWalls } from './mapkit/rooms.mjs';
import { hut } from './port-small.mjs';

const ided = (id, node) => ({ id, ...node });

/** The generator shed, L × D, its wide door on +z. */
function generatorShed({ C, id, L = 8, D = 5, h = 3.2 }) {
  const [hx, hz] = [L / 2, D / 2];
  return [
    ...roomWalls({
      floor: '#8a8780',
      rooms: [{ r: [-hx, -hz, hx, hz], yb: 0, yt: h }],
      openings: [{ axis: 'x', c: hz, at: -1, w: 3.2, y: 0, h: 2.6 }],
      inside: C.offices,
      outside: C.offices,
    }),
    ided(`${id}-roof`, box(-hx - 0.3, -hz - 0.3, hx + 0.3, hz + 0.6, h, h + 0.25, '#5d5b57')),
    prefab('bunker-generator', -0.8, -hz + 1.2, { id: `${id}-generator` }),
    prefab('steel-barrel', hx - 0.7, -hz + 0.7, { id: `${id}-drum-1` }),
    prefab('steel-barrel', hx - 0.7, -hz + 1.6, { id: `${id}-drum-2` }),
    prefab('switchgear-cabinet', hx + 1.6, hz - 0.6, { id: `${id}-switchgear`, yaw: 90 }),
  ];
}

/** The compound, W × D: fences on the north, west and east, each with a gap; open south. */
export function radarCompound({ C, id = 'radar', W = 48, D = 30 }) {
  const [hx, hz] = [W / 2, D / 2];
  const out = [
    group('Crew hut', hut({ C, id: `${id}-crew-hut`, name: 'Crew hut', L: 10, D: 6 }), {
      pos: [-12, 0, -8],
    }),
    group('Generator shed', generatorShed({ C, id: `${id}-gen-shed` }), { pos: [4, 0, -9] }),
    ided(`${id}-tank-pad`, box(13.8, -10.2, 18.2, -5.8, 0, 0.2, C.concrete)),
    {
      type: 'cylinder',
      id: `${id}-tank`,
      pos: [16, 0.2, -8],
      radius: 1.6,
      height: 3.2,
      sides: 12,
      color: C.tank,
    },
    prefab('flood-light', -hx + 1, hz - 1, { id: `${id}-light-1` }),
    prefab('flood-light', hx - 1, hz - 1, { id: `${id}-light-2` }),
  ];
  // site-fence panels (3.7 m) butted along each fenced side, one left out near its middle
  const SEG = 3.7;
  const run = (side, from, to, at, yaw) => {
    const n = Math.floor((to - from) / SEG);
    const gap = Math.floor(n / 2);
    for (let k = 0; k < n; k++) {
      if (k === gap) continue;
      const t = from + SEG * (k + 0.5);
      const [x, z] = yaw ? [at, t] : [t, at];
      out.push(
        prefab('site-fence', x, z, { id: `${id}-fence-${side}-${k + 1}`, ...(yaw ? { yaw } : {}) }),
      );
    }
  };
  run('n', -hx, hx, -hz, 0);
  run('w', -hz + 0.6, hz, -hx, 90);
  run('e', -hz + 0.6, hz, hx, 90);
  return out;
}
