import type { Character, ItemDb, Outfit } from '@mes/shared';
import * as THREE from 'three';
import { DEFAULT_OUTFIT, loadCharacter } from './character';
import { CharacterBody, CharacterRig } from './character-body';
import { wantsOwnBody, type GameBody } from './game-body';
import { OwnBody } from './own-body';
import { lightUniforms, setLightUniforms, setSceneLight } from './material';
import { lightOf, type Light } from './shade';

/*
 * The main menu's character (2026-11-09): you, in the gear you're wearing, standing on a
 * lit plinth in the middle of the lobby. Drag it round; let go and it drifts back to
 * facing you. Its own small WebGL canvas, drawn at 30 fps and freed when the lobby goes,
 * so the menu costs a phone next to nothing. One draw call for the body (gear included)
 * and four for your plinth (its pool of light included).
 *
 * The party stands with you (docs/coop.md, C3): each member on a plinth of their own a
 * step behind you, alternating sides in a V, and one more plinth for inviting while the
 * party has room (a dark figure on it when friends are free to invite). The camera pulls
 * back and slides only as far as it must to fit them all into the band the page leaves
 * clear (between the nav and the loadout), so alone you stay in the middle. Where each
 * figure lands on screen goes to the page, which lays its tap areas and name tags there.
 */

/** The rig, loaded once per page: every lobby after the first shows at once. */
let rigPromise: Promise<CharacterRig> | null = null;
function lobbyRig(): Promise<CharacterRig> {
  rigPromise ??= loadCharacter('/characters/mannequin.glb').then((t) => new CharacterRig(t));
  return rigPromise;
}

/** Frames this far apart at least, in ms: 30 fps is plenty for an idle pose. */
const FRAME_MS = 1000 / 30 - 2;
/** Radians per pixel dragged. */
const DRAG_TURN = 0.012;
/** How fast it swings back to its rest turn, per second, once let go. */
const SETTLE = 1.6;
/** Turned slightly off square, so the gun and the side of the gear show. */
const REST_TURN = -0.45;
/** The camera's distance alone; it backs off from here to fit the party. */
const NEAR = 5.2;
const FAR = 11;
/** Places behind you, in order: `side` is screen-right positive, `back` is away from the camera. */
/** Spaced so no two plinths meet: yours is full size, the others' OTHER_SCALE of it. */
// The first on your right (the user's call), the next on your left, the last further left.
const SLOTS = [
  { side: 1.3, back: 0.9 },
  { side: -1.3, back: 0.9 },
  { side: -2.45, back: 1.8 },
] as const;
/** Others turn this far in, towards the middle. */
const TURN_IN = 0.3;
/** A plinth's outer radius. */
const PLINTH_R = 0.86;
/** The others' plinths are smaller than yours, so the party fits without them meeting. */
const OTHER_SCALE = 0.62;
const OTHER_R = PLINTH_R * OTHER_SCALE;
/**
 * What framing keeps on screen of each figure: its body's half-width (plinth rims may
 * tuck under the panels) and the top of its head.
 */
const BODY_R = 0.45;
const HEAD = 1.9;
/**
 * The stand-in's flat fill: a shape a shade darker than the lobby, no light or gear
 * colors. Shared by every stand-in, never freed.
 */
const SILHOUETTE = new THREE.MeshBasicMaterial({ color: 0x080b0d });

/**
 * The lobby's own light (the user's call, 2026-12-16: the figure read flat): a warm key
 * from high on the camera's left and in front, a cool fill from the sky, more contrast than
 * the studio's, so the gear's planes read. It turns with your figure, as a photo studio's
 * does (the user's call, CS-7), so turning it never puts its front in shade: this is its
 * direction at rest (REST_TURN).
 */
export const LOBBY_LIGHT = lightOf({
  azimuth: -45,
  elevation: 58,
  strength: 0.58,
  sun: '#ffe6c4',
  sky: '#c6d2e4',
});

