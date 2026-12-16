import {
  CARRIER,
  MAG_CHECK,
  RELOAD,
  createWeapon,
  timeToUse,
  weaponDef,
  type ActionDef,
  type ItemDb,
  type Layer,
} from '@mes/shared';
import * as THREE from 'three';
import {
  loadActions,
  loadBody,
  loadClips,
  loadItems,
  loadMedActions,
  loadSkeleton,
} from '../content';
import {
  BodyMesh,
  NO_WORN,
  bodyGeometry,
  itemInHandGeometry,
  type WornGear,
} from '../render/body-model';
import { createMedFrame, medActionFor, sampleMedAction } from '../render/med-actions';
import { kitLayer, type FitKit } from '../render/fit-check';
import { createActionFrame, sampleAction } from '../render/gun-actions';
import { gunModel, type GunModel } from '../render/gun-model';
import {
  Pose,
  compileSkeleton,
  gunInHand,
  holdGun,
  holdMed,
  type GunHold,
  type HeldAction,
} from '../render/skeleton-pose';
import { clipPose } from './clip-pose';
import { outfitOf } from './own';

/**
 * /bodies?body=film&clip=walk (CH-4a): a clip's filmstrip. Frames across one cycle, from
 * the side (the body walking to the right) and from the front, on a ground line; the last
 * column is the trails: where the ankles, toes and wrists go over the cycle (the body's
 * frame, so a planted foot draws a flat line back along the ground), over the first frame.
 * `scripts/anim-shot.mjs` screenshots it once `data-film="ready"` is on the body.
 * ?frames=8, ?kit={"armor":"plate-carrier"} (JSON), ?outfit=scav-2, ?view=upper (closer, on
 * the chest and arms).
 *
 * A gun action (CH-6a, content/actions) by its id shows the same way, standing idle with a
 * gun held at the low ready (?gun=akm, or the m9a3 for a pistol's), across its whole time
 * at the gun's reload time; the trails are the wrists and the magazine's middle. A med
 * action (CH-6b, content/med-actions) likewise, with the gun carried (?gun=) and an item it
 * plays for in the hand (?item=, else the first), across the item's use time.
 */
const LABEL_W = 70;
const HEAD_H = 22;
const CELL_W = 150;
const CELL_H = 230;
/** Meters the views show across a cell's height (feet to over the head). */
const VIEW_H = 2.1;
/** ?view=upper: meters across a cell's height, and the height it's centered on. */
const UPPER_H = 1.0;
const UPPER_MID = 1.2;
/** Samples the trails are drawn through. */
const TRAIL = 96;

