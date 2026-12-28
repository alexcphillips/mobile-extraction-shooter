// Blackwater rail end's own piece (HB-6), used by scripts/blackwater-railend.mjs. No loot.
//
//   node scripts/blackwater-railend-kit.mjs [--dry] [--replace]
//
// - inland-gate: the west portal's steel gate, what its door is drawn as: two ribbed leaves in a
//   frame, INLAND LINE on its board, cut clear of the rails' bed. 7.96 × 4.14 m, faces +z, its foot
//   on the bore's floor. Drawn only: the door is what's solid.
import { paint } from './mapkit/lettering.mjs';
import { writePrefabs } from './mapkit/prefab-writer.mjs';

export const GATE = { w: 7.96, h: 4.14, t: 0.12 };
/** The rails' bed: how far it reaches either side of the line, and its top. */
const BED = { half: 1.62, top: 0.43 };
const r3 = (v) => Math.round(v * 1000) / 1000;
const b = (x0, y0, x1, y1, z0, z1, color) => ({ type: 'box', pos: [r3((x0 + x1) / 2), r3(y0), r3((z0 + z1) / 2)], size: [r3(x1 - x0), r3(y1 - y0), r3(z1 - z0)], color, collide: false });

const { w, h, t } = GATE, f = t / 2, half = w / 2;
const gate = {
  formatVersion: 3, id: 'inland-gate', name: 'Inland line gate', tags: ['industrial', 'rail'],
  colors: { steel: '#4f5a60', frame: '#3c4449', plate: '#5e6a70', word: '#d8d3c2', stripe: '#c9a63f' },
  nodes: [
    ...[-1, 1].flatMap((s) => {
      const [a, c] = s < 0 ? [-half, -0.02] : [0.02, half], [p, q] = s < 0 ? [-half, -BED.half] : [BED.half, half];
      const face = (x0, x1, y0, y1, color, d) => b(x0, y0, x1, y1, f, f + d, color);
      return [
        b(a, BED.top, c, h, -f, f, 'steel'), b(p, 0.02, q, BED.top, -f, f, 'steel'),
        ...[[a, a + 0.14, BED.top, h], [c - 0.14, c, BED.top, h], [a + 0.14, c - 0.14, BED.top, BED.top + 0.14], [a + 0.14, c - 0.14, h - 0.14, h], [a + 0.14, c - 0.14, 2.02, 2.14]].map((r) => face(...r, 'frame', 0.04)),
        ...[1, 2, 3, 4].flatMap((i) => { const x = a + 0.14 + ((c - a - 0.28) * i) / 5; return [face(x - 0.03, x + 0.03, BED.top + 0.14, 2.02, 'plate', 0.025), face(x - 0.03, x + 0.03, 2.14, h - 0.14, 'plate', 0.025)]; }),
        b(a + 0.14, 0.72, c - 0.14, 0.9, f + 0.025, f + 0.05, 'stripe'),
      ];
    }),
    // the strip that laps the joint, or there's a slit to see through
    b(-0.02, BED.top, 0.02, h, -f + 0.01, f - 0.01, 'frame'),
    b(-2.6, 2.5, 2.6, 3.3, f + 0.04, f + 0.07, 'frame'), ...paint('INLAND LINE', { at: [0, 2.72, f + 0.07], out: [0, 1], cell: 0.07, color: 'word', off: 0, depth: 0.01, fine: true }),
  ],
};
if (import.meta.filename === process.argv[1]) await writePrefabs([gate], { by: 'scripts/blackwater-railend-kit.mjs', replace: process.argv.includes('--replace'), dryRun: process.argv.includes('--dry') });
