import {
  MOVEMENT,
  createHealth,
  giveWeapon,
  wearArmor,
  type Character,
  type ItemDb,
  heldWeapon,
  type Outfit,
  createGear,
  createItem,
  equip,
} from '@mes/shared';
import * as THREE from 'three';
import { loadEnemies, loadItems } from '../content';
import { CapsuleBody } from '../render/capsule-body';
import { DEFAULT_OUTFIT, loadCharacter } from '../render/character';
import { CharacterBody, CharacterRig } from '../render/character-body';
import type { GameBody } from '../render/game-body';
import { OwnBody } from '../render/own-body';
import { startOwnBodies } from './own';
import { startClipFilm } from './film';
import { startBodySheet } from './sheet';
import { startHandsSheet } from './hands';

/** One pose to show: a character set up in that state. */
interface Pose {
  name: string;
  set: (c: Character, items: ItemDb) => void;
  /** Swings its knife over and over. */
  slash?: boolean;
  /** Drawn in this enemy type's first outfit, not the default (Jug's plating). */
  enemy?: string;
  /** None of the shared demo gear (helmet, plate carrier, backpack) on top. */
  ownGear?: boolean;
}

const rifle = (c: Character, items: ItemDb): void => void giveWeapon(c, items, 'akm', ['red-dot']);
const pistol = (c: Character, items: ItemDb): void => void giveWeapon(c, items, 'm9a3');
const knife = (c: Character): void => void (c.gear.hand = 'knife');
const moving = (fwd: number, right: number) => (c: Character) => {
  // Facing −z: forward is −z and right is +x.
  c.vx = right;
  c.vz = -fwd;
};

const POSES: Pose[] = [
  { name: 'rifle low', set: rifle },
  { name: 'rifle aimed', set: (c, i) => (rifle(c, i), (c.aim = 1)) },
  { name: 'rifle aim up', set: (c, i) => (rifle(c, i), (c.aim = 1), (c.pitch = 0.5)) },
  { name: 'rifle aim down', set: (c, i) => (rifle(c, i), (c.aim = 1), (c.pitch = -0.5)) },
  { name: 'pistol low', set: pistol },
  { name: 'pistol aimed', set: (c, i) => (pistol(c, i), (c.aim = 1)) },
  { name: 'walk', set: (c, i) => (rifle(c, i), moving(1.6, 0)(c)) },
  { name: 'jog', set: (c, i) => (rifle(c, i), moving(MOVEMENT.walkSpeed, 0)(c)) },
  { name: 'sprint', set: (c, i) => (rifle(c, i), moving(MOVEMENT.sprintSpeed, 0)(c)) },
  { name: 'strafe right', set: (c, i) => (rifle(c, i), moving(0, MOVEMENT.walkSpeed)(c)) },
  { name: 'backwards', set: (c, i) => (rifle(c, i), moving(-MOVEMENT.walkSpeed, 0)(c)) },
  {
    name: 'crouch aimed',
    set: (c, i) => (rifle(c, i), (c.aim = 1), (c.height = MOVEMENT.crouchHeight)),
  },
  {
    name: 'crouch walk',
    set: (c, i) => (rifle(c, i), (c.height = MOVEMENT.crouchHeight), moving(1.5, 0)(c)),
  },
  { name: 'prone', set: (c, i) => (rifle(c, i), (c.height = MOVEMENT.proneHeight)) },
  {
    name: 'crawl',
    set: (c, i) => (rifle(c, i), (c.height = MOVEMENT.proneHeight), moving(0.8, 0)(c)),
  },
  { name: 'jump', set: (c, i) => (rifle(c, i), (c.mode = 'air')) },
  { name: 'vault', set: (c, i) => (rifle(c, i), (c.mode = 'vault')) },
  { name: 'lean left aimed', set: (c, i) => (rifle(c, i), (c.aim = 1), (c.lean = -1)) },
  { name: 'lean right aimed', set: (c, i) => (rifle(c, i), (c.aim = 1), (c.lean = 1)) },
  {
    name: 'crouch lean right',
    set: (c, i) => (rifle(c, i), (c.aim = 1), (c.height = MOVEMENT.crouchHeight), (c.lean = 1)),
  },
  { name: 'reload', set: (c, i) => (rifle(c, i), (heldWeapon(c)!.reloading = 2.4)) },
  { name: 'dead', set: (c, i) => (rifle(c, i), (c.health.dead = true)) },
  {
    name: 'using a med',
    set: (c, i) => (rifle(c, i), (c.using = { grid: 0, index: 0, item: 'bandage', left: 1 })),
  },
  { name: 'knife', set: knife },
  { name: 'knife slash', set: knife, slash: true },
  { name: 'unarmed', set: () => {} },
  {
    // CH-2: a scav's uniform (jacket and chest rig plating), no armor, on the pack's body.
    name: 'Scav',
    enemy: 'scav',
    ownGear: true,
    set: (c, i) => {
      giveWeapon(c, i, 'akm');
    },
  },
  {
    // Jug standing, his plating (2026-11-08) with his kit.
    name: 'Jug',
    enemy: 'jug',
    ownGear: true,
    set: (c, i) => {
      giveWeapon(c, i, 'rpk-16', ['mag-545x39-100-jug', 'red-dot']);
      wearArmor(c, i, 'jug-mask');
      wearArmor(c, i, 'jug-armor');
      equip(c, i, 'rig', createItem(i, 'm12-patrol-rig'));
    },
  },
  {
    name: 'Jug sprint',
    enemy: 'jug',
    ownGear: true,
    set: (c, i) => {
      giveWeapon(c, i, 'rpk-16', ['mag-545x39-100-jug']);
      wearArmor(c, i, 'jug-mask');
      wearArmor(c, i, 'jug-armor');
      equip(c, i, 'rig', createItem(i, 'm12-patrol-rig'));
      moving(MOVEMENT.sprintSpeed, 0)(c);
    },
  },
  {
    // AI-7: Jug's gear, firing mid-slide.
    name: 'Jug slide',
    enemy: 'jug',
    ownGear: true,
    set: (c, i) => {
      giveWeapon(c, i, 'rpk-16', ['mag-545x39-100-jug', 'red-dot']);
      wearArmor(c, i, 'jug-mask');
      wearArmor(c, i, 'jug-armor');
      c.aim = 1;
      c.height = MOVEMENT.slideHeight;
      c.slide = { t: 0, dx: 0, dz: -1 };
      moving(MOVEMENT.slideSpeed, 0)(c);
    },
  },
];

