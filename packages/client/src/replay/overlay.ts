import { MOVEMENT, type Character, type EntityId, type SimState } from '@mes/shared';
import * as THREE from 'three';

/*
 * What the viewer of a recorded raid draws over the picture (docs/features/replays.md →
 * The viewer): a box round each character near the camera, their names, and what each AI
 * is doing (its state, its route, who it's after and where it thinks they are), all
 * through walls. Read from the raid as the replay runs it, not from the view sent, so it
 * shows who the watched player never saw. The viewer's own: never in the game's build.
 */

export interface OverlaySettings {
  boxes: boolean;
  names: boolean;
  ai: boolean;
  /** How far from the camera a character is still marked (m); 0 is the whole map. */
  range: number;
}

export const OVERLAY_RANGES = [50, 100, 200, 0] as const;

const KEY = 'replay-overlay';

export function loadOverlaySettings(): OverlaySettings {
  const s: OverlaySettings = { boxes: false, names: false, ai: true, range: 100 };
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<OverlaySettings>;
    if (typeof kept.boxes === 'boolean') s.boxes = kept.boxes;
    if (typeof kept.names === 'boolean') s.names = kept.names;
    if (typeof kept.ai === 'boolean') s.ai = kept.ai;
    if (OVERLAY_RANGES.includes(kept.range as (typeof OVERLAY_RANGES)[number]))
      s.range = kept.range!;
  } catch {
    // Unreadable: the defaults.
  }
  return s;
}

export function saveOverlaySettings(s: OverlaySettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // No storage: the settings last as long as the page.
  }
}

/** The most line ends drawn in a frame; what's past it is left out. */
const MOST_ENDS = 24_000;
/** Frames between rewrites of the labels' words (their places are set every frame). */
const WORDS_EVERY = 8;

const PLAYER: readonly [number, number, number] = [0.31, 0.82, 1];
const ENEMY: readonly [number, number, number] = [1, 0.66, 0.3];
const ROUTE: readonly [number, number, number] = [0.85, 0.95, 0.29];
const SEES: readonly [number, number, number] = [1, 0.25, 0.25];
const THINKS: readonly [number, number, number] = [0.62, 0.3, 0.75];

/** What an AI is doing, in words: its state, and who it's after. */
export function aiWords(c: Character, nameOf: (id: EntityId) => string): string {
  const ai = c.ai;
  if (!ai) return '';
  let words = `${ai.awareness} · ${ai.activity}`;
  if (ai.target) words += ` → ${nameOf(ai.target)}${ai.seesTarget ? '' : ' (unseen)'}`;
  return words;
}

/** A character's name here: a player's, or an enemy's type with its id to tell them apart. */
export function overlayName(c: Character, names: ReadonlyMap<number, string>): string {
  return names.get(c.id) ?? `${c.look?.type ?? (c.ai ? 'enemy' : 'player')} #${c.id}`;
}

interface Label {
  root: HTMLDivElement;
  /** Whose it is this frame: the labels are handed out in the raid's order, which changes. */
  who: EntityId;
  words: string;
  x: number;
  y: number;
  shown: boolean;
}

export class ReplayOverlay {
  private readonly ends = new Float32Array(MOST_ENDS * 3);
  private readonly colors = new Float32Array(MOST_ENDS * 3);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly lines: THREE.LineSegments;
  private readonly layer = document.createElement('div');
  private readonly labels: Label[] = [];
  private readonly at = new THREE.Vector3();
  private n = 0;
  private frame = 0;

