import { carriedKey, carriedPieces } from './carried-gear';
import {
  ATTACHMENT_SLOTS,
  MOVEMENT,
  heldWeapon,
  hypot,
  layerOf,
  type Character,
  type ItemDb,
  type Outfit,
  type ActionDef,
  type MedActionDef,
  type WeaponState,
} from '@mes/shared';
import * as THREE from 'three';
import { loadBody, loadClips, loadSkeleton } from '../content';
import { actionFor, medActionForItem } from './action-content';
import { createMedFrame, sampleMedAction, type MedFrame } from './med-actions';
import { createActionFrame, sampleAction } from './gun-actions';
import { BodyMesh, bodyGeometry, itemInHandGeometry, type WornGear } from './body-model';
import { characterMaterial } from './character';
import type { LightUniforms } from './material';
import type { GameBody } from './game-body';
import { gunKey, gunModel, knifeModel, type GunModel } from './gun-model';
import { fistInRest, knifeInHand } from './knife-hold';
import { Shading, type StandingLight } from './light-bake';
import {
  ClipLayer,
  Pose,
  carryGun,
  clearArms,
  compileClip,
  compileSkeleton,
  gunInHand,
  holdGun,
  type GunHold,
  type HeldAction,
  holdKnife,
  holdMed,
  type Clip,
  type Skeleton,
} from './skeleton-pose';

/**
 * Our own body in the game (CH-5b): the game's side of a character, as the pack's
 * CharacterBody is, from our skeleton, clips and code poses. Each legs clip plays with its
 * `<id>-upper` clip; on top, in code: the legs turned toward the move (or the clip played
 * backwards), the slide, the lean, a flinch, and the gun or knife held by IK (or carried in
 * the right hand while it can't be aimed). One draw a body: the gun rides its weapon bone.
 */

/** Where a body's darkness is sampled, above its feet (meters). */
const CHEST = 1.2;

const TUNE = {
  /** Below this speed (m/s) it stands still; between the runs it picks by speed. */
  still: 0.4,
  walkUpTo: 2.2,
  runUpTo: 4.8,
  /** A body lying down crawls above this. */
  crawlFrom: 0.2,
  /** Crossfade times in seconds. */
  fade: 0.2,
  /** A knife swing lasts this long (s). */
  slash: 0.3,
  /** Furthest the legs turn from where the body faces (rad), and beyond this, backwards. */
  maxTwist: 1.2,
  backwards: 1.9,
  twistRate: 10,
  /** The lean: how fast it eases (1/s), and the share the spine takes (the chest the rest). */
  leanRate: 20,
  leanLow: 0.6,
  /** The slide: how fast it eases, how far the hips tip back and the chest comes forward. */
  slideRate: 14,
  slideBack: 0.6,
  slideChest: 0.4,
  /** A flinch tips the chest back this far (rad), and eases over this long (s). */
  flinch: 0.25,
  flinchFor: 0.15,
  kickFor: 0.08,
  /** Within this far (m) and on screen, the hands go on the gun; else it's carried. */
  ikRange: 30,
  /** Pose every frame within lodNear, then every 2, 4 and 8 frames; off screen every 8. */
  lodNear: 20,
  lodMid: 45,
  lodFar: 80,
  /** The most animation time caught up in one go (s). */
  catchUp: 0.5,
  /** Dead this long (s), it stops being posed. */
  deadFreeze: 3,
};

/** The skeleton, the body and the clips, compiled once for every body. */
interface Shared {
  skeleton: Skeleton;
  body: ReturnType<typeof loadBody>;
  clips: Map<string, Clip>;
  /** Each legs clip's ground speed (m/s). */
  speeds: Map<string, number>;
  /** Geometry by outfit and look, shared by every body that looks the same. */
  looks: WeakMap<Outfit, Map<string, THREE.BufferGeometry>>;
}
let shared: Shared | null = null;
function sharedParts(): Shared {
  if (shared) return shared;
  const skeleton = compileSkeleton(loadSkeleton());
  const clips = new Map<string, Clip>();
  const speeds = new Map<string, number>();
  for (const [id, def] of loadClips()) {
    clips.set(id, compileClip(def, skeleton));
    if (def.speed) speeds.set(id, def.speed);
  }
  shared = { skeleton, body: loadBody(), clips, speeds, looks: new WeakMap() };
  return shared;
}

