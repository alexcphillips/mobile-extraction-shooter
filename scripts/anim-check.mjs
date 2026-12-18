// Checks our character body and its animations (CH-3, 2026-11-13):
//
//   node scripts/anim-check.mjs --fit [--kit slot=item,...] [--each] [--outfit scav-2]
//   node scripts/anim-check.mjs --spread
//   node scripts/anim-check.mjs --zones
//   node scripts/anim-check.mjs --envelope
//   node scripts/anim-check.mjs --clips [walk,run]
//   node scripts/anim-check.mjs --actions [reload-rifle,...] [--each]
//   node scripts/anim-check.mjs --head
//   node scripts/anim-check.mjs --fit --pairs [--backpacks]
//
// --fit: for each worn item, its worst fit in each test pose (render/fit-check.ts's
// FIT_POSES until CH-5 brings clips), in cm: "through" is the covered body (or gear worn
// under it) poking out through the gear, "into" a limb, the gun or the other stack's gear
// sunk into it. Default kit: the CH-3 test kit (FIT_KIT). --kit replaces slots of it
// (helmet=steel-helmet,visor=); --each checks every helmet, body armor, rig and backpack
// alone on the bare body instead. --where adds where the worst point is (rest pose).
// --outfit adds that enemy outfit's plating to the body.
// --spread (CH-3e): how far the arm solver (clearArms) moved the arms in each fit pose to
// clear the torso, per torso layer (bare, armor, rig) and side: a hanging arm raised out
// (°), the elbow turned round the shoulder–wrist line (°), and where the elbow ends up out
// from its shoulder (cm). The layers' boxes, not the items, set it, so it is per layer.
// It also says how deep an arm is still in when the solver's turn couldn't clear it.
// --zones (CH-3g): writes packages/shared/src/sim/zone-table.ts, the sim's zones that come
// from models: every gun's hold drawn at the sim's aims, pitches and layers (its arm
// joints), its arms through each gun action (CH-6a), and every helmet's and visor's
// shell. Run it after adding or reshaping a gun, helmet or visor, or changing a hold or a
// gun action; skeleton-pose.test.ts and gun-actions.test.ts fail until then.
// --envelope (CH-3d): every body armor and rig model against its layer's room where the
// arms go (fit-check.ts → envelopeFit, which fit-check.test.ts holds every item to): how
// far its worst point is out (cm), in which part and where. Build gear to it.
// --clips (CH-4a): every clip in content/animations (or those named), render/clip-check.ts:
// a planted foot's slide over the ground and a foot under the floor (cm, legs clips), the
// worst turn past a joint's limits (°), an arm into the torso (cm, clips that key the arms),
// and the loop's seam (its step over the biggest elsewhere; 1 is smooth). A value past
// CLIP_LIMITS is marked !; clip-check.test.ts fails on it.
// --actions (CH-6a): every gun action in content/actions (or those named), on every gun it
// plays for, bare and in a rig (render/clip-check.ts → actionCheck): the furthest the right
// wrist is off the grip and the left off its place (cm: an arm that can't reach it), and the
// biggest jump of the magazine between gun and hand (cm). Worst gun per action, or every
// gun with --each. A value past ACTION_LIMITS is marked !; gun-actions.test.ts fails on it.
// --head (CH-4b): writes packages/shared/src/sim/head-table.ts, our body's head table (where
// each legs clip carries the head, render/head-table.ts). The sim moves onto it with our
// body (CH-5). Run it after changing a legs clip; skeleton-pose.test.ts fails until then.
// --fit --pairs (CH-4b): every body armor under a rig (models shared are checked once;
// pairs gear.ts forbids are left out), in every fit pose: the worst gear showing through
// gear, which the layer envelopes keep out (a failing pair is a piece outside its
// envelope: anim-check --envelope says which), and the worst arm or gun sunk in, for
// reading. --backpacks wears each backpack model over each pair too.
import { readdirSync, writeFileSync } from 'node:fs';
import { importTs, readContent, SHARED } from './mapkit/import-ts.mjs';

