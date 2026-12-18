// The Python's model (.357, 6-inch revolver): the barrel with its ventilated rib on top and
// the full-length lug under it, the fluted six-round cylinder in an open frame under the
// topstrap, the spur hammer, the round guard and the target grip. No slots. The pistols'
// sight line and hand points are kept so the arm pose fits, so the bore sits lower than the
// slide pistols' (a revolver's sights stand higher over its bore).
//
//   node scripts/gun-python.mjs [--dry]
//
// The JSON is the model once anyone edits it: run with --dry first, and if it says the file
// differs, don't run it (it would undo the edit).
import { gunParts, writeModel } from './gun-kit.mjs';
import { PC, SIGHT_Y, pistolPieces } from './gun-pistol.mjs';

const FILE = new URL('../content/items/python.json', import.meta.url).pathname;
const kit = gunParts();
const p = pistolPieces(kit);
const { box, tubeZ, extrudeZ, prism } = kit;
const BP = 0.007; // the bore
const ZM = -0.232; // muzzle
const ZF = -0.052; // the frame's front, where the barrel goes in
const CR = 0.0192; // cylinder radius
const CZ0 = -0.047; // cylinder front
const CZ1 = -0.006; // cylinder back
const TS = 0.031; // topstrap top
const RT = 0.023; // rib top
const FB = -0.0215; // the frame's bottom
const REAR_Z = 0.0;
// The grip's rake and foot: a P-shaped table like the pistols' (gun-pistol.mjs), with no
// magazine in it.
const G = { t: 0.33, mouth: [-0.102, 0.043], d: 0.021, w: 0.0165 };
// Blued steel: the pistols' shades with a little blue in them and the cylinder a step
// lighter, so its flutes read; applied to every part but the grip and the sights at the end.
const C = { HI: '#454a54' };
const BLUED = {
  [PC.SLIDE]: '#2a2e36',
  [PC.SLIDE_HI]: '#393e47',
  [PC.FRAME_LO]: '#1a1c21',
  [PC.STEEL]: '#454a54',
  [PC.LEVER]: '#1d1f24',
};

// ================= Barrel: the tube, the rib with its vents, the lug under it
tubeZ('barrel', 'barrel', BP, ZM, ZF, 0.0095, PC.SLIDE, { sides: 12 });
extrudeZ(
  'barrel',
  'rib',
  [
    [-0.0042, BP + 0.007],
    [0.0042, BP + 0.007],
    [0.0042, RT - 0.0008],
    [0.0034, RT],
    [-0.0034, RT],
    [-0.0042, RT - 0.0008],
  ],
  ZM + 0.002,
  ZF,
  PC.SLIDE,
);
for (let i = 0; i < 6; i++) {
  const z = ZM + 0.026 + i * 0.026;
  p.decals('barrel', 'rib vent', 0.0045, p.rect(BP + 0.0104, RT - 0.0022, z, z + 0.017), PC.SLOT);
}
p.onTop('barrel', 'rib top', RT + 0.0003, [-0.0026, 0.0026], [ZM + 0.02, ZF - 0.002], PC.SLIDE_HI);
const lug = [
  [-0.0064, BP - 0.005],
  [0.0064, BP - 0.005],
  [0.0064, BP - 0.0145],
  [0.0044, BP - 0.0172],
  [-0.0044, BP - 0.0172],
  [-0.0064, BP - 0.0145],
];
extrudeZ('barrel', 'underlug', lug, ZM + 0.004, ZF, PC.SLIDE);
p.loftZ(
  'barrel',
  'underlug nose',
  lug.map(([x, y]) => [x * 0.8, y < BP - 0.01 ? y + 0.0015 : y]),
  ZM + 0.0005,
  lug,
  ZM + 0.0042,
  PC.SLIDE,
);
p.facing('barrel', 'bore', ZM - 0.0003, p.circle(0.0055, [0, BP], 10), PC.BORE, false);
p.facing('barrel', 'ejector rod', ZM + 0.0002, p.circle(0.0024, [0, BP - 0.0112], 8), C.HI, false);

