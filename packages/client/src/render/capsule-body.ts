import {
  HEALTH,
  HELMET_SHELLS,
  HIT_CAPSULES,
  VISOR_SHELLS,
  MOVEMENT,
  CHEST,
  capsuleLocal,
  hypot,
  characterCapsules,
  ZONE_COUNT,
  headOffset,
  isBroken,
  type ArmorState,
  type Character,
  type ItemDb,
  type Zone,
} from '@mes/shared';
import * as THREE from 'three';
import { armorColor } from '../hud/armor';

const FULL = new THREE.Color(0x4caf50);
const capA = new THREE.Vector3();
const capB = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Puts a capsule mesh (its geometry along y, built `built` long) between a and b, which it
 * changes: at the middle, turned onto the axis, and stretched to its length.
 */
function placeCapsule(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, built: number): void {
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  const length = b.sub(a).length();
  mesh.quaternion.setFromUnitVectors(UP, length > 1e-6 ? b.divideScalar(length) : UP);
  mesh.scale.set(1, Math.max(0.01, length) / built, 1);
}
const la = [0, 0, 0];
const lb = [0, 0, 0];
const offset = [0, 0, 0];
const HALF = new THREE.Color(0xf1c40f);
const LOW = new THREE.Color(0xe74c3c);
const BROKEN = new THREE.Color(0x2b2b2b);
const DEAD = new THREE.Color(0x777777);

/**
 * Draws characters as their hit-zone capsules, each colored by its HP, plus boxes for
 * worn armor. A debug view (?hitzones), drawn see-through over the real bodies to check
 * they're posed to match: every capsule is placed each update where the sim has it
 * (capsuleLocal: the stance, the hold, the lean and the head's move).
 */
export class CapsuleBody {
  readonly root = new THREE.Group();
  /** Turns about the hips with the lean, for the head's shells (they tip as the head does). */
  private readonly pivot = new THREE.Group();
  private readonly upper = new THREE.Group();
  private readonly zones: THREE.MeshBasicMaterial[] = [];
  /** One per capsule in characterCapsules' order, each stretched to its length. */
  private readonly caps: { mesh: THREE.Mesh; length: number }[] = [];
  /** A worn helmet's shell (HELMET_SHELLS), an upright cylinder a unit across and high,
   * scaled to it each update. */
  private readonly helmet: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  /** A fitted visor's shell (VISOR_SHELLS): the front of an upright cylinder a unit across
   * and high, its arc rebuilt when the visor changes, scaled to it each update. */
  private readonly visor: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private visorItem = '';
  private readonly vest: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;

  constructor(opacity = 1) {
    this.root.rotation.order = 'YXZ';
    this.pivot.add(this.upper);
    this.root.add(this.pivot);
    const see = opacity < 1 ? { transparent: true, opacity, depthWrite: false } : {};
    for (const cap of HIT_CAPSULES) {
      const material = (this.zones[cap.zone] ??= new THREE.MeshBasicMaterial({
        color: FULL,
        ...see,
      }));
      // Built at its standing length, stretched to its length each update.
      const length = Math.max(
        0.01,
        hypot(hypot(cap.b[0] - cap.a[0], cap.b[1] - cap.a[1]), cap.b[2] - cap.a[2]),
      );
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(cap.radius, length, 2, 8), material);
      this.caps.push({ mesh, length });
      this.root.add(mesh);
    }
    this.helmet = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 16),
      new THREE.MeshBasicMaterial(see),
    );
    this.visor = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 16, 1, true),
      new THREE.MeshBasicMaterial({ ...see, side: THREE.DoubleSide }),
    );
    this.vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.42, 0.42),
      new THREE.MeshBasicMaterial(see),
    );
    this.upper.add(this.helmet, this.visor);
    this.root.add(this.vest);
  }

  update(c: Character, items: ItemDb): void {
    // The dead lie on their backs, raised so the capsules don't sink into the ground.
    this.root.position.set(c.x, c.y + (c.health.dead ? 0.2 : 0), c.z);
    this.root.rotation.y = c.yaw;
    const h = c.health;
    this.root.rotation.x = h.dead ? Math.PI / 2 : 0;
    const hips = c.height * MOVEMENT.leanPivot;
    this.upper.position.y = -hips;
    this.pivot.position.y = hips;
    // Leaning right tips the top towards +x: a turn about +z the other way.
    const tilt = (c.lean ?? 0) * MOVEMENT.leanAngle;
    this.pivot.rotation.z = -tilt;
    // In three.js local +z is backwards, so forward is −z.
    const caps = characterCapsules(c);
    const vest = this.vest.position.set(0, 0, 0);
    let chests = 0;
    for (let i = 0; i < this.caps.length && i < caps.length; i++) {
      const cap = caps[i]!;
      capsuleLocal(c, cap, la, lb);
      capA.set(la[0]!, la[1]!, -la[2]!);
      capB.set(lb[0]!, lb[1]!, -lb[2]!);
      if (cap.zone === CHEST) {
        vest.add(capA).add(capB);
        chests += 2;
      }
      const { mesh, length } = this.caps[i]!;
      placeCapsule(mesh, capA, capB, length);
    }
    if (chests) vest.divideScalar(chests);
    this.vest.rotation.z = -tilt;
    headOffset(c, offset);
    for (let zone = 0; zone < ZONE_COUNT; zone++) {
      const color = this.zones[zone]!.color;
      // Jug's limbs start above everyone's full (limbHealth): full color.
      const left = Math.min(1, h.hp[zone]! / HEALTH.maxHp[zone]!);
      if (h.dead) color.copy(DEAD);
      else if (isBroken(h, zone as Zone)) color.copy(BROKEN);
      else if (left > 0.5) color.lerpColors(HALF, FULL, (left - 0.5) * 2);
      else color.lerpColors(LOW, HALF, left * 2);
    }
    const shell = c.gear.helmet ? HELMET_SHELLS[c.gear.helmet.item] : undefined;
    this.helmet.visible = !!shell;
    if (shell && c.gear.helmet) {
      const [forward, halfWidth, halfDepth, rim, top] = shell;
      this.helmet.scale.set(halfWidth, top - rim, halfDepth);
      // Moving with the head, as the sim's does (headOffset).
      this.helmet.position.set(offset[0]!, (rim + top) / 2 + offset[1]!, -forward - offset[2]!);
      this.helmet.material.color.set(armorColor(c.gear.helmet, items));
    }
    const fitted = c.gear.helmet?.fitted;
    const front = fitted ? VISOR_SHELLS[fitted.item] : undefined;
    this.visor.visible = !!front;
    if (front && fitted) {
      const [forward, halfWidth, halfDepth, bottom, top, back] = front;
      if (fitted.item !== this.visorItem) {
        this.visorItem = fitted.item;
        // Forward is −z, the arc's middle at θ = π; the cut, `back` forward, bounds it.
        const half = Math.acos(Math.max(-1, Math.min(1, (back - forward) / halfDepth)));
        this.visor.geometry.dispose();
        this.visor.geometry = new THREE.CylinderGeometry(
          1,
          1,
          1,
          16,
          1,
          true,
          Math.PI - half,
          half * 2,
        );
      }
      this.visor.scale.set(halfWidth, top - bottom, halfDepth);
      this.visor.position.set(offset[0]!, (bottom + top) / 2 + offset[1]!, -forward - offset[2]!);
      this.visor.material.color.set(armorColor(fitted as ArmorState, items));
    }
    this.vest.visible = !!c.gear.bodyArmor;
    if (c.gear.bodyArmor) this.vest.material.color.set(armorColor(c.gear.bodyArmor, items));
  }
}
