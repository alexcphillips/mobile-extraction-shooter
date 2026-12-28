import { createState, spawnCharacter, spawnEnemy, type Character } from '@mes/shared';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scenarioRaid } from '../../../shared/src/net/checkpoint-scenario';
import { ReplayOverlay, aiWords, overlayName, type OverlaySettings } from './overlay';

/*
 * What the viewer marks over a replayed raid (docs/features/replays.md → The viewer):
 * who gets a box and a label, by the settings and the distance, and an AI's workings.
 */

interface FakeDiv {
  hidden: boolean;
  textContent: string;
  className: string;
  style: { transform: string };
  children: FakeDiv[];
  clientWidth: number;
  clientHeight: number;
  id: string;
  append(d: FakeDiv): void;
  remove(): void;
}

const div = (): FakeDiv => ({
  hidden: false,
  textContent: '',
  className: '',
  style: { transform: '' },
  children: [],
  clientWidth: 1000,
  clientHeight: 500,
  id: '',
  append(d) {
    this.children.push(d);
  },
  remove() {},
});

/** A box is twelve edges: 24 line ends. */
const BOX = 24;

function scene(): {
  overlay: ReplayOverlay;
  layer: () => FakeDiv;
  ends: () => number;
  sim: ReturnType<typeof createState>;
  player: Character;
  enemy: Character;
  camera: THREE.PerspectiveCamera;
} {
  const { world } = scenarioRaid();
  const sim = createState(1);
  const player = spawnCharacter(sim, world, 0, 10, 0);
  const enemy = spawnEnemy(sim, world, 4, player.y, 10, 0);
  const far = spawnEnemy(sim, world, 0, player.y, 150, 0);
  far.health.dead = false;
  const three = new THREE.Scene();
  const parent = div();
  const overlay = new ReplayOverlay(three, parent as unknown as HTMLElement);
  const lines = three.children[0] as THREE.LineSegments;
  // Behind the player, looking down the map at both.
  const camera = new THREE.PerspectiveCamera(70, 2, 0.1, 500);
  camera.position.set(2, player.y + 1.6, 0);
  camera.lookAt(2, player.y + 1, 10);
  return {
    overlay,
    layer: () => parent.children[0]!,
    ends: () => lines.geometry.drawRange.count,
    sim,
    player,
    enemy,
    camera,
  };
}

const shown = (layer: FakeDiv): string[] =>
  layer.children.filter((d) => !d.hidden).map((d) => d.textContent);

describe('the viewer’s overlay', () => {
  beforeEach(() => vi.stubGlobal('document', { createElement: div }));
  afterEach(() => vi.unstubAllGlobals());

  const all: OverlaySettings = { boxes: true, names: true, ai: false, range: 100 };
  const names = new Map([[1, 'ana']]);

  it('boxes and names those within the range, not the one watched or the far one', () => {
    const s = scene();
    names.clear();
    names.set(s.player.id, 'ana');
    s.overlay.draw(s.camera, s.sim, 0, names, all);
    expect(s.ends()).toBe(2 * BOX);
    const words = shown(s.layer());
    expect(words).toHaveLength(2);
    expect(words.some((w) => w.startsWith('ana · '))).toBe(true);
    expect(words.some((w) => w.includes(`#${s.enemy.id} · `))).toBe(true);
    // Through the player's eyes: they aren't marked themselves.
    s.overlay.draw(s.camera, s.sim, s.player.id, names, all);
    expect(s.ends()).toBe(BOX);
    expect(shown(s.layer())).toHaveLength(1);
    // The whole map takes in the far one.
    s.overlay.draw(s.camera, s.sim, 0, names, { ...all, range: 0 });
    expect(s.ends()).toBe(3 * BOX);
  });

  it('marks no one dead, and nothing with every part off', () => {
    const s = scene();
    s.enemy.health.dead = true;
    s.overlay.draw(s.camera, s.sim, 0, names, all);
    expect(s.ends()).toBe(BOX);
    s.overlay.draw(s.camera, s.sim, 0, names, { boxes: false, names: false, ai: false, range: 0 });
    expect(s.ends()).toBe(0);
    expect(shown(s.layer())).toHaveLength(0);
  });

  it('gives no label to one behind the camera', () => {
    const s = scene();
    s.camera.lookAt(2, s.player.y + 1, -10);
    s.overlay.draw(s.camera, s.sim, 0, names, all);
    expect(s.ends()).toBe(2 * BOX);
    expect(shown(s.layer())).toHaveLength(0);
  });

  it('shows an AI’s state, who it’s after, its route and where it thinks they are', () => {
    const s = scene();
    names.clear();
    names.set(s.player.id, 'ana');
    const ai = s.enemy.ai!;
    const only: OverlaySettings = { boxes: false, names: false, ai: true, range: 100 };
    s.overlay.draw(s.camera, s.sim, 0, names, only);
    // Unaware with nowhere to go: its label alone, and none for the player.
    expect(s.ends()).toBe(0);
    expect(shown(s.layer())).toEqual([
      expect.stringContaining(`\n${ai.awareness} · ${ai.activity}`),
    ]);
    ai.awareness = 'alert';
    ai.target = s.player.id;
    ai.seesTarget = true;
    ai.hasGoal = true;
    ai.path = [4, s.enemy.y, 8, 2, s.enemy.y, 6];
    ai.pathIndex = 0;
    const nameOf = (id: number): string => names.get(id) ?? `#${id}`;
    expect(aiWords(s.enemy, nameOf)).toBe(`alert · ${ai.activity} → ana`);
    s.overlay.draw(s.camera, s.sim, 0, names, only);
    // Two legs of route, the goal's cross (3 lines) and the line to the one it sees.
    expect(s.ends()).toBe((2 + 3 + 1) * 2);
    ai.seesTarget = false;
    expect(aiWords(s.enemy, nameOf)).toBe(`alert · ${ai.activity} → ana (unseen)`);
    s.overlay.draw(s.camera, s.sim, 0, names, only);
    // The line to where it thinks they are, and that spot's cross.
    expect(s.ends()).toBe((2 + 3 + 1 + 3) * 2);
  });

  it('names a player by name and an enemy by its type and id', () => {
    const s = scene();
    expect(overlayName(s.player, new Map([[s.player.id, 'ana']]))).toBe('ana');
    expect(overlayName(s.enemy, new Map())).toMatch(new RegExp(`#${s.enemy.id}$`));
  });
});