// ================= Frame: the front round the barrel's shank, topstrap, bottom strap, shield
extrudeZ(
  'frame',
  'frame front',
  [
    [-0.0098, BP - CR - 0.0008],
    [0.0098, BP - CR - 0.0008],
    [0.0105, BP],
    [0.0092, TS - 0.002],
    [0.007, TS],
    [-0.007, TS],
    [-0.0092, TS - 0.002],
    [-0.0105, BP],
  ],
  ZF - 0.005,
  CZ0 - 0.0006,
  PC.SLIDE,
);
extrudeZ(
  'frame',
  'topstrap',
  [
    [-0.0094, BP + CR + 0.0008],
    [0.0094, BP + CR + 0.0008],
    [0.0094, TS - 0.002],
    [0.007, TS],
    [-0.007, TS],
    [-0.0094, TS - 0.002],
  ],
  CZ0 - 0.001,
  0.006,
  PC.SLIDE,
);
extrudeZ(
  'frame',
  'bottom strap',
  [
    [-0.0105, FB],
    [0.0105, FB],
    [0.0105, BP - CR - 0.0008],
    [-0.0105, BP - CR - 0.0008],
  ],
  CZ0 - 0.001,
  0.006,
  PC.SLIDE,
);
extrudeZ(
  'frame',
  'recoil shield',
  [
    [-0.0118, FB],
    [0.0118, FB],
    [0.0124, BP],
    [0.0108, TS - 0.003],
    [0.0075, TS - 0.0005],
    [-0.0075, TS - 0.0005],
    [-0.0108, TS - 0.003],
    [-0.0124, BP],
  ],
  CZ1 + 0.0006,
  0.012,
  PC.SLIDE,
);
// The frame's back sweeps from the topstrap down round the hammer into the grip.
prism(
  'frame',
  'frame rear',
  [
    [TS - 0.001, 0.011],
    [TS - 0.006, 0.02],
    [BP - 0.004, 0.034],
    [-0.026, 0.044],
    [-0.026, 0.008],
    [FB, 0.004],
    [FB, 0.011],
  ].map(([y, z]) => [y, z, 0.0098]),
  PC.SLIDE,
);
box('frame', 'cylinder latch', [-0.0132, BP + 0.002, 0.004], [0.0028, 0.0058, 0.012], PC.STEEL);
p.pin('frame', 'side plate screw', 0.0124, BP - 0.012, 0.007, 0.0017);
p.pin('frame', 'side plate screw', 0.0098, -0.016, 0.025, 0.0017);
p.decals(
  'frame',
  'side plate line',
  0.0125,
  p.rect(FB + 0.002, BP + 0.008, 0.0105, 0.0112),
  PC.SLOT,
);

// ================= Cylinder: twelve sides, six flutes, six chambers facing the front
const CY = (CZ0 + CZ1) / 2;
tubeZ('cylinder', 'cylinder', BP, CZ0, CZ1, CR, PC.SLIDE_HI, { sides: 12 });
for (let i = 0; i < 6; i++) {
  const a = 30 + i * 60;
  const rad = (a * Math.PI) / 180;
  const r = CR - 0.0006;
  box(
    'cylinder',
    'flute',
    [r * Math.sin(rad), BP + r * Math.cos(rad), CY - 0.003],
    [0.0062, 0.0016, 0.027],
    PC.FRAME_LO,
    { roll: -a },
  );
  p.facing(
    'cylinder',
    'chamber',
    CZ0 - 0.0003,
    p.circle(
      0.0043,
      [0.0118 * Math.sin(rad - Math.PI / 6), BP + 0.0118 * Math.cos(rad - Math.PI / 6)],
      8,
    ),
    PC.BORE,
    false,
  );
}
tubeZ('cylinder', 'cylinder crane', BP, CZ0 - 0.0006, CZ0 + 0.001, CR * 0.52, PC.STEEL, {
  sides: 10,
});

// ================= Hammer, guard, trigger, grip
p.hammer({ z: 0.017, y: TS - 0.0095 });
p.guard({
  top: FB + 0.001,
  bottom: -0.052,
  z0: -0.048,
  z1: 0.003,
  hook: 0,
  th: 0.004,
  w: 0.005,
  color: PC.SLIDE,
});
p.trigger({ top: FB + 0.001, z: -0.022, len: 0.022, w: 0.004 });
p.grip(G, {
  top: -0.022,
  panelTop: -0.03,
  lines: 10,
  swell: 0.004,
  c: 0.006,
  color: PC.FRAME,
  panel: PC.FRAME_LO,
  lineColor: PC.PANEL,
  inset: 0.0055,
});
p.pin('grip', 'grip screw', G.w + 0.0006, -0.062, p.axis(G, -0.062), 0.0026);

// ================= Irons and points
p.irons({
  rearZ: REAR_Z,
  rearBase: TS,
  frontZ: ZM + 0.013,
  frontBase: RT,
  dots: 'plain',
  W: 0.0088,
  foot: 0.0068,
  postW: 0.0042,
  postLen: 0.012,
});
for (const part of kit.parts)
  if (part.group !== 'grip' && part.group !== 'iron sights')
    part.color = BLUED[part.color] ?? part.color;
await writeModel(FILE, {
  parts: kit.parts,
  grip: [0, -0.055, 0.005],
  support: [-0.012, -0.065, 0],
  muzzle: [0, BP, ZM],
  sight: [0, SIGHT_Y, REAR_Z],
});
console.log(kit.parts.length, 'parts');