/** The pool of light on your plinth: a soft warm spot, added over its top. */
function lightPool(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,214,160,0.36)');
  grad.addColorStop(0.6, 'rgba(255,200,140,0.12)');
  grad.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.74, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  mesh.position.y = 0.003;
  return mesh;
}

/** Half the narrowest tag worth showing, in CSS pixels: framing keeps it inside the band. */
const TAG_HALF = 48;

/** The least height of a tap area, in CSS pixels (ui.md, Tap targets). */
const MIN_TAP = 40;

/** Pixels kept clear inside the band's edges. */
const BAND_PAD = 8;

/** Another figure on the stage: a party member, or the plinth for inviting. */
export interface LobbyOther {
  /** Stays the same while it's the same figure (a member's id, or 'invite'). */
  key: string;
  /** Who stands on it; null for a bare plinth. */
  character: Character | null;
  /** Drawn as a dark stand-in, not lit. */
  silhouette: boolean;
  /** The ring's color. */
  ring: number;
}

/** Where a figure is on the canvas, in CSS pixels: its plinth and body. */
export interface LobbyRect {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** In the back row, where its tag goes over its head, clear of the row in front's. */
  far: boolean;
}

/** A plinth: a dark disc, a lighter top and a thin colored ring. Its geometry is shared. */
class Plinth {
  static readonly geometry = {
    base: new THREE.CylinderGeometry(0.78, PLINTH_R, 0.12, 40),
    top: new THREE.CircleGeometry(0.74, 40).rotateX(-Math.PI / 2),
    ring: new THREE.RingGeometry(0.74, 0.78, 48).rotateX(-Math.PI / 2),
  };
  readonly group = new THREE.Group();
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly mats: THREE.MeshBasicMaterial[];

  constructor(ring: number) {
    const base = new THREE.MeshBasicMaterial({ color: 0x161c21 });
    const top = new THREE.MeshBasicMaterial({ color: 0x232c33 });
    this.ringMat = new THREE.MeshBasicMaterial({ color: ring });
    this.mats = [base, top, this.ringMat];
    const g = Plinth.geometry;
    const b = new THREE.Mesh(g.base, base);
    b.position.y = -0.06;
    const t = new THREE.Mesh(g.top, top);
    t.position.y = 0.001;
    const r = new THREE.Mesh(g.ring, this.ringMat);
    r.position.y = 0.002;
    this.group.add(b, t, r);
  }

  setRing(color: number): void {
    this.ringMat.color.set(color);
  }

  dispose(): void {
    for (const m of this.mats) m.dispose();
  }
}

/** A party member's (or the invite's) figure, standing still in its place. */
interface Other {
  spec: LobbyOther;
  plinth: Plinth;
  body: GameBody | null;
  /** The character its body shows: the spec's, moved to its place. */
  shown: Character | null;
  /** Its place on the stage, in world units. */
  x: number;
  z: number;
}

/** Gives a mesh the stand-in's fill. */
function flatten(node: THREE.Object3D): void {
  const mesh = node as THREE.Mesh;
  if (mesh.isMesh && mesh.material !== SILHOUETTE) mesh.material = SILHOUETTE;
}

export class LobbyCharacter {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  private readonly turntable = new THREE.Group();
  private readonly frustum = new THREE.Frustum();
  private readonly viewProj = new THREE.Matrix4();
  private readonly plinth: Plinth;
  private readonly pool: THREE.Mesh;
  private body: GameBody | null = null;
  private character: Character | null = null;
  private outfit: Outfit = DEFAULT_OUTFIT;
  private others: Other[] = [];
  /** The clear band, in CSS pixels across the canvas; null is all of it. */
  private band: { left: number; right: number } | null = null;
  /** What the framing was worked out for; it's redone when this changes. */
  private framedFor = '';
  private raf = 0;
  private last = 0;
  private turn = REST_TURN;
  /**
   * Your figure's own light, the lobby's turned with it, and the turn it was last set for.
   * Everyone else's figure keeps the scene's, set once: theirs never turn.
   */
  private readonly light: Light = {
    dir: [...LOBBY_LIGHT.dir],
    sun: LOBBY_LIGHT.sun,
    sky: LOBBY_LIGHT.sky,
  };
  private readonly ownLight = lightUniforms(LOBBY_LIGHT);
  private lightTurn = NaN;
  private spin = 0;
  private dragX: number | null = null;
  private idleFor = 0;
  private disposed = false;
  private readonly v = new THREE.Vector3();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly items: ItemDb,
    accent: number,
    /** Told where the other figures are on screen whenever that changes. */
    private readonly onLayout: (rects: LobbyRect[]) => void = () => {},
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(this.turntable);
    // The body's material is shared with the raid's, whose light is the last map's.
    setSceneLight(LOBBY_LIGHT);