const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);
const FORWARD = new THREE.Vector3(0, 0, -1);
const hold: GunHold = { kind: 'rifle', aim: 0, pitch: 0, tilt: 0, kick: 0 };
const sphere = new THREE.Sphere();
const m1 = new THREE.Matrix4();
const handGrip = new THREE.Matrix4();

/** Reports a fault to the page's error watcher (errors.ts) without throwing: the frame goes on. */
function fault(message: string): void {
  const err = new Error(message);
  console.error(err);
  (globalThis as { reportError?: (e: unknown) => void }).reportError?.(err);
}

/** The gun slots that may be carried while something else is held. */
const CARRIED_SLOTS = ['primary1', 'primary2', 'sidearm'] as const;

export class OwnBody implements GameBody {
  readonly root = new THREE.Group();
  private readonly parts = sharedParts();
  private readonly pose: Pose;
  private readonly mesh: BodyMesh;
  private readonly material: THREE.MeshBasicMaterial;
  private readonly shading = new Shading();
  private readonly legs = new ClipLayer();
  private readonly top = new ClipLayer();
  private legsId = '';
  private look = '';
  /** What the look was last worked out from, to tell a change without building its key. */
  private readonly seen: unknown[] = [];
  private gun: GunModel | null = null;
  /** The knife's grip, when the knife is out (and no gun). */
  private knife: readonly [number, number, number] | null = null;
  private readonly carried = new THREE.Matrix4();
  /** The gun action playing (CH-6a), filled in each frame, and the seconds it was given. */
  private readonly act: HeldAction = {
    frame: createActionFrame(),
    gun: { grip: [0, 0, 0], support: [0, 0, 0], well: [0, 0, 0], magGrip: [0, 0, 0] },
  };
  private actionTotal = 0;
  private actionLeft = 0;
  /** The med action playing (CH-6b): the item used, its action, and its time as for actions. */
  private medItem = '';
  private med: MedActionDef | null = null;
  private readonly medFrame = createMedFrame();
  private medTotal = 0;
  private medLeft = 0;
  /** A knife swing: 1 as it starts, down to 0 as it ends. */
  private slash = 0;
  private twist = 0;
  private lean = 0;
  private slid = 0;
  private kick = 0;
  private flinch = 0;
  private deadFor = 0;
  /** Not animated yet: one already dead when first drawn is lying where it fell. */
  private fresh = true;
  /** In view last frame: coming into it, it's posed at once rather than on its turn. */
  private inView = false;
  private pending = 0;
  private frame: number;
  private readonly prev = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly cur = { x: 0, y: 0, z: 0, yaw: 0 };

  constructor(
    private readonly outfit: Outfit,
    c: Character,
    /** Draw the body's surface detail (CS-7): the lobby, seen close and never fought. */
    private readonly detail = false,
    /** A light of its own instead of the scene's (the lobby's figure, turned with it). */
    light?: LightUniforms,
  ) {
    this.material = characterMaterial(light);
    this.pose = new Pose(this.parts.skeleton);
    this.mesh = new BodyMesh(new THREE.BufferGeometry(), this.parts.skeleton, this.material);
    this.root.add(this.mesh.mesh);
    this.frame = c.id;
    this.tick(c);
    this.tick(c);
  }

  /** After each tick: where the character is now, to interpolate from the last. */
  tick(ch: Character): void {
    Object.assign(this.prev, this.cur);
    this.cur.x = ch.x;
    this.cur.y = ch.y;
    this.cur.z = ch.z;
    this.cur.yaw = ch.yaw;
  }

