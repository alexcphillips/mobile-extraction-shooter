// The clip writers' kit (CH-5a): the skeleton, the pose code, a bone's degrees as a clip
// writes them, the legs' IK, the hanging arms, the head's top and the clip file writer,
// shared by scripts/gen-gait.mjs (the upright cycles) and scripts/gen-poses.mjs (prone, the
// crawl, the jump, the vault and death). Not run on its own.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { importTs, readContent, SHARED } from './import-ts.mjs';

const ts = await importTs([
  SHARED,
  'packages/client/src/render/skeleton-pose.ts',
  'packages/client/src/render/clip-check.ts',
]);
const skeletonDef = readContent('characters/skeleton.json');
const skeleton = ts.compileSkeleton(skeletonDef);
const { index } = skeleton;
const bone = (name) => skeletonDef.bones.find((b) => b.name === name);

const DEG = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const smooth = (s) => s * s * (3 - 2 * s);
const lerp = (a, b, s) => a + (b - a) * s;

const r1 = (n) => Math.round(n * 10) / 10 || 0;
const r3 = (n) => Math.round(n * 1000) / 1000 || 0;
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const q = new THREE.Quaternion();
// Written the way that sits inside the bone's limits (a deep knee past YXZ's ±90° of x).
const degrees = (pose, b) =>
  ts.boneDegrees(q.fromArray(pose.local, index[b] * 4), bone(b).limits).deg.map(r1);

const hip = new THREE.Vector3();
const knee = new THREE.Vector3();
const ankle = new THREE.Vector3();
const along = new THREE.Vector3();
const hinge = new THREE.Vector3();
const xAxis = new THREE.Vector3();
const wq = new THREE.Quaternion();
const tq = new THREE.Quaternion();
const pole = new THREE.Vector3();
/**
 * A leg's IK: Pose.reach puts the ankle on the target with the knee forward, then the thigh
 * is turned about its own length so the knee bends square about its x axis, a hinge (reach
 * leaves the thigh untwisted, so the shin would bend about a tilted axis), and the shin
 * aimed at the target again. The foot ends at world rotation rot.
 */
function legIK(pose, s, to, rot, yaw = 0, kneeTo = null) {
  const [th, sh, ft] = [index[`thigh${s}`], index[`shin${s}`], index[`foot${s}`]];
  // The knee points square off the hip–ankle line, forward in the hips' own side plane (a
  // fixed forward pole lines up with a thigh raised high and twists the knee).
  pose.rotation(index.hips, wq);
  xAxis.set(1, 0, 0).applyQuaternion(wq);
  pose.position(th, hip);
  pole.subVectors(to, hip).addScaledVector(xAxis, -pole.subVectors(to, hip).dot(xAxis));
  pole
    .applyAxisAngle(xAxis, Math.PI / 2)
    .applyAxisAngle(Y, yaw)
    .normalize();
  pose.reach(th, sh, ft, to, pole, rot);
  pose.position(th, hip);
  pose.position(sh, knee);
  pose.position(ft, ankle);
  along.subVectors(knee, hip).normalize();
  // The bend's axis: the knee bending forward turns the shin about +x (−x of this cross).
  hinge.crossVectors(along, ankle.clone().sub(knee).normalize()).negate();
  if (hinge.lengthSq() > 1e-6) {
    hinge.addScaledVector(along, -hinge.dot(along)).normalize();
    pose.rotation(th, wq);
    xAxis.set(1, 0, 0).applyQuaternion(wq);
    xAxis.addScaledVector(along, -xAxis.dot(along)).normalize();
    const angle = Math.atan2(along.dot(xAxis.clone().cross(hinge)), xAxis.dot(hinge));
    tq.setFromAxisAngle(along, angle);
    pose.setWorldRotation(th, wq.premultiply(tq));
    // The shin from straight, so aiming it is one turn about the new hinge.
    pose.local.set([0, 0, 0, 1], sh * 4);
    pose.update();
    pose.aim(sh, pose.position(ft, ankle), to);
    pose.setWorldRotation(ft, rot);
    pose.update();
  }
}

const aq = new THREE.Quaternion();
const keep = new THREE.Quaternion();
const hv = new THREE.Vector3();
/**
 * An arm's IK: Pose.reach puts the wrist on the target with the elbow toward the pole, then
 * the upper arm is turned about its own length so the elbow bends square, a hinge (reach
 * leaves the upper arm untwisted, so the forearm would bend sideways), and the forearm aimed
 * at the target again. Of the two ways round, the one whose elbow sits inside its limits.
 * The hand ends at world rotation rot.
 */