export function startClipFilm(
  canvas: HTMLCanvasElement,
  status: HTMLElement,
  q: URLSearchParams,
): void {
  const items = loadItems();
  const skeleton = compileSkeleton(loadSkeleton());
  const body = loadBody();
  const id = q.get('clip') ?? 'walk';
  const action = loadActions().get(id);
  const medActions = loadMedActions();
  const med = action ? null : (medActions.get(id) ?? null);
  // ?clip=hold (CH-6c): a gun's hold across the whole look, down to up (?aim=0 low ready, 1 aimed).
  const holdView = id === 'hold';
  const holdAim = Math.min(1, Math.max(0, Number(q.get('aim') ?? 0)));
  const def = action || med || holdView ? null : loadClips().get(id);
  if (!def && !action && !med && !holdView) {
    status.textContent = `no clip or action ${id}`;
    return;
  }
  const frames = Math.max(1, Number(q.get('frames') ?? 8));
  const kit: FitKit = q.has('kit') ? (JSON.parse(q.get('kit')!) as FitKit) : {};
  const layer = kitLayer(kit);
  const worn: WornGear = { ...NO_WORN, ...kit };
  const gunId = q.get('gun') ?? (action?.hold === 'pistol' ? 'm9a3' : 'akm');
  const gun = action || med || holdView ? gunModel(createWeapon(items, gunId), items) : null;
  const itemId = med
    ? (q.get('item') ??
      [...items.keys()].find((i) => medActionFor(medActions, items, i) === med) ??
      null)
    : null;
  const seconds = action
    ? reloadSeconds(items, gunId, action.kind)
    : med
      ? (itemId && timeToUse(items, itemId)) || CARRIER.swapTime
      : (def?.length ?? 1);
  const carried = gun ? gunInHand(gun.grip, new THREE.Matrix4()) : null;
  const geometry = bodyGeometry(
    body,
    skeleton,
    outfitOf(q.get('outfit')),
    worn,
    items,
    gun?.shapes ?? null,
    gun?.mag ?? null,
  );
  /** The look at part of the hold view: −1.4 rad at the first frame to 1.4 at the last. */
  const pitchAt = (part: number): number =>
    Math.min(1.4, -1.4 + 2.8 * part * (frames / Math.max(1, frames - 1)));
  const poseAt = (p: Pose, part: number): void => {
    if (holdView && gun) {
      clipPose(p, 'idle', 0, layer);
      hold.kind = gun.hold;
      hold.aim = holdAim;
      hold.pitch = pitchAt(part);
      holdGun(p, hold, gun, layer);
      p.update();
      return;
    }
    if (med) {
      clipPose(p, 'idle', 0, layer);
      sampleMedAction(med, part, medFrame);
      holdMed(p, medFrame, carried);
      p.update();
      return;
    }
    if (!action || !gun) return clipPose(p, id, part, layer);
    clipPose(p, 'idle', 0, layer);
    actionPose(p, action, gun, part, seconds, layer);
  };

  const cols = frames + 1;
  const width = cols * CELL_W;
  const height = 2 * CELL_H;
  document.body.style.background = '#1d2126';
  status.textContent = '';
  const hud = document.getElementById('hud');
  if (hud) hud.style.display = 'none';
  Object.assign(canvas.style, {
    position: 'absolute',
    left: `${LABEL_W}px`,
    top: `${HEAD_H}px`,
    width: `${width}px`,
    height: `${height}px`,
  });
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fb4c4);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x556655, 1));
  // The ground line: a thin dark slab at y = 0, seen edge on from the side and front.
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(8, 0.006, 8).translate(0, -0.003, 0),
    new THREE.MeshBasicMaterial({ color: 0x3b4436 }),
  );
  scene.add(ground);

  // One body per frame (all at the origin, each drawn alone in its cells).
  const meshes: THREE.Object3D[] = [];
  for (let f = 0; f <= frames; f++) {
    const pose = new Pose(skeleton);
    poseAt(pose, f < frames ? f / frames : 0);
    const mesh = new BodyMesh(geometry, skeleton);
    if (itemId) mesh.setItem(itemInHandGeometry(items, itemId));
    mesh.pose(pose);
    mesh.mesh.visible = false;
    scene.add(mesh.mesh);
    meshes.push(mesh.mesh);
  }
  // The trails, in the body's frame: ankles and toes (feet), wrists (hands).
  const trails = new THREE.Group();
  trails.visible = false;
  scene.add(trails);
  const pose = new Pose(skeleton);
  const toeL = new THREE.Vector3(-0.1, 0, -0.188);
  const toeR = new THREE.Vector3(0.1, 0, -0.188);
  const tracks: { color: number; at: (p: Pose, out: THREE.Vector3) => THREE.Vector3 }[] = [
    { color: 0x1f6fd1, at: (p, o) => p.position(skeleton.index.footL, o) },
    { color: 0xd1401f, at: (p, o) => p.position(skeleton.index.footR, o) },
    { color: 0x1f6fd1, at: (p, o) => o.copy(toeL).applyMatrix4(skinOf(p, 'footL')) },
    { color: 0xd1401f, at: (p, o) => o.copy(toeR).applyMatrix4(skinOf(p, 'footR')) },
    { color: 0x6fb0ff, at: (p, o) => p.position(skeleton.index.handL, o) },
    { color: 0xff9a6f, at: (p, o) => p.position(skeleton.index.handR, o) },
  ];
  if (gun?.mag)
    tracks.push({
      color: 0xf2d04a,
      at: (p, o) =>
        o.fromArray(gun.magGrip).applyMatrix4(m.fromArray(p.ownMagazine ? p.magazine : p.weapon)),
    });
  const m = new THREE.Matrix4();
  const skinOf = (p: Pose, bone: 'footL' | 'footR'): THREE.Matrix4 =>
    m.fromArray(p.skin, skeleton.index[bone] * 16);
  const lines = tracks.map(() => [] as THREE.Vector3[]);
  for (let i = 0; i <= TRAIL; i++) {
    poseAt(pose, action || med || holdView ? i / TRAIL : (i % TRAIL) / TRAIL);
    tracks.forEach((tr, k) => lines[k]!.push(tr.at(pose, new THREE.Vector3())));
  }
  tracks.forEach((tr, k) =>
    trails.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(lines[k]!),
        new THREE.LineBasicMaterial({ color: tr.color, depthTest: false }),
      ),
    ),
  );

  // Orthographic: from the right side (the body faces −z, to the left) and the front.
  // ?view=upper: closer, on the chest and arms (for gun actions).
  const upper = q.get('view') === 'upper';
  const half = (upper ? UPPER_H : VIEW_H) / 2;
  const middle = upper ? UPPER_MID : half - 0.05;
  const aspect = CELL_W / CELL_H;
  const camera = (pos: THREE.Vector3): THREE.OrthographicCamera => {
    const c = new THREE.OrthographicCamera(-half * aspect, half * aspect, half, -half, 0.1, 20);
    c.position.copy(pos).add(new THREE.Vector3(0, middle, 0));
    c.lookAt(0, middle, 0);
    return c;
  };
  const views = [camera(new THREE.Vector3(5, 0, 0)), camera(new THREE.Vector3(0, 0, -5))];

  renderer.setScissorTest(true);
  views.forEach((cam, r) => {
    const y = height - (r + 1) * CELL_H;
    for (let c = 0; c < cols; c++) {
      const mesh = meshes[c < frames ? c : 0]!;
      mesh.visible = true;
      trails.visible = c === frames;
      renderer.setViewport(c * CELL_W, y, CELL_W, CELL_H);
      renderer.setScissor(c * CELL_W, y, CELL_W, CELL_H);
      renderer.render(scene, cam);
      mesh.visible = false;
      trails.visible = false;
    }
  });

  const label = (text: string, css: Partial<CSSStyleDeclaration>): void => {
    const el = document.createElement('div');
    el.textContent = text;
    Object.assign(el.style, {
      position: 'absolute',
      color: '#d8dde3',
      font: '11px/1.35 ui-monospace, Menlo, monospace',
      whiteSpace: 'pre-wrap',
      ...css,
    });
    document.body.appendChild(el);
  };
  const title = holdView
    ? `hold · ${gunId} · ${holdAim === 1 ? 'aimed' : holdAim === 0 ? 'low ready' : `aim ${holdAim}`} · look −1.4 to 1.4 rad`
    : action
      ? `${id} · ${gunId} · ${seconds.toFixed(2)} s`
      : med
        ? `${id} · ${itemId ?? 'no item'} · ${gunId} · ${seconds.toFixed(2)} s`
        : `${id} · ${def!.length} s${def!.speed ? ` · ${def!.speed} m/s` : ''}`;
  label(title, {
    left: '4px',
    top: '4px',
    width: `${LABEL_W + width}px`,
  });
  for (let c = 0; c < cols; c++)
    label(
      c < frames
        ? holdView
          ? `${pitchAt(c / frames).toFixed(2)} rad`
          : `${((c / frames) * seconds).toFixed(2)} s`
        : 'trails',
      {
        left: `${LABEL_W + c * CELL_W}px`,
        top: `${HEAD_H + 2}px`,
        width: `${CELL_W}px`,
        textAlign: 'center',
      },
    );
  ['side', 'front'].forEach((v, r) =>
    label(v, { left: '6px', top: `${HEAD_H + r * CELL_H + 20}px`, width: `${LABEL_W - 8}px` }),
  );
  document.body.dataset.film = 'ready';
}

/** A gun's time for an action: its reload time (a fast one's share of it), or a check's. */
function reloadSeconds(items: ItemDb, gun: string, kind: string): number {
  if (kind === 'check') return MAG_CHECK.time;
  const t = weaponDef(items, gun).reloadTime;
  return kind === 'quick' ? t * RELOAD.quick : t;
}

const hold: GunHold = { kind: 'rifle', aim: 0, pitch: 0, tilt: 0, kick: 0 };
const held: HeldAction = { frame: createActionFrame(), gun: null! };
const medFrame = createMedFrame();

/** Holds the gun at the low ready, standing, through an action at part (0–1) of it. */
function actionPose(
  pose: Pose,
  action: ActionDef,
  gun: GunModel,
  part: number,
  seconds: number,
  layer: Layer,
): void {
  hold.kind = gun.hold;
  sampleAction(action, part, seconds, held.frame);
  held.gun = gun;
  holdGun(pose, hold, gun, layer, held);
  pose.update();
}