  get laserCount(): number {
    return this.gun?.lasers.length ?? 0;
  }

  /** Laser i's lens in the world and the way its gun points (unit): the gun's −z. */
  laserRay(i: number, from: THREE.Vector3, dir: THREE.Vector3): void {
    m1.fromArray(this.pose.weapon).premultiply(this.root.matrixWorld);
    from.set(...this.gun!.lasers[i]!).applyMatrix4(m1);
    dir.setFromMatrixColumn(m1, 2).normalize().negate();
  }

  lightLens(out: THREE.Vector3): boolean {
    const at = this.gun?.light;
    if (!at) return false;
    m1.fromArray(this.pose.weapon).premultiply(this.root.matrixWorld);
    out.set(...at).applyMatrix4(m1);
    return true;
  }

  /** Drawn as dark as where it stands (LT-2b), from its chest. */
  light(standing: StandingLight, dt: number): void {
    if (!standing.on) return;
    const p = this.root.position;
    this.material.color.setScalar(this.shading.update(standing, p.x, p.y + CHEST, p.z, dt));
  }

  get suppressed(): boolean {
    return this.gun?.suppressed ?? false;
  }

  fired(): void {
    this.kick = Math.min(1.5, this.kick + 1);
  }

  hit(): void {
    this.flinch = 1;
  }

  swung(): void {
    this.slash = 1;
  }

  /** Frees its material; the geometry is shared by every body with the look. */
  dispose(): void {
    this.material.dispose();
  }

  /**
   * Places the body between the last two ticks (alpha 0–1) and poses it, every few frames
   * when far away or off screen.
   */
  update(
    ch: Character,
    items: ItemDb,
    alpha: number,
    dt: number,
    camera: THREE.Camera,
    frustum: THREE.Frustum,
  ): void {
    const { prev, cur } = this;
    this.root.position.set(
      prev.x + (cur.x - prev.x) * alpha,
      prev.y + (cur.y - prev.y) * alpha,
      prev.z + (cur.z - prev.z) * alpha,
    );
    let dy = cur.yaw - prev.yaw;
    dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI;
    this.root.rotation.y = prev.yaw + dy * alpha;
    this.setLook(ch, items);
    this.setMed(ch, items);

    this.pending += dt;
    const distance = camera.position.distanceTo(this.root.position);
    sphere.set(this.root.position, 1.6);
    sphere.center.y += 0.9;
    const onScreen = this.root.visible && frustum.intersectsSphere(sphere);
    const appears = this.fresh || (onScreen && !this.inView);
    this.inView = onScreen;
    if (!onScreen && !this.laserCount && !ch.health.dead) return;
    const every = !onScreen
      ? 8
      : distance < TUNE.lodNear
        ? 1
        : distance < TUNE.lodMid
          ? 2
          : distance < TUNE.lodFar
            ? 4
            : 8;
    if (++this.frame % every !== 0 && !appears) return;
    // Dead before it was first drawn (it fell out of your view, which the raid server drops
    // it from: net/view.ts, so it comes back as a new body): the fall is over, not replayed.
    const step =
      this.fresh && ch.health.dead ? TUNE.deadFreeze + 1 : Math.min(this.pending, TUNE.catchUp);
    this.fresh = false;
    this.pending = 0;
    if (this.deadFor > TUNE.deadFreeze && ch.health.dead) return;
    this.animate(ch, step, onScreen && distance < TUNE.ikRange);
    this.root.updateMatrixWorld();
  }

  private see(k: number, v: unknown): boolean {
    if (this.seen[k] === v) return false;
    this.seen[k] = v;
    return true;
  }