  constructor(
    private readonly scene: THREE.Scene,
    parent: HTMLElement,
  ) {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.ends, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      depthTest: false,
      depthWrite: false,
      fog: false,
      transparent: true,
    });
    this.lines = new THREE.LineSegments(this.geometry, material);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 10_000;
    scene.add(this.lines);
    this.layer.id = 'replay-labels';
    parent.append(this.layer);
  }

  private line(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    c: readonly [number, number, number],
  ): void {
    if (this.n + 2 > MOST_ENDS) return;
    const i = this.n * 3;
    const { ends, colors } = this;
    ends[i] = ax;
    ends[i + 1] = ay;
    ends[i + 2] = az;
    ends[i + 3] = bx;
    ends[i + 4] = by;
    ends[i + 5] = bz;
    colors[i] = colors[i + 3] = c[0];
    colors[i + 1] = colors[i + 4] = c[1];
    colors[i + 2] = colors[i + 5] = c[2];
    this.n += 2;
  }

  /** A box round a character, feet to head, square to the map. */
  private box(c: Character, color: readonly [number, number, number]): void {
    const r = MOVEMENT.radius;
    const x0 = c.x - r;
    const x1 = c.x + r;
    const z0 = c.z - r;
    const z1 = c.z + r;
    const y0 = c.y;
    const y1 = c.y + c.height;
    for (const y of [y0, y1]) {
      this.line(x0, y, z0, x1, y, z0, color);
      this.line(x1, y, z0, x1, y, z1, color);
      this.line(x1, y, z1, x0, y, z1, color);
      this.line(x0, y, z1, x0, y, z0, color);
    }
    this.line(x0, y0, z0, x0, y1, z0, color);
    this.line(x1, y0, z0, x1, y1, z0, color);
    this.line(x1, y0, z1, x1, y1, z1, color);
    this.line(x0, y0, z1, x0, y1, z1, color);
  }

  /** A small upright cross at a spot. */
  private cross(x: number, y: number, z: number, color: readonly [number, number, number]): void {
    const r = 0.3;
    this.line(x - r, y + 0.05, z, x + r, y + 0.05, z, color);
    this.line(x, y + 0.05, z - r, x, y + 0.05, z + r, color);
    this.line(x, y, z, x, y + 1, z, color);
  }

  /** An AI's workings: its route to where it's going, and who or what it's after. */
  private workings(c: Character, sim: SimState): void {
    const ai = c.ai!;
    const chest = c.y + c.height * 0.7;
    if (ai.hasGoal) {
      let x = c.x;
      let y = c.y + 0.1;
      let z = c.z;
      for (let i = Math.max(0, ai.pathIndex) * 3; i + 2 < ai.path.length; i += 3) {
        const nx = ai.path[i]!;
        const ny = ai.path[i + 1]! + 0.1;
        const nz = ai.path[i + 2]!;
        this.line(x, y, z, nx, ny, nz, ROUTE);
        x = nx;
        y = ny;
        z = nz;
      }
      this.cross(ai.goalX, ai.goalY, ai.goalZ, ROUTE);
    }
    if (ai.awareness === 'unaware') return;
    const target = ai.target ? sim.entities.find((e) => e.id === ai.target) : undefined;
    if (target && ai.seesTarget)
      this.line(c.x, chest, c.z, target.x, target.y + target.height * 0.7, target.z, SEES);
    else {
      // Where it thinks they are: what it heard, noticed or last saw.
      this.line(c.x, chest, c.z, ai.focusX, ai.focusY + 1, ai.focusZ, THINKS);
      this.cross(ai.focusX, ai.focusY, ai.focusZ, THINKS);
    }
  }

  private label(i: number): Label {
    let l = this.labels[i];
    if (!l) {
      l = { root: document.createElement('div'), who: 0, words: '', x: NaN, y: NaN, shown: false };
      l.root.hidden = true;
      this.layer.append(l.root);
      this.labels.push(l);
    }
    return l;
  }

  /**
   * Each frame, before the scene is drawn: the raid as the replay holds it now, the camera
   * the picture is drawn from, and the character watched through (left unmarked).
   */
  draw(
    camera: THREE.Camera,
    sim: SimState,
    self: EntityId,
    names: ReadonlyMap<number, string>,
    s: OverlaySettings,
  ): void {
    this.n = 0;
    let used = 0;
    const any = s.boxes || s.names || s.ai;
    this.lines.visible = any;
    if (any) {
      camera.updateMatrixWorld();
      const words = this.frame++ % WORDS_EVERY === 0;
      const w = this.layer.clientWidth;
      const h = this.layer.clientHeight;
      const eye = camera.position;
      const reach = s.range > 0 ? s.range * s.range : Infinity;
      const nameOf = (id: EntityId): string => {
        const c = sim.entities.find((e) => e.id === id);
        return c ? overlayName(c, names) : `#${id}`;
      };
      for (const c of sim.entities) {
        if (c.id === self || c.health.dead) continue;
        const dx = c.x - eye.x;
        const dy = c.y - eye.y;
        const dz = c.z - eye.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > reach) continue;
        if (s.boxes) this.box(c, c.ai ? ENEMY : PLAYER);
        if (s.ai && c.ai) this.workings(c, sim);
        if (!(s.names || (s.ai && c.ai))) continue;
        // Over the head, where the camera sees it; nothing for one behind the camera.
        const p = this.at.set(c.x, c.y + c.height + 0.25, c.z);
        p.applyMatrix4(camera.matrixWorldInverse);
        if (p.z >= -0.1) continue;
        p.applyMatrix4(camera.projectionMatrix);
        if (Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) continue;
        const l = this.label(used++);
        const x = Math.round((p.x * 0.5 + 0.5) * w);
        const y = Math.round((0.5 - p.y * 0.5) * h);
        if (x !== l.x || y !== l.y) {
          l.x = x;
          l.y = y;
          l.root.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
        }
        if (words || !l.shown || l.who !== c.id) {
          l.who = c.id;
          const first = `${overlayName(c, names)} · ${Math.round(Math.sqrt(d2))} m`;
          const text = s.ai && c.ai ? `${first}\n${aiWords(c, nameOf)}` : first;
          if (text !== l.words) {
            l.words = text;
            l.root.textContent = text;
            l.root.className = c.ai ? 'enemy' : 'player';
          }
        }
        if (!l.shown) {
          l.shown = true;
          l.root.hidden = false;
        }
      }
    }
    for (let i = used; i < this.labels.length; i++) {
      const l = this.labels[i]!;
      if (!l.shown) break;
      l.shown = false;
      l.root.hidden = true;
    }
    this.geometry.setDrawRange(0, this.n);
    if (this.n) {
      this.geometry.attributes.position!.needsUpdate = true;
      this.geometry.attributes.color!.needsUpdate = true;
    }
  }

  remove(): void {
    this.scene.remove(this.lines);
    this.geometry.dispose();
    (this.lines.material as THREE.Material).dispose();
    this.layer.remove();
  }
}
