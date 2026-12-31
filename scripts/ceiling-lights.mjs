// The ceiling light prefabs (docs/features/lighting.md). The lit ones hold a `lamp`, which the
// light bake lights their room by. Origin on the ceiling over the middle (they hang down from
// there), long on x. No collision: they're over everyone's head.
//   ceiling-led-panel       lit
//   ceiling-led-panel-dead  the same fixture with no power: in a room meant to be dark
//   ceiling-dome-light      a small warm square: hotel, museum, dining rooms, flats
//   high-bay-light          a steel shade on a rod, for ceilings over 5.5 m: halls, garages
//   pendant-light           a warm shade on a long rod, for grand rooms as tall
//
//   node scripts/ceiling-lights.mjs
import { writePrefabs } from './mapkit/prefab-writer.mjs';

const W = 1.26;
const D = 0.66;
const RIM = 0.06;
const frame = {
  type: 'box',
  pos: [0, -0.06, 0],
  size: [W, 0.06, D],
  color: 'frame',
  collide: false,
};
const face = [W - 2 * RIM, D - 2 * RIM];
const thing = (type, y, extra) => ({ type, pos: [0, y, 0], collide: false, ...extra });
const base = { formatVersion: 3, tags: ['store', 'office', 'medical', 'industrial'] };

const written = await writePrefabs(
  [
    {
      ...base,
      id: 'ceiling-led-panel',
      name: 'Ceiling LED panel',
      colors: { frame: '#c9ccca', light: '#f6f8f4' },
      nodes: [frame, { type: 'lamp', pos: [0, -0.07, 0], size: face, color: 'light' }],
    },
    {
      ...base,
      id: 'ceiling-led-panel-dead',
      name: 'Ceiling LED panel, no power',
      colors: { frame: '#c9ccca', light: '#7f8583' },
      nodes: [
        frame,
        {
          type: 'box',
          pos: [0, -0.07, 0],
          size: [face[0], 0.02, face[1]],
          color: 'light',
          collide: false,
        },
      ],
    },
    {
      ...base,
      id: 'ceiling-dome-light',
      name: 'Ceiling light, small and warm',
      tags: ['hotel', 'office', 'store'],
      colors: { frame: '#8d8778', light: '#fbeed2' },
      nodes: [
        thing('box', -0.05, { size: [0.52, 0.05, 0.52], color: 'frame' }),
        { type: 'lamp', pos: [0, -0.1, 0], size: [0.42, 0.42], color: 'light' },
      ],
    },
    {
      ...base,
      id: 'high-bay-light',
      name: 'High-bay light',
      tags: ['industrial'],
      colors: { rod: '#5c6163', shade: '#8a9092', light: '#f6f8f4' },
      nodes: [
        thing('box', -0.4, { size: [0.05, 0.4, 0.05], color: 'rod' }),
        thing('cylinder', -0.7, { radius: 0.42, radiusTop: 0.16, height: 0.3, color: 'shade' }),
        { type: 'lamp', pos: [0, -0.73, 0], size: [0.5, 0.5], color: 'light', strength: 4 },
      ],
    },
    {
      ...base,
      id: 'pendant-light',
      name: 'Pendant light',
      tags: ['hotel', 'office', 'store'],
      colors: { rod: '#5b4c37', shade: '#b9ac90', light: '#fbeed2' },
      nodes: [
        thing('box', -1.3, { size: [0.05, 1.3, 0.05], color: 'rod' }),
        thing('cylinder', -1.6, { radius: 0.5, radiusTop: 0.34, height: 0.3, color: 'shade' }),
        { type: 'lamp', pos: [0, -1.63, 0], size: [0.6, 0.6], color: 'light', strength: 3.5 },
      ],
    },
  ],
  { by: import.meta.url },
);
console.log(written.join('\n'));