function armIK(pose, s, to, poleTo, rot) {
  const [up, fo, ha] = [index[`upperArm${s}`], index[`forearm${s}`], index[`hand${s}`]];
  pose.reach(up, fo, ha, to, poleTo, rot);
  pose.position(up, hip);
  pose.position(fo, knee);
  along.subVectors(knee, hip).normalize();
  pose.rotation(up, keep);
  const limits = bone(`forearm${s}`).limits;
  const order = ts.jointOrder(`forearm${s}`);
  // The bend's plane, from the reach (the upper arm, the elbow and the wrist).
  pose.position(ha, ankle);
  hinge.crossVectors(along, ankle.clone().sub(knee).normalize());
  if (hinge.lengthSq() < 1e-8) return;
  hinge.addScaledVector(along, -hinge.dot(along)).normalize();
  hv.set(0, 1, 0).applyQuaternion(keep);
  hv.addScaledVector(along, -hv.dot(along)).normalize();
  let best = null;
  for (const turn of [0, Math.PI]) {
    // The twist that brings the upper arm's y (the elbow's hinge) square to the bend.
    const angle = Math.atan2(along.dot(hv.clone().cross(hinge)), hv.dot(hinge)) + turn;
    pose.setWorldRotation(up, wq.copy(keep).premultiply(tq.setFromAxisAngle(along, angle)));
    pose.local.set([0, 0, 0, 1], fo * 4);
    pose.update();
    pose.aim(fo, pose.position(ha, ankle), to);
    const past = ts.jointDegrees(aq.fromArray(pose.local, fo * 4), limits, order).past;
    if (!best || past < best.past) best = { past, angle };
  }
  pose.setWorldRotation(up, wq.copy(keep).premultiply(tq.setFromAxisAngle(along, best.angle)));
  pose.local.set([0, 0, 0, 1], fo * 4);
  pose.update();
  pose.aim(fo, pose.position(ha, ankle), to);
  pose.setWorldRotation(ha, rot);
  pose.update();
}

const LOWER = ['hips', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const ARMS = ['upperArmL', 'forearmL', 'handL', 'upperArmR', 'forearmR', 'handR'];
const UPPER = ['spine', 'chest', 'neck', 'head', ...ARMS];

/** The hanging arms (armsDown), kept inside each joint's limits (the code pose may roll a
 * forearm a degree past), and which way about each upper arm's y bends the elbow forward. */
const ARMS_BASE = (() => {
  const pose = new ts.Pose(skeleton);
  ts.armsDown(pose, 'bare');
  for (const b of ARMS) {
    const l = bone(b).limits;
    const axis = ts.jointOrder(b);
    const d = ts.jointDegrees(q.fromArray(pose.local, index[b] * 4), l, axis).deg;
    const c = d.map((v, k) => Math.min(l.max[k], Math.max(l.min[k], v)));
    ts.jointRotation(c, axis, q).toArray(pose.local, index[b] * 4);
  }
  const local = Float32Array.from(pose.local);
  const hand = new THREE.Vector3();
  const hinge = {};
  for (const s of ['L', 'R']) {
    pose.local.set(local);
    pose.update();
    const before = pose.position(index[`hand${s}`], hand).z;
    pose.turnLocal(index[`forearm${s}`], Y, 0.3);
    pose.update();
    hinge[s] = pose.position(index[`hand${s}`], hand).z < before ? 1 : -1;
  }
  return { local, hinge };
})();

/** The head's top (m): the head volume's top, posed. */
const HV = skeletonDef.headVolume;
const headTop = (pose) => {
  const m = new THREE.Matrix4().fromArray(pose.world, index.head * 16);
  let top = -Infinity;
  for (const e of [HV.a, HV.b])
    top = Math.max(top, new THREE.Vector3(...e).applyMatrix4(m).y + HV.radius);
  return top;
};

/** One key a line, as the rest of content/ is laid out by hand. */
function format(clip) {
  const rows = (keys) => keys.map((k) => `      ${JSON.stringify(k)}`).join(',\n');
  const head = Object.entries(clip)
    .filter(([k]) => k !== 'keys' && k !== 'move')
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  const keys = Object.entries(clip.keys)
    .map(([b, k]) => `    ${JSON.stringify(b)}: [\n${rows(k)}\n    ]`)
    .join(',\n');
  const parts = [...head, `  "keys": {\n${keys}\n  }`];
  if (clip.move)
    parts.push(`  "move": [\n${clip.move.map((k) => `    ${JSON.stringify(k)}`).join(',\n')}\n  ]`);
  return `{\n${parts.join(',\n')}\n}\n`;
}

const body = ts.loadContent(ts.BODY_FORMAT, readContent('characters/body.json'), 'body');
const corners = ts.partCorners(body);
const cm = new THREE.Matrix4();
const cv = new THREE.Vector3();
/** The posed body's lowest point (m): what rests on the floor. Or only these bones'. */
function lowest(pose, only = null) {
  let low = Infinity;
  for (const [b, list] of corners) {
    if (only && !only.includes(b)) continue;
    cm.fromArray(pose.skin, index[b] * 16);
    for (const c of list) low = Math.min(low, cv.copy(c).applyMatrix4(cm).y);
  }
  return low;
}

/** Writes clips to content/animations (or, dry, says which would change). */
export function writeClips(list, dry) {
  const dir = 'content/animations';
  if (!existsSync(dir)) mkdirSync(dir);
  for (const clip of list) {
    const file = `${dir}/${clip.id}.json`;
    const text = format(clip);
    const same = existsSync(file) && readFileSync(file, 'utf8') === text;
    if (dry) console.log(`${file}: ${same ? 'matches' : 'would change'}`);
    else {
      writeFileSync(file, text);
      console.log(`${file}: ${clip.length} s, ${Object.keys(clip.keys).length} bones`);
    }
  }
}

export {
  THREE,
  ts,
  skeletonDef,
  skeleton,
  index,
  bone,
  DEG,
  X,
  Y,
  smooth,
  lerp,
  r1,
  r3,
  euler,
  q,
  degrees,
  legIK,
  armIK,
  lowest,
  LOWER,
  ARMS,
  UPPER,
  ARMS_BASE,
  headTop,
};