const args = process.argv.slice(2);
const opt = {
  clips: null,
  actions: null,
  envelope: false,
  fit: false,
  spread: false,
  zones: false,
  each: false,
  where: false,
  kit: {},
  outfit: null,
};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--fit') opt.fit = true;
  else if (a === '--envelope') opt.envelope = true;
  else if (a === '--head') opt.head = true;
  else if (a === '--pairs') opt.pairs = true;
  else if (a === '--backpacks') opt.backpacks = true;
  else if (a === '--actions')
    opt.actions = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i].split(',') : [];
  else if (a === '--clips')
    opt.clips = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i].split(',') : [];
  else if (a === '--spread') opt.spread = true;
  else if (a === '--zones') opt.zones = true;
  else if (a === '--each') opt.each = true;
  else if (a === '--where') opt.where = true;
  else if (a === '--outfit') opt.outfit = args[++i];
  else if (a === '--kit')
    for (const pair of args[++i].split(',')) {
      const [slot, id] = pair.split('=');
      opt.kit[slot] = id || null;
    }
  else throw new Error(`unknown option ${a}`);
}
if (
  !opt.fit &&
  !opt.spread &&
  !opt.zones &&
  !opt.envelope &&
  !opt.clips &&
  !opt.head &&
  !opt.actions
)
  throw new Error(
    'usage: anim-check.mjs --fit [--kit slot=item,...] [--each] [--outfit scav-2] | --spread | --zones | --envelope | --clips [ids] | --actions [ids] [--each] | --head | --fit --pairs [--backpacks]',
  );

const ts = await importTs([
  SHARED,
  'packages/client/src/render/fit-check.ts',
  'packages/client/src/render/skeleton-pose.ts',
  'packages/client/src/render/zone-table.ts',
  'packages/client/src/render/clip-check.ts',
  'packages/client/src/render/head-table.ts',
]);
const byId = (dir) =>
  Object.fromEntries(
    readdirSync(`content/${dir}`).map((f) => [`${dir}/${f}`, readContent(`${dir}/${f}`)]),
  );
const items = ts.loadById(ts.ITEM_FORMAT, byId('items'));
const skeleton = ts.compileSkeleton(
  ts.loadContent(ts.SKELETON_FORMAT, readContent('characters/skeleton.json'), 'skeleton'),
);
const body = ts.loadContent(ts.BODY_FORMAT, readContent('characters/body.json'), 'body');
let outfit;
if (opt.outfit) {
  const [enemy, n] = opt.outfit.split(/-(?=\d+$)/);
  const def = ts.loadContent(ts.ENEMY_FORMAT, readContent(`enemies/${enemy}.json`), enemy);
  outfit = def.outfits?.[Number(n ?? 1) - 1];
  if (!outfit) throw new Error(`${opt.outfit}: no such outfit`);
}

if (opt.head) {
  const clips = [...ts.loadById(ts.CLIP_FORMAT, byId('animations')).values()];
  const table = ts.headTable(skeleton, clips);
  const file = 'packages/shared/src/sim/head-table.ts';
  writeFileSync(file, ts.headTableSource(table));
  const cm = (n) => (n * 100).toFixed(1).padStart(6);
  console.log(`${file}: our body's head table (m/s; cm)`);
  console.log('  upright   along   down');
  for (const [speed, along, drop] of table.moving)
    console.log(`  ${speed.toFixed(1).padStart(7)} ${cm(along)} ${cm(drop)}`);
  console.log('  crouched forward  left   down');
  for (const [speed, fwd, left, drop] of table.crouch)
    console.log(`  ${speed.toFixed(1).padStart(8)} ${cm(fwd)} ${cm(left)} ${cm(drop)}`);
  const [pf, pl, pd] = table.prone;
  console.log(`  prone    ${cm(pf)} ${cm(pl)} ${cm(pd)}`);
  if (!opt.fit && !opt.spread && !opt.zones && !opt.envelope && !opt.clips) process.exit(0);
}

