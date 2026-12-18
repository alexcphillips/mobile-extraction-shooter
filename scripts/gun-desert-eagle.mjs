// The Desert Eagle's model (.357, 6-inch): the fixed flat-topped barrel with its triangular
// section running the length of the gun over the slide's long arms, the tall slide block
// behind it with the port and rear serrations, the slide's safety levers, a ring hammer, the
// big squared guard with its hook, and the long grip round the single-stack magazine. No
// optic slot (the user's call): its barrel is the plain flat-top, not the railed one; a short
// rail under the frame carries the rail slot.
//
//   node scripts/gun-desert-eagle.mjs [--dry]
//
// The JSON is the model once anyone edits it: run with --dry first, and if it says the file
// differs, don't run it (it would undo the edit).
import { gunParts, writeModel } from './gun-kit.mjs';
import { B, PC, PISTOL, pistolPieces } from './gun-pistol.mjs';

const FILE = new URL('../content/items/desert-eagle.json', import.meta.url).pathname;
const P = PISTOL['desert-eagle'];
const kit = gunParts();
const p = pistolPieces(kit);
const { box, tubeX, extrudeZ, prism } = kit;
const W = 0.0155; // slide half width
const SB = B - 0.0165; // slide bottom
const ST = B + 0.0165; // slide block top
const AT = B - 0.005; // the arms' top, where the barrel sits
const BT = B + 0.016; // barrel top
const Z0 = -0.222; // barrel front
const Z1 = 0.044; // slide rear
const ZP = -0.064; // the slide block's front, behind the barrel
const REAR_Z = 0.03;

// ================= Barrel: the triangular section, flat on top, full length
const barrelSec = [
  [-W + 0.0006, AT],
  [W - 0.0006, AT],
  [W - 0.0012, AT + 0.0045],
  [0.0068, BT],
  [-0.0068, BT],
  [-W + 0.0012, AT + 0.0045],
];
extrudeZ('barrel', 'barrel', barrelSec, Z0 + 0.003, ZP + 0.004, PC.SLIDE);
p.loftZ(
  'barrel',
  'barrel nose',
  barrelSec.map(([x, y]) => [x * 0.94, y > B ? y - 0.0012 : y]),
  Z0,
  barrelSec,
  Z0 + 0.0032,
  PC.SLIDE,
);
// The flat down each side where the real one is engraved, and the groove along the top.
p.decals(
  'barrel',
  'barrel flat',
  W - 0.0007,
  [
    [AT + 0.0012, Z0 + 0.022],
    [AT + 0.0036, Z0 + 0.022],
    [AT + 0.0036, ZP - 0.012],
    [AT + 0.0012, ZP - 0.012],
  ],
  PC.SLIDE_HI,
);
p.onTop(
  'barrel',
  'barrel groove',
  BT + 0.0003,
  [-0.0012, 0.0012],
  [Z0 + 0.024, ZP - 0.004],
  PC.SLOT,
);

// ================= Slide: arms the length of the gun, the block at the back
extrudeZ(
  'slide',
  'slide arms',
  [
    [-W, SB],
    [W, SB],
    [W, AT],
    [-W, AT],
  ],
  Z0 + 0.006,
  Z1 - 0.006,
  PC.SLIDE,
);
const block = [
  [-W, AT - 0.0005],
  [W, AT - 0.0005],
  [W, ST - 0.0045],
  [W - 0.0045, ST],
  [-W + 0.0045, ST],
  [-W, ST - 0.0045],
];
extrudeZ('slide', 'slide', block, ZP, Z1 - 0.006, PC.SLIDE);
// The block's front sweeps down to the barrel, its back rounds off.
p.loftZ(
  'slide',
  'slide shoulder',
  barrelSec.map(([x, y]) => [x * 0.99, y + 0.0004]),
  ZP - 0.008,
  block,
  ZP + 0.0005,
  PC.SLIDE,
);
p.loftZ(
  'slide',
  'slide rear',
  block,
  Z1 - 0.0065,
  block.map(([x, y]) => [x * 0.88, y > B ? y - 0.003 : y]),
  Z1,
  PC.SLIDE,
);
extrudeZ(
  'slide',
  'slide rear',
  [
    [-W * 0.92, SB + 0.0005],
    [W * 0.92, SB + 0.0005],
    [W * 0.92, AT],
    [-W * 0.92, AT],
  ],
  Z1 - 0.0065,
  Z1,
  PC.SLIDE,
);
p.loftZ(
  'slide',
  'arm nose',
  [
    [-W * 0.92, SB + 0.0012],
    [W * 0.92, SB + 0.0012],
    [W * 0.92, AT - 0.0004],
    [-W * 0.92, AT - 0.0004],
  ],
  Z0 + 0.0025,
  [
    [-W, SB],
    [W, SB],
    [W, AT - 0.0002],
    [-W, AT - 0.0002],
  ],
  Z0 + 0.0062,
  PC.SLIDE,
);
p.serrations(W, {
  z0: Z1 - 0.058,
  n: 8,
  step: 0.0036,
  y0: SB + 0.003,
  y1: ST - 0.006,
  lean: -0.002,
});
// The seam where the barrel meets the arms, down both sides.
p.decals(
  'slide',
  'barrel seam',
  W + 0.0003,
  p.rect(AT - 0.0006, AT + 0.0002, Z0 + 0.007, ZP),
  PC.SLOT,
);
p.port({
  profile: [
    [W, AT + 0.0015],
    [W, ST - 0.0045],
    [W - 0.0045, ST],
  ],
  z0: ZP + 0.006,
  z1: ZP + 0.054,
});
// The ambidextrous safety at the slide's back.
for (const s of [1, -1]) {
  tubeX('slide', 'safety', [s * (W + 0.0014), B + 0.006, Z1 - 0.012], 0.0056, 0.0028, PC.LEVER, {
    sides: 10,
  });
  prism(
    'slide',
    'safety lever',
    [
      [B + 0.0095, Z1 - 0.013],
      [B + 0.003, Z1 - 0.014],
      [B + 0.0015, Z1 - 0.027],
      [B + 0.0055, Z1 - 0.029],
    ].map(([y, z]) => [y, z, 0.0013]),
    PC.LEVER,
    { x: s * (W + 0.0028) },
  );
}
p.hammer({ z: Z1 + 0.003, y: B + 0.003, spur: false });