  /** Whether anything the look is keyed on changed; compares in place, allocates nothing. */
  private lookChanged(ch: Character): boolean {
    const w = heldWeapon(ch);
    const g = ch.gear;
    let changed = this.seen.length === 0;
    changed = this.see(0, g.helmet?.item) || changed;
    changed = this.see(1, g.helmet?.fitted?.item) || changed;
    changed = this.see(2, g.headset?.item) || changed;
    changed = this.see(3, g.bodyArmor?.item) || changed;
    changed = this.see(4, g.rig?.item) || changed;
    changed = this.see(5, g.backpack?.item) || changed;
    changed = this.see(6, g.hand) || changed;
    changed = this.see(7, w?.item) || changed;
    changed = this.see(8, w?.folded) || changed;
    changed = this.see(9, w?.sight) || changed;
    for (let k = 0; k < ATTACHMENT_SLOTS.length; k++)
      changed = this.see(10 + k, w?.attachments[ATTACHMENT_SLOTS[k]!]) || changed;
    // The guns carried but not held (carried-gear.ts), each as closely.
    let i = 10 + ATTACHMENT_SLOTS.length;
    for (const slot of CARRIED_SLOTS) {
      const c = g[slot];
      changed = this.see(i++, c?.item) || changed;
      changed = this.see(i++, c?.folded) || changed;
      for (let k = 0; k < ATTACHMENT_SLOTS.length; k++)
        changed = this.see(i++, c?.attachments[ATTACHMENT_SLOTS[k]!]) || changed;
    }
    return changed;
  }

  /** Rebuilds (or finds) the look's geometry only when the gear changes. */
  private setLook(ch: Character, items: ItemDb): void {
    if (!this.lookChanged(ch)) return;
    const w = heldWeapon(ch);
    const g = ch.gear;
    const knife = g.hand === 'knife';
    // Every player has a knife, enemies none (they're the ones with a look).
    const sheath = !ch.look;
    const worn: WornGear = {
      helmet: g.helmet?.item ?? null,
      goggles: g.helmet?.fitted?.item ?? null,
      headset: g.headset?.item ?? null,
      armor: g.bodyArmor?.item ?? null,
      rig: g.rig?.item ?? null,
      backpack: g.backpack?.item ?? null,
    };
    const held = w ? gunKey(w) : knife ? 'knife' : '';
    const key = `${Object.values(worn).join(' ')} ${held} ${carriedKey(g, worn, sheath)}${this.detail ? ' detail' : ''}`;
    if (key === this.look) return;
    this.look = key;
    this.gun = w ? gunModel(w, items) : null;
    const k = knife ? knifeModel() : null;
    this.knife = k ? k.grip : null;
    if (k) knifeInHand(k.grip, this.carried);
    else gunInHand(this.gun?.grip ?? [0, 0, 0], this.carried);
    const { looks, body, skeleton } = this.parts;
    let byKey = looks.get(this.outfit);
    if (!byKey) looks.set(this.outfit, (byKey = new Map()));
    let geometry = byKey.get(key);
    if (!geometry) {
      const shapes = this.gun?.shapes ?? k?.shapes ?? null;
      // A look that can't be built whole is still drawn, less what failed, and reported
      // with the look: the key is already taken as seen, so a throw here would leave the
      // body undrawn (a new one has no geometry yet) and cut the frame short.
      try {
        geometry = bodyGeometry(
          body,
          skeleton,
          this.outfit,
          worn,
          items,
          shapes,
          this.gun?.mag,
          carriedPieces(g, worn, items, sheath),
          this.detail,
          k ? fistInRest(k.grip, this.outfit.hands, skeleton.rest, skeleton.index.handR) : null,
        );
      } catch (err) {
        fault(`body look "${key}" not built: ${String(err)}`);
        geometry = bodyGeometry(body, skeleton, this.outfit, worn, items);
      }
      for (const f of (geometry.userData.failed as string[] | undefined) ?? [])
        fault(`body look "${key}": ${f}`);
      byKey.set(key, geometry);
    }
    this.mesh.mesh.geometry = geometry;
  }