if (opt.actions) {
  const actions = ts.loadById(ts.ACTION_FORMAT, byId('actions'));
  const ids = opt.actions.length ? opt.actions : [...actions.keys()].sort();
  const L = ts.ACTION_LIMITS;
  const cell = (v, limit) => ((v * 100).toFixed(1) + (v > limit + 1e-9 ? '!' : ' ')).padStart(7);
  console.log(
    `${'action'.padEnd(14)} ${'gun'.padEnd(16)} layer  right   left   jump   (cm; ! past ACTION_LIMITS)`,
  );
  for (const id of ids) {
    const def = actions.get(id);
    if (!def) throw new Error(`no action ${id}`);
    const rows = [];
    for (const gun of ts.actionGuns(def, items))
      for (const layer of ['bare', 'rig'])
        rows.push(ts.actionCheck(def, skeleton, items, gun, layer));
    const score = (r) => Math.max(r.right / L.right, r.left / L.left, r.jump / L.jump);
    const shown = opt.each ? rows : [rows.reduce((a, b) => (score(b) > score(a) ? b : a))];
    for (const r of shown) {
      const where =
        r.left > L.left ? `  left at ${r.leftAt.share.toFixed(2)} to ${r.leftAt.place}` : '';
      console.log(
        `${id.padEnd(14)} ${r.gun.padEnd(16)} ${r.layer.padEnd(5)}${cell(r.right, L.right)}${cell(r.left, L.left)}${cell(r.jump, L.jump)}${where}`,
      );
    }
  }
  if (!opt.fit && !opt.spread && !opt.zones && !opt.envelope && !opt.clips) process.exit(0);
}

if (opt.clips) {
  const clips = ts.loadById(ts.CLIP_FORMAT, byId('animations'));
  const ids = opt.clips.length ? opt.clips : [...clips.keys()].sort();
  const L = ts.CLIP_LIMITS;
  const cell = (v, limit, scale, digits = 1) => {
    if (v === null) return '–'.padStart(6);
    const text = (v * scale).toFixed(digits) + (v > limit + 1e-9 ? '!' : ' ');
    return text.padStart(6);
  };
  console.log(
    `${'clip'.padEnd(14)} slide  floor  limit  arms   seam   (cm, cm, °, cm, ratio; ! past CLIP_LIMITS)`,
  );
  for (const id of ids) {
    const def = clips.get(id);
    if (!def) throw new Error(`no clip ${id}`);
    // A legs clip with its upper body over it, as the player shows it.
    const r = ts.clipCheck(
      def,
      skeleton,
      body,
      def.layer === 'lower' ? clips.get(`${id}-upper`) : undefined,
    );
    const notes = [];
    if (r.slide > L.slide && r.slideAt)
      notes.push(
        `slide: ${r.slideAt.bone} at ${r.slideAt.t.toFixed(2)} s, (${r.slideAt.point.map((n) => n.toFixed(3)).join(', ')})`,
      );
    if (r.limit > L.limit) notes.push(`limit: ${r.limitBone}`);
    const where = notes.length ? `  ${notes.join('; ')}` : '';
    console.log(
      `${id.padEnd(14)}${cell(r.slide, L.slide, 100)} ${cell(r.floor, L.floor, 100)} ${cell(r.limit, L.limit, 1)} ${cell(r.arms, L.arms, 100)} ${cell(r.seam, L.seam, 1, 2)}${where}`,
    );
  }
  if (!opt.fit && !opt.spread && !opt.zones && !opt.envelope) process.exit(0);
}

if (opt.envelope) {
  // Items that share a model are listed once, with how many share it.
  const seen = new Map();
  for (const r of ts.envelopeFit(items)) {
    const key = JSON.stringify(items.get(r.item).model.parts.map((p) => ({ ...p, color: 0 })));
    if (seen.has(key)) seen.get(key).n++;
    else seen.set(key, { ...r, n: 1 });
  }
  console.log('out of its layer (cm; · inside)   layer  part, at (rest pose, m)');
  for (const r of seen.values()) {
    const name = r.n > 1 ? `${r.item} (+${r.n - 1})` : r.item;
    const out = r.out < 0.005 ? '·' : (r.out * 100).toFixed(1);
    const at = r.out < 0.005 ? '' : `${r.part}, at ${r.at.map((n) => n.toFixed(3)).join(', ')}`;
    console.log(`${name.padEnd(30)} ${out.padStart(5)}   ${r.layer.padEnd(5)}  ${at}`);
  }
  if (!opt.fit && !opt.spread && !opt.zones) process.exit(0);
}

