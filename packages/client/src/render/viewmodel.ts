import {
  MAG_CHECK,
  type ItemDb,
  type Outfit,
  type ModelShape,
  type WeaponState,
  hypot3,
} from '@mes/shared';
import * as THREE from 'three';
import { DEFAULT_OUTFIT } from './character';
import { TriangleBuilder } from './geometry';
import { scopeEyeDistance } from '../hud/optic';
import { gunHands, magazineHand, type Hand } from './gun-hands';
import { gunKey, gunModel, knifeModel } from './gun-model';
import {
  armKey,
  fistShapes,
  knifeTurnIn,
  palmOf,
  sleeveShapes,
  wristBend,
  wristOnKnife,
} from './knife-hold';
import { itemMaterial } from './material';
import { handPose, runCarry, runElbows, runPump, type RunHold } from './run-pose';

/** A box from one point to another (in the gun's frame), as thick as given: a limb. */
function limb(
  from: readonly number[],
  to: readonly number[],
  hw: number,
  hh: number,
  color: number,
): ModelShape {
  const dx = to[0]! - from[0]!;
  const dy = to[1]! - from[1]!;
  const dz = to[2]! - from[2]!;
  const len = hypot3(dx, dy, dz);
  return {
    kind: 'box',
    x: (from[0]! + to[0]!) / 2,
    y: (from[1]! + to[1]!) / 2,
    z: (from[2]! + to[2]!) / 2,
    hx: hw,
    hy: hh,
    hz: len / 2,
    yaw: Math.atan2(dx, dz),
    pitch: -Math.asin(dy / len),
    roll: 0,
    color,
  };
}

const hex = (c: string): number => parseInt(c.slice(1), 16);

type Point = readonly [number, number, number];

/**
 * The elbow each sleeve runs toward from the hip, in the gun's frame: the right from the
 * grip, the left from the hand's place. The hands themselves are gun-hands.ts.
 */
const RIGHT_ELBOW: Point = [0.1, -0.22, 0.36];
const LEFT_ELBOW: Point = [-0.22, -0.26, 0.26];

/** Along a curve from a to b through m at its middle. */
function arc(
  out: THREE.Vector3,
  a: THREE.Vector3,
  m: THREE.Vector3,
  b: THREE.Vector3,
  t: number,
): THREE.Vector3 {
  const k = 2 * t * (1 - t);
  return out
    .lerpVectors(a, b, t)
    .addScaledVector(m, 2 * k)
    .addScaledVector(a, -k)
    .addScaledVector(b, -k);
}