  /** Switches both layers to a legs clip and its upper clip (no-op if playing). */
  private play(id: string): void {
    if (id === this.legsId) return;
    const legs = this.parts.clips.get(id);
    if (!legs) return;
    this.legsId = id;
    // A one-shot starts from its beginning; a loop carries on from where the last was.
    const from = legs.loop ? this.legs.time : 0;
    this.legs.play(legs, TUNE.fade, from);
    const upper = this.parts.clips.get(`${id}-upper`);
    if (upper) this.top.play(upper, TUNE.fade, from);
  }

  private animate(ch: Character, dt: number, ik: boolean): void {
    const { pose } = this;
    const { index } = this.parts.skeleton;
    // Velocity in the character's frame: forward and right.
    const sy = Math.sin(ch.yaw);
    const cy = Math.cos(ch.yaw);
    const fwd = -ch.vx * sy - ch.vz * cy;
    const right = ch.vx * cy - ch.vz * sy;
    const speed = hypot(fwd, right);
    const prone = ch.height < MOVEMENT.crouchHeight - 1e-6;
    const crouched = !prone && ch.height < (MOVEMENT.standHeight + MOVEMENT.crouchHeight) / 2;
    const dead = ch.health.dead;

    // Legs, turned toward where it's going, or backwards (not lying down).
    let heading = speed > TUNE.still && !prone ? Math.atan2(right, fwd) : 0;
    let dir = 1;
    if (Math.abs(heading) > TUNE.backwards) {
      heading -= Math.sign(heading) * Math.PI;
      dir = -1;
    }
    heading = Math.max(-TUNE.maxTwist, Math.min(TUNE.maxTwist, heading));
    if (prone && speed > TUNE.crawlFrom && fwd < 0) dir = -1;
    const id = dead
      ? 'death'
      : ch.mode === 'vault'
        ? 'vault'
        : ch.mode === 'air'
          ? 'air'
          : prone
            ? speed > TUNE.crawlFrom
              ? 'crawl'
              : 'prone-idle'
            : ch.slide
              ? 'crouch-idle'
              : crouched
                ? speed > TUNE.still
                  ? 'crouch-walk'
                  : 'crouch-idle'
                : speed <= TUNE.still
                  ? 'idle'
                  : speed <= TUNE.walkUpTo
                    ? 'walk'
                    : speed <= TUNE.runUpTo
                      ? 'run'
                      : 'sprint';
    this.play(id);
    const natural = this.parts.speeds.get(id) ?? 0;
    const pace = natural ? dir * Math.max(0.5, Math.min(2, speed / natural)) : 1;
    this.legs.advance(dt, pace);
    this.top.advance(dt, pace);
    this.deadFor = dead ? this.deadFor + dt : 0;

    pose.reset();
    this.legs.apply(pose);
    this.top.apply(pose);

    // Turn the legs and keep the chest facing forward.
    const k = 1 - Math.exp(-dt * TUNE.twistRate);
    this.twist += ((dead ? 0 : -heading) - this.twist) * k;
    if (Math.abs(this.twist) > 1e-3) {
      pose.turnLocal(index.hips, UP, this.twist);
      pose.turnLocal(index.spine, UP, -this.twist);
    }
    // Sliding: tipped back from the hips, the chest kept up to fire.
    this.slid += ((!dead && ch.slide ? 1 : 0) - this.slid) * (1 - Math.exp(-dt * TUNE.slideRate));
    if (this.slid > 1e-3) {
      pose.turnLocal(index.hips, SIDE, TUNE.slideBack * this.slid);
      pose.turnLocal(index.spine, SIDE, -TUNE.slideChest * this.slid);
    }
    // Leaning: the spine tips sideways, as the sim's hit zones do.
    this.lean += ((dead ? 0 : (ch.lean ?? 0)) - this.lean) * (1 - Math.exp(-dt * TUNE.leanRate));
    const tilt = this.lean * MOVEMENT.leanAngle;
    if (Math.abs(tilt) > 1e-3) {
      pose.turnLocal(index.spine, FORWARD, tilt * TUNE.leanLow);
      pose.turnLocal(index.chest, FORWARD, tilt * (1 - TUNE.leanLow));
    }
    this.kick *= Math.exp(-dt / TUNE.kickFor);
    this.flinch *= Math.exp(-dt / TUNE.flinchFor);
    this.slash = Math.max(0, this.slash - dt / TUNE.slash);
    if (this.flinch > 1e-3) pose.turnLocal(index.chest, SIDE, this.flinch * TUNE.flinch);
    pose.update();

    // The hands: on the gun or knife when it's up, else the clip's arms with the gun carried.
    const layer = layerOf(ch);
    const w = heldWeapon(ch);
    const free =
      dead ||
      ch.mode !== 'ground' ||
      prone ||
      id === 'sprint' ||
      ch.draw > 0 ||
      !!ch.using ||
      (!w && !this.knife);
    const med = !dead && ch.mode === 'ground' && !prone && ik ? this.medNow(ch) : null;
    if (med) holdMed(pose, med, this.gun || this.knife ? handGrip.copy(this.carried) : null);
    else if (!free && w && this.gun && ik) {
      // One hold, filled in each frame rather than made.
      hold.kind = this.gun.hold;
      const act = this.action(w);
      hold.aim = act || w.reloading > 0 ? 0 : ch.aim;
      hold.pitch = ch.pitch;
      hold.tilt = tilt;
      hold.kick = this.kick;
      holdGun(pose, hold, this.gun, layer, act);
    } else if (!free && this.knife && ik)
      holdKnife(pose, this.knife, this.slash > 0 ? 1 - this.slash : -1, layer);
    else {
      if (!dead) clearArms(pose, layer, true);
      if (this.gun || this.knife) carryGun(pose, handGrip.copy(this.carried));
    }
    pose.update();
    this.mesh.pose(pose);
  }