if (opt.zones) {
  const clips = [...ts.loadById(ts.CLIP_FORMAT, byId('animations')).values()];
  const actions = [...ts.loadById(ts.ACTION_FORMAT, byId('actions')).values()];
  const meds = [...ts.loadById(ts.MED_ACTION_FORMAT, byId('med-actions')).values()];
  const table = ts.zoneTable(skeleton, items, clips, actions, meds);
  const file = 'packages/shared/src/sim/zone-table.ts';
  writeFileSync(file, ts.zoneTableSource(table));
  const guns = Object.keys(table.guns).length;
  const rows = Object.keys(table.rows).length;
  const helmets = Object.keys(table.helmets).length;
  const visors = Object.keys(table.visors).length;
  const medRows = Object.keys(table.meds).length;
  console.log(
    `${file}: ${guns} guns in ${rows} rows, ${helmets} helmets, ${visors} visors, ${medRows} med actions`,
  );
  if (!opt.fit && !opt.spread) process.exit(0);
}

if (opt.spread) {
  const names = ts.FIT_POSES.map((p) => p.name);
  const rows = ['bare', 'armor', 'rig'].map((layer) => ({
    layer,
    cells: ts.armSpread(skeleton, items, layer),
  }));
  for (const [what, get, fmt] of [
    ['raised out (°)', (c, s) => c.raise[s], (n) => (n < 0.5 ? '·' : n.toFixed(0))],
    ['elbow turned (°)', (c, s) => c.swivel[s], (n) => (n < 0.5 ? '·' : n.toFixed(0))],
    ['elbow out from shoulder (cm)', (c, s) => c.elbowOut[s], (n) => (n * 100).toFixed(0)],
    ['elbow above shoulder (cm)', (c, s) => c.elbowUp[s], (n) => (n * 100).toFixed(0)],
    [
      'still in the torso or gear (cm)',
      (c, s) => c.inside[s],
      (n) => (n < 0.0005 ? '·' : (n * 100).toFixed(1)),
    ],
  ]) {
    console.log(`\n${what}`);
    console.log(''.padEnd(9) + names.map((n) => n.padStart(7)).join(''));
    for (const r of rows)
      for (const [side, s] of [
        ['L', 0],
        ['R', 1],
      ])
        console.log(
          `${r.layer} ${side}`.padEnd(9) + r.cells.map((c) => fmt(get(c, s)).padStart(7)).join(''),
        );
  }
  if (!opt.fit) process.exit(0);
}