    this.plinth = new Plinth(accent);
    this.scene.add(this.plinth.group);
    this.pool = lightPool();
    this.scene.add(this.pool);

    canvas.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    this.raf = requestAnimationFrame(this.frame);
  }

  /** The ring's color, for the mode shown. */
  setAccent(accent: number): void {
    this.plinth.setRing(accent);
  }

  /** The part of the canvas the page leaves clear, in CSS pixels from its left edge. */
  setBand(left: number, right: number): void {
    this.band = { left, right };
  }

  /**
   * Shows this character (read, never changed) in this outfit. Called again with the same
   * one, nothing happens; its gear is read every frame, so changes in the stash show.
   */
  show(c: Character, outfit: Outfit = DEFAULT_OUTFIT): void {
    if (c === this.character && outfit === this.outfit) return;
    this.character = c;
    this.outfit = outfit;
    void this.makeBody(c, outfit, true).then((body) => {
      if (this.disposed || this.character !== c) return body.dispose();
      if (this.body) {
        this.turntable.remove(this.body.root);
        this.body.dispose();
      }
      this.body = body;
      this.turntable.add(body.root);
      this.canvas.classList.add('ready');
    });
  }

  /**
   * The figures standing with you, in order: the first takes the first place behind you.
   * A figure whose key and character are unchanged is kept as it is.
   */
  setOthers(list: readonly LobbyOther[]): void {
    const kept = new Map(this.others.map((o) => [o.spec.key, o]));
    const next: Other[] = [];
    list.slice(0, SLOTS.length).forEach((spec, i) => {
      const slot = SLOTS[i]!;
      // Screen right is world −x: the camera looks along +z.
      const x = -slot.side;
      const z = slot.back;
      let o = kept.get(spec.key);
      kept.delete(spec.key);
      if (o && (o.spec.character !== spec.character || o.spec.silhouette !== spec.silhouette)) {
        this.dropBody(o);
      }
      if (!o) {
        o = { spec, plinth: new Plinth(spec.ring), body: null, shown: null, x, z };
        o.plinth.group.scale.setScalar(OTHER_SCALE);
        this.scene.add(o.plinth.group);
      }
      o.spec = spec;
      o.x = x;
      o.z = z;
      o.plinth.setRing(spec.ring);
      o.plinth.group.position.set(x, 0, z);
      if (spec.character && !o.body) this.dress(o, spec);
      next.push(o);
    });
    for (const o of kept.values()) this.drop(o);
    this.others = next;
    this.framedFor = '';
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    this.body?.dispose();
    this.plinth.dispose();
    this.pool.geometry.dispose();
    const poolMat = this.pool.material as THREE.MeshBasicMaterial;
    poolMat.map?.dispose();
    poolMat.dispose();
    for (const o of this.others) this.drop(o);
    this.renderer.dispose();
    // A phone allows only a few WebGL contexts: give this one back now.
    this.renderer.forceContextLoss();
  }

  // Ours (the default, CH-5c); the pack's with ?body=pack for comparing.
  private makeBody(c: Character, outfit: Outfit, yours = false): Promise<GameBody> {
    return wantsOwnBody()
      ? Promise.resolve(new OwnBody(outfit, c, true, yours ? this.ownLight : undefined))
      : lobbyRig().then((rig) => new CharacterBody(rig, outfit, c));
  }

  /** Puts a body on another figure's plinth, standing in its place, turned in a little. */
  private dress(o: Other, spec: LobbyOther): void {
    const c: Character = { ...spec.character!, x: o.x, z: o.z, yaw: o.x > 0 ? TURN_IN : -TURN_IN };
    void this.makeBody(c, DEFAULT_OUTFIT).then((body) => {
      if (this.disposed || o.spec !== spec || o.body || !this.others.includes(o)) {
        return body.dispose();
      }
      body.tick(c);
      body.tick(c);
      o.body = body;
      o.shown = c;
      this.scene.add(body.root);
    });
  }

  private dropBody(o: Other): void {
    if (!o.body) return;
    this.scene.remove(o.body.root);
    o.body.dispose();
    o.body = null;
    o.shown = null;
  }

  private drop(o: Other): void {
    this.dropBody(o);
    this.scene.remove(o.plinth.group);
    o.plinth.dispose();
  }

  private readonly onDown = (e: PointerEvent): void => {
    // Only your figure turns: a press nearer anyone else's starts nothing.
    if (!this.nearestYours(e.clientX)) return;
    this.dragX = e.clientX;
    this.spin = 0;
  };

  /** Where a stage point (at chest height) falls across the canvas, -1 to 1. */
  private readonly onScreen = new THREE.Vector3();
  private screenX(x: number, z: number): number {
    return this.onScreen.set(x, 1.2, z).project(this.camera).x;
  }

  /** Whether a press at this CSS x is nearer your figure than any other's, on screen. */
  private nearestYours(clientX: number): boolean {
    const r = this.canvas.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * 2 - 1;
    const p = this.turntable.position;
    const mine = Math.abs(px - this.screenX(p.x, p.z));
    return this.others.every((o) => Math.abs(px - this.screenX(o.x, o.z)) > mine);
  }

  private readonly onMove = (e: PointerEvent): void => {
    if (this.dragX === null) return;
    const dx = e.clientX - this.dragX;
    this.dragX = e.clientX;
    this.turn += dx * DRAG_TURN;
    // Kept as a speed (rad per frame-ish), so a flick carries on a little.
    this.spin = dx * DRAG_TURN;
    this.idleFor = 0;
  };

  private readonly onUp = (): void => {
    this.dragX = null;
  };

  /** Sets the camera at this distance, shifted this many CSS pixels right on screen. */
  private place(w: number, h: number, far: number, shift: number): void {
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.75 ? 38 : 30;
    // A little below the chest, looking up a touch: the figure stands over you.
    this.camera.position.set(0, 1.08, -far);
    this.camera.lookAt(0, 0.95, 0);
    if (shift) this.camera.setViewOffset(w, h, -shift, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** A world point on the canvas, in CSS pixels. */
  private toScreen(x: number, y: number, z: number, w: number, h: number): THREE.Vector3 {
    this.v.set(x, y, z).project(this.camera);
    return this.v.set(((this.v.x + 1) / 2) * w, ((1 - this.v.y) / 2) * h, 0);
  }

  /** How far across the screen every figure's body reaches, in CSS pixels. */
  private extent(w: number, h: number): [number, number] {
    let l = Infinity;
    let r = -Infinity;
    const at = [{ x: 0, z: 0 }, ...this.others];
    for (const p of at) {
      for (const dx of [-BODY_R, BODY_R]) {
        for (const dz of [-BODY_R, BODY_R]) {
          const s = this.toScreen(p.x + dx, 0, p.z + dz, w, h);
          l = Math.min(l, s.x);
          r = Math.max(r, s.x);
        }
      }
    }
    // Room for each other figure's tag, centered under it.
    for (const o of this.others) {
      const s = this.toScreen(o.x, 0, o.z, w, h);
      l = Math.min(l, s.x - TAG_HALF);
      r = Math.max(r, s.x + TAG_HALF);
    }
    return [l, r];
  }

  /**
   * Frames the party: the nearest distance at which every figure fits the band, then the
   * least slide that puts them inside it. Alone, that's where you always stood.
   */
  private frameParty(w: number, h: number): void {
    const left = (this.band?.left ?? 0) + BAND_PAD;
    const right = (this.band?.right ?? w) - BAND_PAD;
    let far = NEAR;
    let shift = 0;
    for (; far <= FAR; far += 0.2) {
      this.place(w, h, far, 0);
      const [l, r] = this.extent(w, h);
      if (r - l > right - left) continue;
      // Slide no further than it must: zero if it already fits.
      shift = Math.min(Math.max(0, left - l), right - r);
      break;
    }
    if (far > FAR) {
      // Too wide even this far back (a full party on a phone): centered in the band, so
      // what doesn't fit overhangs both sides alike.
      far = FAR;
      this.place(w, h, far, 0);
      const [l, r] = this.extent(w, h);
      shift = (left + right) / 2 - (l + r) / 2;
    }
    this.place(w, h, far, shift);
    this.onLayout(
      this.others.map((o) => {
        // Tappable over what's there: the body and its plinth, or a bare plinth alone
        // (at least a tap's height), never the empty air above one.
        const bottom = this.toScreen(o.x, 0, o.z - OTHER_R, w, h).y;
        const ty = o.spec.character
          ? this.toScreen(o.x, HEAD, o.z, w, h).y
          : Math.min(this.toScreen(o.x, 0, o.z + OTHER_R, w, h).y, bottom - MIN_TAP);
        const a = this.toScreen(o.x + OTHER_R, 0, o.z, w, h).x;
        const b = this.toScreen(o.x - OTHER_R, 0, o.z, w, h).x;
        return {
          key: o.spec.key,
          x: Math.round(Math.min(a, b)),
          y: Math.round(ty),
          w: Math.round(Math.abs(b - a)),
          h: Math.round(bottom - ty),
          far: o.z > SLOTS[0].back,
        };
      }),
    );
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    if (now - this.last < FRAME_MS) return;
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;

    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    // Rounded down as three does, or some sizes would be set again, and the buffer made
    // anew, every frame.
    const ratio = this.renderer.getPixelRatio();
    if (
      this.canvas.width !== Math.floor(w * ratio) ||
      this.canvas.height !== Math.floor(h * ratio)
    ) {
      this.renderer.setSize(w, h, false);
    }
    // Framed so every figure fits, from about chest height, whatever the shape;
    // worked out again only when the size, the band or the party changes.
    const key = `${w}x${h}:${this.band?.left},${this.band?.right}:${this.others.length}`;
    if (key !== this.framedFor) {
      this.framedFor = key;
      this.frameParty(w, h);
    }

    // A flick carries on and fades; left alone a while, it turns back to rest.
    if (this.dragX === null) {
      this.turn += this.spin;
      this.spin *= Math.pow(0.02, dt);
      this.idleFor += dt;
      if (this.idleFor > 2.5) {
        let d = REST_TURN - this.turn;
        d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        this.turn += d * Math.min(1, SETTLE * dt);
      }
    }
    this.turntable.rotation.y = this.turn;
    if (this.turn !== this.lightTurn) {
      // The light turns about y with the figure, from where it stands at rest.
      this.lightTurn = this.turn;
      const a = this.turn - REST_TURN;
      const [x, y, z] = LOBBY_LIGHT.dir;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      this.light.dir[0] = x * c + z * sn;
      this.light.dir[1] = y;
      this.light.dir[2] = -x * sn + z * c;
      setLightUniforms(this.ownLight, this.light);
    }

    this.frustum.setFromProjectionMatrix(
      this.viewProj.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse),
    );
    if (this.body && this.character) {
      this.body.update(this.character, this.items, 1, dt, this.camera, this.frustum);
    }
    for (const o of this.others) {
      if (!o.body || !o.shown) continue;
      o.body.update(o.shown, this.items, 1, dt, this.camera, this.frustum);
      // After the update, which may have rebuilt its mesh: a stand-in stays a flat shape.
      if (o.spec.silhouette) o.body.root.traverse(flatten);
    }
    this.renderer.render(this.scene, this.camera);
  };
}