  /** Finds the med action and the item's model when what's being used changes. */
  private setMed(ch: Character, items: ItemDb): void {
    const id = ch.using?.item ?? '';
    if (id === this.medItem) return;
    this.medItem = id;
    this.med = id ? medActionForItem(items, id) : null;
    this.mesh.setItem(id ? itemInHandGeometry(items, id) : null);
    this.medTotal = this.medLeft = 0;
  }

  /** The med action at how far through its use is, or null if none plays. */
  private medNow(ch: Character): MedFrame | null {
    const u = ch.using;
    if (!u || !this.med) return null;
    // Its whole time as the sim started it, else as seen (growing if it's seen to).
    if (u.left > this.medLeft) this.medTotal = Math.max(u.left, u.full ?? u.left);
    this.medLeft = u.left;
    if (this.medTotal <= 0) return null;
    sampleMedAction(this.med, Math.min(1, Math.max(0, 1 - u.left / this.medTotal)), this.medFrame);
    return this.medFrame;
  }

  /**
   * The gun action w is in (a reload or a magazine check), at how far through it is, or
   * null. Its time is what was left when it started (seen growing), so the clip ends with it.
   */
  private action(w: WeaponState): HeldAction | null {
    const gun = this.gun;
    let kind: ActionDef['kind'] | null = null;
    let left = 0;
    if (gun && w.reloading > 0) {
      kind = !gun.fed ? 'loose' : 'reload';
      left = w.reloading;
    } else if (gun && w.checking !== undefined) {
      kind = 'check';
      left = w.checking;
    }
    if (!kind || !gun) {
      this.actionTotal = this.actionLeft = 0;
      return null;
    }
    // The time it had at its start (the sim's, so the arms' zones agree), else as seen.
    if (left > this.actionLeft) this.actionTotal = Math.max(left, w.actionFull ?? left);
    this.actionLeft = left;
    const a = actionFor(kind, gun.hold);
    if (!a || this.actionTotal <= 0) return null;
    const share = Math.min(1, Math.max(0, 1 - left / this.actionTotal));
    sampleAction(a, share, this.act.frame);
    this.act.gun = gun;
    return this.act;
  }
}
