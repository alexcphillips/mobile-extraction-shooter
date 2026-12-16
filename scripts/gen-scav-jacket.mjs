// The scav jacket (CH-3d): outfit plating on every scav outfit, fitted to our body
// (content/characters/body.json) and kept inside the room the armor and rigs leave for it
// (scripts/gear-armor.mjs → JACKET). Lofts that follow the body's own rings OFFSET out, so
// it hugs the torso and arms; its shoulders ride the collarbones, so they shrug and roll
// with the shoulder. Only the jacket: no rig panel, pouches or straps, because a scav looks
// kitted out only when it wears a real rig or armor you can loot (props.md → The body).
// Each outfit keeps its own two colors (the jacket's and its trim's).
//
//   node scripts/gen-scav-jacket.mjs [--dry]
//
// Check: `node scripts/anim-check.mjs --fit --each --outfit scav-1` (no armor or rig shows
// the jacket through it) and `node scripts/item-shot.mjs @body --outfit scav-1`.
import fs from 'node:fs';
import * as prettier from 'prettier';

const FILE = new URL('../content/enemies/scav.json', import.meta.url).pathname;
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const v = (a) => a.map(r4);

/** How far the jacket stands off the body (m). gear-armor.mjs's JACKET room allows for it. */
const OFFSET = 0.006;
/** A body loft's ring, OFFSET out all round (and `extra` more). */
const out = ([y, w, d, dx = 0, dz = 0], extra = 0) =>
  v([y, w + 2 * (OFFSET + extra), d + 2 * (OFFSET + extra), dx, dz]);

const body = JSON.parse(
  fs.readFileSync(new URL('../content/characters/body.json', import.meta.url), 'utf8'),
);
const bodyPart = (name) => body.model.parts.find((p) => p.name === name);
/** The body's loft rings, from `y0` to `y1` (end rings cut there, by straight-line steps). */
function ringsOf(name, y0 = -Infinity, y1 = Infinity) {
  return bodyPart(name).rings.filter(([y]) => y >= y0 - 1e-9 && y <= y1 + 1e-9);
}

function jacket(main, trim) {
  const chest = [
    {
      name: 'jacket',
      type: 'loft',
      pos: [0, 0, 0],
      rings: [...ringsOf('ribs', 1.25, 1.47).map((r) => out(r)), v([1.495, 0.25, 0.165])],
      color: main,
    },
    // Collar: a stand round the gaiter, clear of it as the neck turns.
    {
      name: 'collar',
      type: 'loft',
      sides: 8,
      pos: [0, 0, 0],
      rings: [v([1.485, 0.15, 0.17, 0, 0.004]), v([1.54, 0.14, 0.158, 0, 0.008])],
      color: trim,
    },
    { name: 'zip', type: 'box', pos: [0, 1.36, -0.1255], size: [0.012, 0.2, 0.004], color: trim },
  ];
  const belly = [
    {
      name: 'jacket low',
      type: 'loft',
      pos: [0, 0, 0],
      rings: [out([1.075, 0.302, 0.198], 0.002), out([1.16, 0.3, 0.195]), out([1.28, 0.31, 0.205])],
      color: main,
    },
    {
      name: 'hem',
      type: 'loft',
      pos: [0, 0, 0],
      rings: [out([1.065, 0.302, 0.198], 0.004), out([1.09, 0.302, 0.198], 0.004)],
      color: trim,
    },
    {
      name: 'zip low',
      type: 'box',
      pos: [0, 1.18, -0.1075],
      size: [0.012, 0.2, 0.004],
      color: trim,
    },
    // Hip pockets, below where any armor reaches (1.17), so they never show through it.
    ...[1, -1].flatMap((s) => [
      {
        name: `pocket ${s > 0 ? 'R' : 'L'}`,
        type: 'box',
        pos: v([s * 0.075, 1.125, -0.1065]),
        size: [0.07, 0.07, 0.006],
        color: main,
        yaw: -s * 8,
      },
      {
        name: `pocket flap ${s > 0 ? 'R' : 'L'}`,
        type: 'box',
        pos: v([s * 0.075, 1.158, -0.109]),
        size: [0.074, 0.018, 0.008],
        color: trim,
        yaw: -s * 8,
      },
    ]),
  ];
  // The shoulder: the body's shoulder hull, pushed OFFSET out from its middle.
  const sh = bodyPart('shoulder L').points;
  const mid = [-0.165, 1.44, 0];
  const shoulder = sh.map((p) => {
    const d = p.map((c, i) => c - mid[i]);
    const len = Math.hypot(...d);
    return v(p.map((c, i) => c + (d[i] / len) * OFFSET * 1.5));
  });
  const arm = bodyPart('upperArmL');
  const sleeveRings = arm.rings.map((r) => out(r));
  return [
    { bone: 'chest', parts: chest },
    { bone: 'belly', parts: belly },
    {
      bone: 'clavicleL',
      mirror: true,
      parts: [{ name: 'shoulder', type: 'hull', pos: [0, 0, 0], points: shoulder, color: main }],
    },
    {
      bone: 'upperArmL',
      mirror: true,
      parts: [
        {
          name: 'sleeve',
          type: 'loft',
          pos: arm.pos,
          roll: arm.roll,
          rings: sleeveRings.slice(0, -1).concat([v([0.24, ...sleeveRings.at(-1).slice(1)])]),
          color: main,
        },
        {
          name: 'sleeve cuff',
          type: 'loft',
          pos: arm.pos,
          roll: arm.roll,
          rings: [out([0.235, 0.118, 0.114], 0.006), out([0.27, 0.118, 0.114], 0.006)],
          color: trim,
        },
      ],
    },
  ];
}

const before = fs.readFileSync(FILE, 'utf8');
const def = JSON.parse(before);
for (const o of def.outfits) {
  const parts = o.plating.flatMap((g) => g.parts);
  const main = parts.find((p) => /^jacket/.test(p.name)).color;
  const trim = parts.find((p) => /^(collar|hem|sleeve cuff)/.test(p.name)).color;
  o.plating = jacket(main, trim);
}
const options = (await prettier.resolveConfig(FILE)) ?? {};
const after = await prettier.format(JSON.stringify(def), { ...options, filepath: FILE });
if (process.argv.includes('--dry'))
  console.log(after === before ? `${FILE}: matches` : `${FILE}: differs`);
else if (after !== before) fs.writeFileSync(FILE, after);
console.log(after === before ? 'no change' : 'scav.json written');