/** 0 at a, 1 at b, eased between. */
function ease(a: number, b: number, t: number): number {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

/**
 * Where the left hand holds a magazine taken out for a check (MC-1), from its top (the
 * mount): round it lower down, so the top faces up to the eye.
 */
const MAG_HOLD: Point = [0, -0.065, 0.01];
/** How far the magazine comes down out of the well, then left, up and back to be seen (m). */
const MAG_PULL = 0.07;
const MAG_SHOW: Point = [0.1, 0.13, 0.08];

/** Where the gun sits relative to the camera, from the hip and aimed down the sight. */
const HIP = new THREE.Vector3(0.1, -0.115, -0.46);
/**
 * Aimed down iron sights, how far the gun's butt is behind the eye: the stock in the
 * shoulder and the cheek on it, so the rear sight sits as close as on the real gun (an AR's
 * about 9 cm, an AK's notch far up the gun). Optics set their own distance.
 */
const BUTT_BEHIND_EYE = 0.12;
/** A pistol is held further out. */
const PISTOL_HIP = new THREE.Vector3(0.12, -0.13, -0.38);
/** Aimed, nearer than arm's length, so the notch and post read on a phone. */
const PISTOL_AIMED_Z = -0.26;
/**
 * The knife is never aimed. It's keyed by the arm (knife-hold.ts → armKey), the knife
 * following from the fist. Held, the forearm comes in low from the right, the palm down and
 * the blade lying across the view, point forward and in, under the middle of the screen so
 * it never covers what's ahead. A swing draws it back out to the right as the
 * palm rolls up, so the blade points ahead and up with its edge to the left, slashes level across
 * the whole view with the edge leading, and rolls back to the hold.
 */
const KNIFE = {
  rest: armKey([0.15, -0.145, -0.44], [0.38, -0.27, -0.14], 0.2, 0.15),
  back: armKey([0.34, -0.08, -0.36], [0.3, -0.3, -0.06], 2.4, -0.2),
  through: armKey([0.05, -0.04, -0.52], [0.3, -0.28, -0.14], 2.45, 0.1),
  end: armKey([-0.2, -0.12, -0.42], [0.12, -0.3, -0.12], 2.3, 0.3),
} as const;
/** The shares of a swing at which the knife is drawn back, and at the end of its cut. */
const SWING_BACK = 0.16;
const SWING_CUT = 0.55;
/** How far the left hand drops off a pistol at a sprint, out of view (m). */
const PISTOL_LEFT_DROP = 0.3;
/** How far under its pump the left arm waits, out of view (m). */
const LEFT_ARM_UNDER = 0.3;
const SLEEVE_LENGTH = 0.55;
const SLEEVE_AXIS = new THREE.Vector3(0, 0, 1);
/** How long a swing takes on screen, at most (it's shorter if the knife is faster). */
const SLASH_MS = 400;

/**
 * The first-person gun or knife. It's drawn in its own pass after the world with the depth
 * buffer cleared, so it never pokes into walls. It follows the camera, slides between the
 * hip and the sight as the character aims, kicks back on each shot and shows a muzzle
 * flash; it comes up from below when drawn, dips while using a med, is carried across the
 * chest at a sprint (run-pose.ts), and the knife slashes.
 */
export class Viewmodel {
  /** Its own scene, drawn after the world. */
  readonly scene = new THREE.Scene();
  private readonly holder = new THREE.Group();
  /** Turns the gun about the eye to where it points, so aimed sights stay on that line. */
  private readonly pointing = new THREE.Group();
  private readonly gun = new THREE.Group();
  private readonly model: THREE.Mesh;
  /** The gun while looking through its scope: its parts in the line of sight left out. */
  private readonly scopedModel: THREE.Mesh;
  /**
   * Looking through a scope, a disc at the eyepiece that writes only depth: drawn first, it
   * keeps the gun behind it out of the lens, where the zoomed world shows.
   */
  private readonly lens: THREE.Mesh;
  /** Where the gun sits looking through its scope (the eyepiece up at the eye), or null. */
  private scopeAim: THREE.Vector3 | null = null;
  /** The sight point and the roll aimed (an offset optic's cant), from the gun model. */
  private sightPoint: readonly [number, number, number] = [0, 0, 0];
  private aimRoll = 0;
  private readonly flash: THREE.Mesh;
  /** Each fitted laser's lens, where its beam leaves (beams run along −z). */
  private readonly lasers: THREE.Object3D[] = [];
  private readonly muzzle = new THREE.Object3D();
  private readonly aimed = new THREE.Vector3();
  private readonly hip = new THREE.Vector3();
  private kick = 0;
  private flashUntil = 0;
  /** The gun the model was built for, as one string, to rebuild only on change. */
  private built = '';
  private suppressed = false;
  /** How long the current reload takes, from when it started; 0 when not reloading. */
  private reloadTotal = 0;
  /**
   * A magazine check (MC-1), set by the game each frame: seconds left, or 0. The gun rolls
   * to the right and dips; a magazine-fed gun's left hand takes the magazine out and tilts
   * its top up to the eye, drawn as the gun without it (checkModel) and the magazine in hand
   * (magModel), both built with the gun so a check builds nothing.
   */
  checking = 0;
  private readonly checkModel: THREE.Mesh;
  private readonly magHand = new THREE.Group();
  private readonly magModel: THREE.Mesh;
  private magAt: THREE.Vector3 | null = null;
  /**
   * Sprinting, set by the game each frame: 0 (the hands as they were) to 1 (the running
   * carry), and the footfalls so far, which the carry moves with.
   */
  running = 0;
  steps = 0;
  private runHold: RunHold = 'rifle';
  private readonly run = handPose();
  /** The grip in the gun's frame: the running carry places the hand, not the gun's origin. */
  private readonly grip = new THREE.Vector3();
  private readonly gripAt = new THREE.Vector3();
  private readonly elbow = new THREE.Vector3();
  private readonly runElbow = new THREE.Vector3();
  /** When the last knife swing started, and how long its slash lasts (ms). */
  private slashAt = -Infinity;
  private slashMs = SLASH_MS;
  /** A knife is shown, not a gun or a tool. */
  private knife = false;
  private readonly knifeTurn = new THREE.Quaternion();
  /** The knife's arm as posed: its wrist and the hand's turn, relative to the camera. */
  private readonly armWrist = new THREE.Vector3();
  private readonly armHand = new THREE.Quaternion();
  /**
   * The right sleeve, its own piece: it runs from the wrist toward an elbow relative to the
   * camera, so the forearm comes from the body however the gun or knife is turned.
   */
  private readonly sleeve: THREE.Mesh;
  /**
   * The left sleeve and hand. On a gun the hand is fitted to it and follows it. Running with
   * a knife the left arm pumps too: the right's fist, mirrored (the group's scale).
   */
  private readonly leftArm = new THREE.Group();
  private readonly leftFist: THREE.Mesh;
  private readonly leftSleeve: THREE.Mesh;
  /** The knife's wrist, in its frame. */
  private readonly wrist = new THREE.Vector3();
  /** A gun's wrists and its elbows from the hip, in its frame; no left without a support. */
  private readonly rightWrist = new THREE.Vector3();
  private readonly rightElbow = new THREE.Vector3();
  private readonly leftWrist = new THREE.Vector3();
  private readonly leftElbow = new THREE.Vector3();
  private readonly magWrist = new THREE.Vector3();
  private leftHand = false;
  private readonly wristAt = new THREE.Vector3();
  private readonly toElbow = new THREE.Vector3();

  constructor(private readonly outfit: Outfit = DEFAULT_OUTFIT) {
    this.model = new THREE.Mesh(new THREE.BufferGeometry(), itemMaterial({ inHand: true }));
    this.scopedModel = new THREE.Mesh(new THREE.BufferGeometry(), itemMaterial({ inHand: true }));
    this.scopedModel.visible = false;
    this.lens = new THREE.Mesh(
      new THREE.CircleGeometry(1, 32),
      new THREE.MeshBasicMaterial({ colorWrite: false }),
    );
    this.lens.renderOrder = -1;
    this.lens.visible = false;
    this.checkModel = new THREE.Mesh(new THREE.BufferGeometry(), itemMaterial({ inHand: true }));
    this.magModel = new THREE.Mesh(new THREE.BufferGeometry(), itemMaterial({ inHand: true }));
    this.checkModel.visible = false;
    this.magHand.visible = false;
    this.magHand.add(this.magModel);
    this.sleeve = new THREE.Mesh(new THREE.BufferGeometry(), itemMaterial({ inHand: true }));
    this.sleeve.visible = false;
    // The right's materials, so they're shaded with it.
    this.leftFist = new THREE.Mesh(new THREE.BufferGeometry(), this.model.material);
    this.leftSleeve = new THREE.Mesh(new THREE.BufferGeometry(), this.sleeve.material);
    this.leftArm.add(this.leftFist, this.leftSleeve);
    this.sleeve.name = 'right sleeve';
    this.leftSleeve.name = 'left sleeve';
    const sleeve = sleeveShapes(SLEEVE_LENGTH, this.outfit.top);
    this.build(sleeve, this.sleeve);
    this.build(sleeve, this.leftSleeve);
    this.flash = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xffd36b }),
    );
    // Visible until the first update, so the warm-up draw compiles its shader.
    this.gun.add(this.model, this.scopedModel, this.lens, this.flash, this.muzzle);
    this.gun.add(this.checkModel, this.magHand);
    this.pointing.rotation.order = 'YXZ';
    this.pointing.add(this.gun, this.sleeve, this.leftArm);
    this.holder.add(this.pointing);
    this.scene.add(this.holder);
  }

  /**
   * How dark the gun and hands are drawn, 0–1, from where the camera stands (LT-2b:
   * StandingLight), so they're as dark as the room. The flash stays bright.
   */
  shade(v: number): void {
    // each in turn, not over an array: it runs every frame
    (this.model.material as THREE.MeshBasicMaterial).color.setScalar(v);
    (this.scopedModel.material as THREE.MeshBasicMaterial).color.setScalar(v);
    (this.checkModel.material as THREE.MeshBasicMaterial).color.setScalar(v);
    (this.magModel.material as THREE.MeshBasicMaterial).color.setScalar(v);
    (this.sleeve.material as THREE.MeshBasicMaterial).color.setScalar(v);
  }

  /** Whether a shot now is through a suppressor (a dimmer flash, LT-4). */
  get suppressedShot(): boolean {
    return this.suppressed;
  }

  /** Shows the gun and its attachments, rebuilding the model only when they change. */
  setGun(w: WeaponState, items: ItemDb): void {
    const key = gunKey(w);
    if (key === this.built) return;
    this.built = key;
    this.knife = false;
    const gun = gunModel(w, items);
    this.suppressed = gun.suppressed;
    const { right, left } = gunHands(
      gun.shapes,
      gun.hold,
      gun.grip,
      gun.support,
      this.outfit.hands,
    );
    // The left hand is its own piece: it comes off a pistol at a sprint.
    const hands = right.shapes;
    this.build(left?.shapes ?? [], this.leftFist);
    this.gunArms(gun.grip, right, gun.support, left);
    this.build([...gun.shapes, ...hands]);
    this.build([...(gun.scope?.shapes ?? []), ...hands], this.scopedModel);
    // The magazine check's two parts (MC-1): the gun without its magazine or left hand, and
    // the magazine about its top, the left hand on it.
    const m = gun.mag;
    this.magAt = m ? new THREE.Vector3(...m.at) : null;
    if (m) {
      const [ax, ay, az] = m.at;
      const own = gun.shapes.filter((_, i) => i < m.from || i >= m.to);
      this.build([...own, ...right.shapes], this.checkModel);
      const magShapes = gun.shapes
        .slice(m.from, m.to)
        .map((s) => ({ ...s, x: s.x - ax, y: s.y - ay, z: s.z - az }));
      const hand = magazineHand(MAG_HOLD, this.outfit.hands);
      this.magWrist.copy(hand.wrist);
      this.build([...magShapes, ...hand.shapes], this.magModel);
      this.magHand.position.set(ax, ay, az);
    }
    // Looking through a scope, its eyepiece (the sight point) comes up to the eye.
    this.scopeAim = gun.scope
      ? new THREE.Vector3(
          -gun.sight[0],
          -gun.sight[1],
          -gun.sight[2] - scopeEyeDistance(gun.scope.lens, gun.scope.fill),
        )
      : null;
    if (gun.scope) {
      this.lens.position.set(...gun.sight);
      this.lens.scale.setScalar(gun.scope.lens);
    }
    const pistol = gun.hold === 'pistol';
    this.hip.copy(pistol ? PISTOL_HIP : HIP);
    this.runHold = gun.hold;
    this.grip.set(...gun.grip);
    // Aimed, the sight is on the line straight ahead of the eye.
    // A sight that sets its window's size aimed (optic.fill) is held that close; else the
    // gun sits as for iron sights.
    this.aimed.set(
      -gun.sight[0],
      -gun.sight[1],
      gun.window
        ? -gun.sight[2] - scopeEyeDistance(gun.window.lens, gun.window.fill)
        : pistol
          ? PISTOL_AIMED_Z
          : BUTT_BEHIND_EYE - gun.butt,
    );
    this.flash.position.set(...gun.muzzle);
    this.muzzle.position.set(...gun.muzzle);
    for (const l of this.lasers) this.gun.remove(l);
    this.lasers.length = 0;
    for (const at of gun.lasers) {
      const l = new THREE.Object3D();
      l.position.set(...at);
      this.gun.add(l);
      this.lasers.push(l);
    }
    this.sightPoint = gun.sight;
    this.aimRoll = gun.roll;
  }

  /** Shows the knife in the right hand. */
  setKnife(): void {
    const key = 'knife';
    if (this.built === key) return;
    this.built = key;
    this.suppressed = true;
    for (const l of this.lasers) this.gun.remove(l);
    this.lasers.length = 0;
    this.knife = true;
    const { shapes, grip } = knifeModel();
    const fist = fistShapes(grip, this.outfit.hands);
    this.build([...shapes, ...fist]);
    this.leftArm.scale.x = -1;
    this.leftFist.visible = true;
    // Nothing in the left fist: the palm fills it.
    const [gx, gy, gz] = grip;
    const palm = limb(
      [gx, gy, gz + 0.04],
      [gx, gy, gz - 0.045],
      0.02,
      0.02,
      hex(this.outfit.hands),
    );
    this.build([...fist, palm], this.leftFist);
    wristOnKnife(grip, this.wrist);
    this.scopeAim = null;
    this.magAt = null;
    this.runHold = 'knife';
    this.grip.set(...grip);
    this.hip.set(0, 0, 0);
    this.aimed.set(0, 0, 0);
    this.aimRoll = 0;
  }

  /** Shows a tool in the right hand that's no item (the dev note gun), held as a pistol. */
  setTool(name: string, shapes: readonly ModelShape[], grip: Point): void {
    const key = `tool ${name}`;
    if (this.built === key) return;
    this.built = key;
    this.knife = false;
    this.suppressed = true;
    for (const l of this.lasers) this.gun.remove(l);
    this.lasers.length = 0;
    const { right } = gunHands(shapes, 'pistol', grip, null, this.outfit.hands);
    this.build([...shapes, ...right.shapes]);
    this.build([], this.leftFist);
    this.gunArms(grip, right, null, null);
    this.scopeAim = null;
    this.magAt = null;
    this.runHold = 'pistol';
    this.grip.set(...grip);
    this.hip.copy(PISTOL_HIP);
    this.aimed.copy(PISTOL_HIP);
    this.aimRoll = 0;
  }

  /** A gun's wrists, from its hands, and its hip elbows, from its grip and support point. */
  private gunArms(grip: Point, right: Hand, support: Point | null, left: Hand | null): void {
    this.rightWrist.copy(right.wrist);
    this.rightElbow.fromArray(RIGHT_ELBOW).add(this.wristAt.fromArray(grip));
    this.leftHand = !!left;
    if (left && support) {
      this.leftWrist.copy(left.wrist);
      this.leftElbow.fromArray(LEFT_ELBOW).add(this.wristAt.fromArray(support));
    }
    this.leftArm.scale.x = 1;
  }

  private build(shapes: readonly ModelShape[], mesh = this.model): void {
    const b = new TriangleBuilder(false);
    for (const s of shapes) b.shape(s);
    mesh.geometry.dispose();
    mesh.geometry = b.build();
  }

  set visible(on: boolean) {
    this.holder.visible = on;
  }

  /**
   * A shot: kick back and flash (no flash through a suppressor). jump is the gun's
   * stability as a scale (jumpAt): 1 is a middling gun's kick.
   */
  fired(now: number, jump = 1): void {
    this.kick = Math.min(1.5 * jump, this.kick + jump);
    if (!this.suppressed) this.flashUntil = now + 40;
  }

  /** A knife swing: a cut across the view, within the swing time (seconds). */
  swung(now: number, swingTime: number): void {
    this.slashAt = now;
    this.slashMs = Math.min(SLASH_MS, swingTime * 1000 * 0.8);
  }

  /**
   * Follows the camera; aim is 0 at the hip to 1 aimed; sway grows with broken arms; the
   * gun dips and tilts while reloading (seconds left, or 0); drawn goes from 0 (just
   * switched, out of view below) to 1 (ready); lowered is 1 while using a med; pointYaw and
   * pointPitch turn it off the view (radians), to where shots go. Aimed, those are the
   * only sway and tilt, so the sight stays on the reticle.
   */
  update(
    camera: THREE.Camera,
    now: number,
    dtMs: number,
    aim: number,
    sway: number,
    reloading: number,
    drawn: number,
    lowered: number,
    pointYaw = 0,
    pointPitch = 0,
    scoped = false,
  ): void {
    this.holder.position.copy(camera.position);
    this.holder.quaternion.copy(camera.quaternion);
    this.pointing.rotation.set(pointPitch, pointYaw, 0);
    this.kick *= Math.exp(-dtMs / 60);
    const t = now / 1000;
    const swayX = Math.sin(t * 1.3) * 0.004 * sway * (1 - aim);
    const swayY = Math.sin(t * 2.1) * 0.003 * sway * (1 - aim);
    if (reloading <= 0) this.reloadTotal = 0;
    else if (reloading > this.reloadTotal) this.reloadTotal = reloading;
    const dip = this.reloadTotal ? Math.sin(Math.PI * (1 - reloading / this.reloadTotal)) : 0;
    // Drawing brings it up from below, pointing down; easing out, so it arrives gently.
    const down = (1 - drawn) ** 2;
    // Looking through a scope the eyepiece is at the eye; otherwise between hip and sights.
    const through = scoped && !!this.scopeAim;
    // A magazine check (MC-1): cp runs 0 to 1 over it. The gun rolls and dips (look); the
    // magazine is pulled down out of the well (pull), then brought up toward the face, its
    // top tilted to the eye (show), and back the same way.
    const checking = this.checking > 0;
    const cp = checking ? 1 - this.checking / MAG_CHECK.time : 0;
    const look = checking ? ease(0, 0.2, cp) * (1 - ease(0.8, 1, cp)) : 0;
    const pull = checking && this.magAt ? ease(0.1, 0.24, cp) * (1 - ease(0.8, 0.92, cp)) : 0;
    const show = pull ? ease(0.22, 0.4, cp) * (1 - ease(0.64, 0.8, cp)) : 0;
    const magOut = pull > 0 && !through;
    this.model.visible = !through && !magOut;
    this.checkModel.visible = magOut;
    this.magHand.visible = magOut;
    if (magOut) {
      const at = this.magAt!;
      this.magHand.position.set(
        at.x - show * MAG_SHOW[0],
        at.y - pull * MAG_PULL + show * MAG_SHOW[1],
        at.z + show * MAG_SHOW[2],
      );
      this.magHand.rotation.set(show * 0.75, show * 0.4, show * 0.55);
    }
    if (through) this.gun.position.copy(this.scopeAim!);
    else if (this.knife) this.poseKnife((now - this.slashAt) / this.slashMs);
    else this.gun.position.lerpVectors(this.hip, this.aimed, aim);
    // A canted sight: the gun rolls as it comes up, about the sight point, so the sight stays
    // on the line ahead of the eye.
    const roll = this.aimRoll * aim;
    if (roll) {
      const [sx, sy] = this.sightPoint;
      const c = Math.cos(roll);
      const s = Math.sin(roll);
      this.gun.position.x += aim * (sx - (c * sx - s * sy));
      this.gun.position.y += aim * (sy - (s * sx + c * sy));
    }
    this.gun.position.x += swayX;
    this.gun.position.y += swayY - dip * 0.08 - down * 0.3 - lowered * 0.14 - look * 0.03;
    this.gun.position.z += this.kick * 0.03 + lowered * 0.04;
    this.gun.rotation.x =
      this.kick * 0.04 * (1 - aim) - dip * 0.35 - down * 1.1 - lowered * 0.7 - look * 0.12;
    this.gun.rotation.y = look * 0.15;
    this.gun.rotation.z = dip * 0.5 + roll - look * 0.45;
    if (this.knife) {
      // Drawn or lowered, the whole forearm drops about the elbow: the wrist keeps its bend.
      this.elbow.y -= down * 0.3 + lowered * 0.14;
      this.gun.position.sub(this.elbow).applyQuaternion(this.gun.quaternion).add(this.elbow);
      this.gun.quaternion.multiply(this.knifeTurn);
    }
    // A swing or a reload takes the hands back from the run while it lasts.
    const slash = this.knife ? (now - this.slashAt) / this.slashMs : 1;
    const busy = Math.max(dip, slash >= 0 && slash < 1 ? Math.sin(Math.PI * slash) : 0);
    const run = this.running * (1 - busy);
    if (run > 0) this.poseRun(run);
    this.sleeve.visible = !through;
    this.leftArm.visible = !through && (this.knife ? run > 0 : this.leftHand);
    if (this.knife) {
      this.aimSleeve(this.sleeve, this.knifeWrist(this.gun), this.elbow);
      if (this.leftArm.visible) this.poseLeftArm(run);
    } else if (!through) this.poseGunSleeves(run, magOut);
    this.flash.visible = now < this.flashUntil;
  }

  /** Carries the gun or knife from where it's posed toward the run, `run` of the way. */
  private poseRun(run: number): void {
    const { position, quaternion } = this.gun;
    const { at, turn } = this.run;
    if (this.runHold === 'knife') {
      runPump(this.steps, this.run, this.runElbow);
      this.elbow.lerp(this.runElbow, run);
    } else runCarry(this.runHold, this.steps, this.run);
    // The hand goes there and the gun turns about it.
    this.gripAt.copy(this.grip).applyQuaternion(quaternion).add(position).lerp(at, run);
    quaternion.slerp(turn, run);
    position.copy(this.grip).applyQuaternion(quaternion).negate().add(this.gripAt);
  }

  /** The left arm, a step behind the right, up from out of view as the run starts. */
  private poseLeftArm(run: number): void {
    const { at, turn } = runPump(this.steps + 1, this.run, this.runElbow);
    const under = (1 - run) * LEFT_ARM_UNDER;
    at.y -= under;
    this.runElbow.y -= under;
    this.leftFist.quaternion.copy(turn);
    this.leftFist.position.copy(this.grip).applyQuaternion(turn).negate().add(at);
    this.aimSleeve(this.leftSleeve, this.knifeWrist(this.leftFist), this.runElbow);
  }

  /** The wrist of the fist drawn with `hand`, a knife or the left fist. */
  private knifeWrist(hand: THREE.Object3D): THREE.Vector3 {
    return this.wristAt.copy(this.wrist).applyQuaternion(hand.quaternion).add(hand.position);
  }

  /**
   * Runs a gun's sleeves from its hands' wrists toward the elbows: the hip's, which move with
   * the gun, or the run's, which stay with the body. A magazine out for a check takes the
   * left wrist with it.
   */
  private poseGunSleeves(run: number, magOut: boolean): void {
    const { gun, wristAt, elbow } = this;
    const to = run > 0 && this.runHold !== 'knife' ? runElbows(this.runHold) : null;
    gun.updateMatrix();
    wristAt.copy(this.rightWrist).applyMatrix4(gun.matrix);
    elbow.copy(this.rightElbow).applyMatrix4(gun.matrix);
    if (to) elbow.lerp(to.right, run);
    this.aimSleeve(this.sleeve, wristAt, elbow);
    if (!this.leftHand) return;
    if (magOut) {
      this.magHand.updateMatrix();
      wristAt.copy(this.magWrist).applyMatrix4(this.magHand.matrix);
    } else wristAt.copy(this.leftWrist);
    wristAt.applyMatrix4(gun.matrix);
    elbow.copy(this.leftElbow).applyMatrix4(gun.matrix);
    if (to) elbow.lerp(to.left, run);
    // The hand on the gun; a pistol is carried in the right alone, the left down out of view.
    const drop = this.runHold === 'pistol' ? run * PISTOL_LEFT_DROP : 0;
    this.leftFist.visible = !magOut;
    this.leftFist.quaternion.copy(gun.quaternion);
    this.leftFist.position.copy(gun.position).y -= drop;
    wristAt.y -= drop;
    elbow.y -= drop;
    this.aimSleeve(this.leftSleeve, wristAt, elbow);
  }

  /** Runs a sleeve from a wrist toward an elbow. */
  private aimSleeve(sleeve: THREE.Mesh, wrist: THREE.Vector3, elbow: THREE.Vector3): void {
    sleeve.position.copy(wrist);
    this.toElbow.copy(elbow).sub(wrist).normalize();
    sleeve.quaternion.setFromUnitVectors(SLEEVE_AXIS, this.toElbow);
  }

  /** How far the knife hand's wrist is bent as last posed (radians). */
  get knifeWristBend(): number {
    this.toElbow.copy(this.elbow).sub(this.knifeWrist(this.gun)).normalize();
    return wristBend(this.gun.quaternion, this.toElbow);
  }

  /**
   * Places the knife's arm `p` through a swing (0 to 1), or at rest outside one, and the
   * knife in its fist.
   */
  private poseKnife(p: number): void {
    const { rest, back, through, end } = KNIFE;
    const { armWrist: wrist, armHand: hand, elbow } = this;
    if (!(p >= 0 && p < 1)) {
      wrist.copy(rest.wrist);
      elbow.copy(rest.elbow);
      hand.copy(rest.hand);
    } else if (p < SWING_BACK) {
      const t = ease(0, SWING_BACK, p);
      wrist.lerpVectors(rest.wrist, back.wrist, t);
      elbow.lerpVectors(rest.elbow, back.elbow, t);
      hand.slerpQuaternions(rest.hand, back.hand, t);
    } else if (p < SWING_CUT) {
      // An arc through the middle key, slowing at its end.
      const u = 1 - (p - SWING_BACK) / (SWING_CUT - SWING_BACK);
      const t = 1 - u * u;
      arc(wrist, back.wrist, through.wrist, end.wrist, t);
      arc(elbow, back.elbow, through.elbow, end.elbow, t);
      if (t < 0.5) hand.slerpQuaternions(back.hand, through.hand, t * 2);
      else hand.slerpQuaternions(through.hand, end.hand, t * 2 - 1);
    } else {
      const t = ease(SWING_CUT, 1, p);
      wrist.lerpVectors(end.wrist, rest.wrist, t);
      elbow.lerpVectors(end.elbow, rest.elbow, t);
      hand.slerpQuaternions(end.hand, rest.hand, t);
    }
    knifeTurnIn(hand, this.knifeTurn);
    // The knife's own origin, its grip in the fist.
    this.gripAt.copy(this.grip).applyQuaternion(this.knifeTurn);
    palmOf(wrist, hand, this.gun.position).sub(this.gripAt);
  }

  /** How many lasers the gun has. */
  get laserCount(): number {
    return this.lasers.length;
  }

  /** Laser i's lens in the world, where its beam starts. */
  laserWorld(i: number, out: THREE.Vector3): THREE.Vector3 {
    this.holder.updateMatrixWorld();
    return this.matchView(this.lasers[i]!.getWorldPosition(out));
  }

  /** The muzzle's position in the world, for tracers. */
  muzzleWorld(out: THREE.Vector3): THREE.Vector3 {
    this.holder.updateMatrixWorld();
    return this.matchView(this.muzzle.getWorldPosition(out));
  }

  /**
   * gunToWorld (hud/optic.ts) for the world view this frame, set by the game: the gun is
   * drawn with its own field of view, so a point taken off it for the world is moved out
   * from the view's center by this, to land on the pixel where the gun shows it.
   */
  toWorld = 1;

  private matchView(p: THREE.Vector3): THREE.Vector3 {
    if (this.toWorld === 1) return p;
    this.holder.worldToLocal(p);
    p.x *= this.toWorld;
    p.y *= this.toWorld;
    return this.holder.localToWorld(p);
  }
}