function character(id: number, x: number): Character {
  return {
    id,
    kind: 'character',
    x,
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
    aim: 0,
    draw: 0,
    swing: 0,
    using: null,
    extracting: 0,
    recoilPitch: 0,
    recoilYaw: 0,
    ai: null,
  };
}

/**
 * /bodies: every pose the character body has, side by side, with the simulation's hit
 * zones drawn see-through over them, to check animation and that bodies match their hit
 * zones. ?focus=<n> looks at one, ?view=front|side|back|top turns the camera, ?zones=0
 * hides the hit zones, ?close frames the head, ?t=<seconds> stops time there (for screenshots).
 * ?body=pack shows the pack's body for comparing; ?body=own our body in the fit check's poses
 * (bodies/own.ts); ?body=sheet the body sheet (bodies/sheet.ts);
 * ?body=film&clip=<id> a clip's filmstrip (bodies/film.ts); ?body=hands the first-person
 * hands (bodies/hands.ts).
 */
export async function startBodies(canvas: HTMLCanvasElement, status: HTMLElement): Promise<void> {
  const q = new URLSearchParams(location.search);
  // CH-3: our own body in the fit check's poses, wearing the test kit.
  if (q.get('body') === 'own') return startOwnBodies(canvas, status, q);
  // CH-3e: kits by poses, close and at range (scripts/body-sheet.mjs).
  if (q.get('body') === 'sheet') return startBodySheet(canvas, status, q);
  // The first-person hands, a still per cell (scripts/hands-shot.mjs).
  if (q.get('body') === 'hands') return startHandsSheet(canvas, status, q);
  // CH-4a: a clip's filmstrip (scripts/anim-shot.mjs).
  if (q.get('body') === 'film') return startClipFilm(canvas, status, q);
  const items = loadItems();
  const enemies = loadEnemies();
  // Our own game body (CH-5c: the default); ?body=pack the pack's, to compare them.
  const own = q.get('body') !== 'pack';
  const rig = own ? null : new CharacterRig(await loadCharacter('/characters/mannequin.glb'));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fb4c4);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x7d8a6a }),
  );
  scene.add(ground);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 100);

  const spacing = 1.4;
  const shown = POSES.map((pose, i) => {
    const c = character(i + 1, (i - (POSES.length - 1) / 2) * spacing);
    if (!pose.ownGear) {
      if (i % 3 === 1) wearArmor(c, items, 'steel-helmet');
      if (i % 2 === 0) wearArmor(c, items, 'plate-carrier');
      if (i % 4 === 1) equip(c, items, 'backpack', createItem(items, 'small-backpack'));
    }
    pose.set(c, items);
    const outfit: Outfit = pose.enemy
      ? (enemies.types.get(pose.enemy)?.outfits?.[0] ?? DEFAULT_OUTFIT)
      : DEFAULT_OUTFIT;
    const body: GameBody = rig ? new CharacterBody(rig, outfit, c) : new OwnBody(outfit, c);
    scene.add(body.root);
    const zones = q.get('zones') === '0' ? null : new CapsuleBody(0.35);
    if (zones) scene.add(zones.root);
    return { pose, c, body, zones };
  });
  // For poking at from the console.
  (window as { bodies?: unknown }).bodies = shown;
  status.textContent = POSES.map((p, i) => `${i} ${p.name}`).join('  ');

  const focus = q.has('focus') ? shown[Number(q.get('focus'))] : undefined;
  if (focus)
    for (const s of shown) {
      s.body.root.visible = s === focus;
      if (s.zones) s.zones.root.visible = s === focus;
    }
  // ?close frames the head (for helmets and masks).
  const close = q.has('close');
  const at = new THREE.Vector3(focus ? focus.c.x : 0, close ? 1.66 : 1, 0);
  const far = close ? 0.85 : focus ? 3.2 : 26;
  const DIRS: Record<string, readonly [number, number, number]> = {
    front: [0, 0.15, -1],
    side: [1, 0.15, 0],
    back: [0, 0.15, 1],
    top: [0.01, 1, -0.3],
  };
  // One view, or with ?focus and no ?view, front, side and top side by side.
  const views = q.has('view') || !focus ? [q.get('view') ?? 'front'] : ['front', 'side', 'top'];
  const place = (view: string): void => {
    const dir = DIRS[view] ?? DIRS.front!;
    camera.position.set(at.x + dir[0] * far, at.y + dir[1] * far, at.z + dir[2] * far);
    camera.lookAt(at);
    camera.updateMatrixWorld();
  };
  place(views[0]!);

  const frustum = new THREE.Frustum();
  const vp = new THREE.Matrix4();
  const stopAt = q.has('t') ? Number(q.get('t')) : Infinity;
  let elapsed = 0;
  let last = performance.now();
  const frame = (now: number): void => {
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (elapsed >= stopAt) dt = 0;
    // Jump straight to ?t in small steps, so screenshots are repeatable.
    const steps = elapsed === 0 && stopAt < Infinity ? Math.ceil(stopAt / (1 / 60)) : 1;
    const { clientWidth: w, clientHeight: h } = canvas;
    renderer.setSize(w, h, false);
    const vw = w / views.length;
    camera.aspect = vw / h;
    camera.updateProjectionMatrix();
    place(views[0]!);
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    for (let s = 0; s < steps; s++) {
      const d = steps > 1 ? 1 / 60 : dt;
      elapsed += d;
      for (const { pose, c, body, zones } of shown) {
        // Slashes go round again, every 0.8 s.
        if (pose.slash && Math.floor(elapsed / 0.8) !== Math.floor((elapsed - d) / 0.8)) {
          body.swung();
        }
        // Reloads go round again.
        const w = heldWeapon(c);
        if (w && w.reloading > 0) {
          w.reloading -= d;
          if (w.reloading <= 0) w.reloading = 2.4;
        }
        body.update(c, items, 1, d, camera, frustum);
        zones?.update(c, items);
      }
    }
    renderer.setScissorTest(true);
    views.forEach((view, i) => {
      place(view);
      renderer.setViewport(i * vw, 0, vw, h);
      renderer.setScissor(i * vw, 0, vw, h);
      renderer.render(scene, camera);
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