if (opt.pairs) {
  // One item per model (colors aside), per slot.
  const models = (slot) => {
    const seen = new Map();
    for (const [id, def] of [...items].sort(([a], [b]) => a.localeCompare(b))) {
      const own =
        slot === 'armor'
          ? def.type === 'armor' && def.slot === 'body'
          : def.type === 'container' && def.slot === slot && def.model;
      if (!own || (slot === 'rig' && ts.isArmoredRig(def))) continue;
      const key = JSON.stringify(def.model.parts.map((p) => ({ ...p, color: 0 })));
      if (seen.has(key)) seen.get(key).same++;
      else seen.set(key, { id, same: 0 });
    }
    return [...seen.values()];
  };
  const armors = models('armor').filter((a) => !ts.bodyArmorOf(items.get(a.id))?.blocksRig);
  const rigs = models('rig');
  const packs = opt.backpacks ? models('backpack') : [{ id: null }];
  const name = (m) => (m.same ? `${m.id} (+${m.same})` : m.id);
  const fitNames = ts.FIT_POSES.map((p) => p.name);
  let worst = 0;
  console.log(
    'through: gear or body showing through gear; into: an arm or the gun sunk in (cm, · under 0.5)',
  );
  for (const armor of armors)
    for (const rig of rigs)
      for (const pack of packs) {
        const kit = { armor: armor.id, rig: rig.id, ...(pack.id ? { backpack: pack.id } : {}) };
        let through = { cm: 0, text: '' };
        let into = { cm: 0, text: '' };
        for (const row of ts.fitCheck(body, skeleton, kit, items, ts.FIT_POSES, outfit))
          row.cells.forEach((c, i) => {
            if (c.through > through.cm)
              through = { cm: c.through, text: `${c.throughBy} → ${row.item} in ${fitNames[i]}` };
            if (c.into > into.cm)
              into = { cm: c.into, text: `${c.intoBy} → ${row.item} in ${fitNames[i]}` };
          });
        worst = Math.max(worst, through.cm);
        const cm = (v) => (v.cm < 0.005 ? '·' : (v.cm * 100).toFixed(1)).padStart(5);
        const label = [name(armor), name(rig), pack.id ? name(pack) : null]
          .filter(Boolean)
          .join(' + ');
        console.log(
          `${label}\n  through ${cm(through)}  ${through.cm >= 0.005 ? through.text : ''}\n  into    ${cm(into)}  ${into.cm >= 0.005 ? into.text : ''}`,
        );
      }
  console.log(
    worst < 0.005
      ? 'every pair holds'
      : `worst through ${(worst * 100).toFixed(1)} cm: a piece is outside its envelope`,
  );
  process.exit(worst < 0.005 ? 0 : 1);
}

const kits = [];
if (opt.each) {
  for (const [id, def] of items) {
    const slot =
      def.type === 'armor'
        ? def.slot === 'helmet'
          ? 'helmet'
          : 'armor'
        : def.type === 'container'
          ? def.slot
          : null;
    if (['helmet', 'armor', 'rig', 'backpack'].includes(slot)) kits.push({ [slot]: id });
  }
} else {
  const kit = { ...ts.FIT_KIT };
  for (const [slot, id] of Object.entries(opt.kit)) {
    if (!ts.FIT_SLOTS.includes(slot))
      throw new Error(`${slot}: not a worn slot (${ts.FIT_SLOTS.join(', ')})`);
    if (id) kit[slot] = id;
    else delete kit[slot];
  }
  kits.push(kit);
}

const rows = kits.flatMap((kit) => ts.fitCheck(body, skeleton, kit, items, ts.FIT_POSES, outfit));
const names = ts.FIT_POSES.map((p) => p.name);
const cm = (m) => (m < 0.005 ? '·' : (m * 100).toFixed(1));
// Into: the deepest point (cm) and the area sunk in (cm²), as "1.2 30".
const into = (c) => (c.into < 0.005 ? '·' : `${cm(c.into)} ${Math.round(c.intoArea * 1e4)}`);
const width = Math.max(...rows.map((r) => r.item.length)) + 2;
for (const [what, cell, col, note] of [
  ['through', (c) => cm(c.through), 6, 'cm; · under 0.5'],
  ['into', into, 9, 'deepest cm, then area sunk in, cm²'],
]) {
  console.log(`\n${what} (${note})`);
  console.log(''.padEnd(width) + names.map((n) => n.padStart(col)).join('') + '   worst');
  for (const r of rows) {
    let at = 0;
    r.cells.forEach((c, i) => {
      if (c[what] > r.cells[at][what] + 1e-4) at = i;
    });
    const worst = r.cells[at];
    const where = opt.where ? ` at ${worst[`${what}At`].map((n) => n.toFixed(3)).join(', ')}` : '';
    const by = worst[what] >= 0.005 ? `${worst[`${what}By`]} in ${names[at]}${where}` : '';
    console.log(
      r.item.padEnd(width) + r.cells.map((c) => cell(c).padStart(col)).join('') + `   ${by}`,
    );
  }
}
