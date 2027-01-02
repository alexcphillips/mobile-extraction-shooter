import * as THREE from 'three';
import { expect, test } from 'vitest';
import {
  MOVEMENT,
  capsuleLocal,
  characterCapsules,
  createGear,
  createHealth,
  giveWeapon,
  type Character,
} from '@mes/shared';
import { loadItems } from '../content';
import { DEFAULT_OUTFIT } from './character';
import { OwnBody } from './own-body';
import type { Pose } from './skeleton-pose';

function character(lean: number): Character {
  return {
    id: 1,
    kind: 'character',
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    mode: 'ground',
    height: MOVEMENT.standHeight,
    ladder: -1,
    vaulting: null,
    jumpHeld: false,
    landingSpeed: 0,
    health: createHealth(),
    gear: createGear(false),
    marked: false,
    aim: 1,
    draw: 0,
    swing: 0,
    using: null,
    extracting: 0,
    recoilPitch: 0,
    recoilYaw: 0,
    ai: null,
    lean,
  } as Character;
}

/** The gun's place from the head, aimed, after a second of settling. */
function gunFromHead(lean: number): THREE.Vector3 {
  const items = loadItems();
  const c = character(lean);
  giveWeapon(c, items, 'akm', ['red-dot'], 'ammo-762x39');
  const body = new OwnBody(DEFAULT_OUTFIT, c);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.5, 5);
  camera.updateMatrixWorld();
  const all = new THREE.Frustum(new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
  for (let i = 0; i < 60; i++) {
    body.tick(c);
    body.update(c, items, 1, 1 / 60, camera, all);
  }
  const pose = (body as unknown as { pose: Pose }).pose;
  const head = pose.position(pose.skeleton.index.head!, new THREE.Vector3());
  return new THREE.Vector3()
    .setFromMatrixPosition(new THREE.Matrix4().fromArray(pose.weapon))
    .sub(head);
}

test('leaning, the aimed gun tips with the head and stays on the eye', () => {
  const upright = gunFromHead(0);
  for (const lean of [-1, 1]) {
    // Upright's gap, tipped with the lean about the forward axis.
    const want = upright
      .clone()
      .applyAxisAngle(new THREE.Vector3(0, 0, -1), lean * MOVEMENT.leanAngle);
    expect(Math.abs(gunFromHead(lean).x - want.x)).toBeLessThan(0.02);
  }
});

/** The drawn wrists against the sim's arm zones', in the character's frame (cm). */
function wristGap(height: number, aim: number): number {
  const items = loadItems();
  const c = character(0);
  c.height = height;
  c.aim = aim;
  giveWeapon(c, items, 'akm', ['red-dot'], 'ammo-762x39');
  const body = new OwnBody(DEFAULT_OUTFIT, c);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.5, 5);
  camera.updateMatrixWorld();
  const all = new THREE.Frustum(new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6));
  for (let i = 0; i < 60; i++) {
    body.tick(c);
    body.update(c, items, 1, 1 / 60, camera, all);
  }
  const pose = (body as unknown as { pose: Pose }).pose;
  const { index } = pose.skeleton;
  const caps = characterCapsules(c);
  const a = [0, 0, 0];
  const b = [0, 0, 0];
  let worst = 0;
  // The last four capsules are the arms: upper arm, forearm; left, then right.
  for (const [cap, hand] of [
    [caps[caps.length - 3]!, index.handL],
    [caps[caps.length - 1]!, index.handR],
  ] as const) {
    capsuleLocal(c, cap, a, b);
    const drawn = pose.position(hand, new THREE.Vector3());
    worst = Math.max(worst, Math.hypot(drawn.x - b[0]!, drawn.y - b[1]!, -drawn.z - b[2]!));
  }
  return worst * 100;
}

test('keeps the arm zones on the drawn hands in every stance (CH-5c)', () => {
  // Crouched, a gun's arms move as its hold is drawn on the crouch (sim CROUCH_ARMS); prone,
  // the clip lays them. Standing is the rest-pose table against the idle clip.
  for (const [height, aim] of [
    [MOVEMENT.standHeight, 0],
    [MOVEMENT.standHeight, 1],
    [MOVEMENT.crouchHeight, 0],
    [MOVEMENT.crouchHeight, 1],
    [MOVEMENT.proneHeight, 0],
  ] as const)
    expect(wristGap(height, aim)).toBeLessThan(4);
});

test('coming into view far off, it is posed at once and not on its turn', () => {
  const items = loadItems();
  const camera = new THREE.PerspectiveCamera();
  // Past lodFar, where a body is posed every 8 frames.
  camera.position.set(0, 1.5, 120);
  camera.updateMatrixWorld();
  const side = (d: number) =>
    new THREE.Frustum(
      ...Array.from({ length: 6 }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), d)),
    );
  const inView = side(1e6);
  const outOfView = side(-1e6);
  for (let id = 1; id <= 8; id++) {
    const c = { ...character(0), id };
    const body = new OwnBody(DEFAULT_OUTFIT, c);
    const { pose } = body as unknown as { pose: Pose };
    // Never posed, it would be drawn stiff, as it was modeled.
    const modeled = pose.skin.slice();
    body.update(c, items, 1, 1 / 60, camera, inView);
    expect(pose.skin).not.toEqual(modeled);
    // Out of view it isn't posed; crouched meanwhile, it comes back crouched.
    const standing = pose.skin.slice();
    c.height = MOVEMENT.crouchHeight;
    for (let i = 0; i < 20; i++) body.update(c, items, 1, 1 / 60, camera, outOfView);
    expect(pose.skin).toEqual(standing);
    body.update(c, items, 1, 1 / 60, camera, inView);
    expect(pose.skin).not.toEqual(standing);
  }
});