// ================= Frame
const FB = -0.0245;
const FW = 0.0148;
extrudeZ(
  'frame',
  'frame',
  [
    [-FW, SB + 0.0005],
    [FW, SB + 0.0005],
    [FW, FB + 0.006],
    [FW - 0.004, FB],
    [-FW + 0.004, FB],
    [-FW, FB + 0.006],
  ],
  -0.176,
  0.014,
  PC.FRAME,
);
p.decals(
  'frame',
  'slide rail line',
  FW + 0.0003,
  p.rect(SB - 0.0012, SB + 0.0004, -0.175, 0.014),
  PC.SLOT,
);
const railBottom = p.rail({ y: FB, z0: -0.172, z1: -0.112, cuts: 4, w: 0.012 });
prism(
  'frame',
  'frame rear',
  [
    [SB + 0.0005, 0.005],
    [SB + 0.0005, Z1 - 0.004],
    [-0.02, 0.04],
    [-0.04, 0.043],
    [-0.04, -0.008],
    [FB, -0.016],
  ].map(([y, z]) => [y, z, 0.0145]),
  PC.FRAME,
);
p.tang(
  [
    [SB - 0.002, 0.036],
    [SB - 0.0045, 0.05],
    [-0.012, 0.052],
    [-0.038, 0.0465],
  ],
  0.0098,
);
// The big squared guard, its front hooked for a finger.
p.guard({
  top: FB + 0.001,
  bottom: -0.058,
  z0: -0.079,
  z1: -0.01,
  hook: 0.006,
  th: 0.0046,
  w: 0.0058,
});
p.trigger({ top: FB + 0.001, z: -0.04, len: 0.024 });
p.grip(P, {
  top: -0.032,
  panelTop: -0.038,
  lines: 11,
  swell: 0.0035,
  c: 0.006,
  inset: 0.0065,
  color: '#1e1f21',
  panel: '#252729',
  lineColor: '#18191a',
});
p.pin('grip', 'grip screw', P.w + 0.0006, -0.064, p.axis(P, -0.064), 0.0026);
box('frame', 'slide stop', [-0.0158, SB - 0.0045, -0.03], [0.0018, 0.0036, 0.04], PC.LEVER);
box('frame', 'slide stop tab', [-0.0167, SB - 0.0035, -0.016], [0.0026, 0.003, 0.009], PC.LEVER);
tubeX('frame', 'magazine catch', [-0.0156, -0.036, -0.008], 0.0036, 0.004, PC.LEVER, { sides: 8 });
// The takedown button over the guard's front, and the pins.
tubeX('frame', 'takedown button', [0.0152, SB - 0.0075, -0.074], 0.0034, 0.0018, PC.STEEL, {
  sides: 10,
});
p.pin('frame', 'trigger pin', FW, -0.0175, -0.041, 0.002);
p.pin('frame', 'hammer pin', FW, B - 0.006, 0.03, 0.0022);

// ================= Irons, muzzle, points
p.irons({
  rearZ: REAR_Z,
  rearBase: ST,
  frontZ: Z0 + 0.012,
  frontBase: BT,
  dots: 'three',
  W: 0.0128,
  foot: 0.008,
  postW: 0.005,
});
const muzzleZ = p.muzzle({ z0: Z0, len: 0.0018, r: 0.0074, rodR: 0 });
// No muzzle slot: nothing hides with one, and there's no mount for it.
for (const part of kit.parts) if (part.hiddenBy === 'muzzle') delete part.hiddenBy;
// Brushed chrome all over (the user's call, the one gun not dark): the kit's steel shades
// become silver ones, the slots and seams a mid gray so they read on it. The grip stays
// black rubber and the sights black, so they read aimed.
const CHROME = {
  [PC.SLIDE]: '#b1b5b9',
  [PC.SLIDE_HI]: '#c8cbcf',
  [PC.FRAME]: '#a2a6ab',
  [PC.FRAME_LO]: '#8e9297',
  [PC.STEEL]: '#bcc0c4',
  [PC.BARREL]: '#999da2',
  [PC.LEVER]: '#a7abb0',
  [PC.SLOT]: '#53575c',
  [PC.PIN]: '#d2d5d8',
};
for (const part of kit.parts) {
  if (part.group === 'iron sights' || (part.group === 'grip' && part.name !== 'grip screw'))
    continue;
  if (part.name === 'bore') continue;
  part.color = CHROME[part.color] ?? part.color;
}
const points = p.points(P, {
  muzzleZ,
  muzzleEnd: muzzleZ,
  rearZ: REAR_Z,
  railY: railBottom,
  railZ: -0.142,
});
delete points.mounts.muzzle;
await writeModel(FILE, { parts: kit.parts, ...points });
console.log(kit.parts.length, 'parts');
