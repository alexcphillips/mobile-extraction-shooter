import type { ModelShape } from '@mes/shared';
import * as THREE from 'three';
import { pause } from './app/pause';
import { NOTES_EVENT, addNote, disposeLabels, fetchNotes, noteLabels } from './notes';
import type { DevHooks } from './play';

/**
 * The note gun, in every raid on the dev server (a build has none). Held in place of your
 * weapon: the sim still has that in hand, but never hears the trigger.
 */
export interface NoteGun {
  /** It's in hand: the game draws it instead, and neither fires nor aims. */
  readonly out: boolean;
  /**
   * Once a tick: whether the trigger is down, whether you're free to use it (alive, no screen
   * open, the mouse captured), and whether another weapon was picked, which puts it away.
   */
  tick(trigger: boolean, free: boolean, drawing: boolean): void;
}

/** How far it reaches, in meters. */
const REACH = 300;

function box(at: number[], half: number[], color: number, pitch = 0): ModelShape {
  return {
    kind: 'box',
    x: at[0]!,
    y: at[1]!,
    z: at[2]!,
    hx: half[0]!,
    hy: half[1]!,
    hz: half[2]!,
    yaw: 0,
    pitch,
    roll: 0,
    color,
  };
}

/** A label gun: a yellow pistol with a pad of notes on top, its barrel along −z. */
export const NOTE_GUN: { shapes: ModelShape[]; grip: [number, number, number] } = {
  grip: [0, -0.06, -0.05],
  shapes: [
    box([0, 0, -0.11], [0.014, 0.019, 0.085], 0xe0b92a),
    box([0, -0.06, -0.05], [0.012, 0.045, 0.02], 0x33373d, -0.2),
    box([0, -0.027, -0.09], [0.004, 0.01, 0.005], 0x33373d),
    box([0, 0.002, -0.21], [0.009, 0.009, 0.018], 0x33373d),
    box([0, 0.023, -0.12], [0.018, 0.005, 0.03], 0xd8c99a),
    box([0, 0.03, -0.12], [0.018, 0.002, 0.03], 0xfff6dc),
  ],
};

/**
 * Shows the map's notes as labels through walls, and hands you the note gun: N takes it out
 * or puts it away (ahead of whatever the game binds to N), and a shot asks for the text of a
 * note on whatever you see under the crosshair. A solo raid waits while you type. It's written
 * to content/notes at once by the dev server, with your git name and where you saw it from.
 */
export function showNotes(map: string, { scene, camera, view, screen }: DevHooks): NoteGun {
  let labels: THREE.Group | null = null;
  const show = (notes: Awaited<ReturnType<typeof fetchNotes>>): void => {
    if (labels) {
      scene.remove(labels);
      disposeLabels(labels);
    }
    labels = noteLabels(notes);
    scene.add(labels);
  };
  const refresh = (): void => void fetchNotes(map).then(show, () => {});
  refresh();
  import.meta.hot?.on(NOTES_EVENT, (data: { map: string }) => {
    if (data.map === map) refresh();
  });

  const toast = document.createElement('div');
  toast.style.cssText =
    'position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:60;padding:6px 12px;' +
    'border-radius:6px;background:rgba(24,28,34,.9);color:#fff;font:600 14px system-ui;' +
    'pointer-events:none;display:none';
  document.body.append(toast);
  let toastTimer = 0;
  const say = (text: string): void => {
    toast.textContent = text;
    toast.style.display = '';
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toast.style.display = 'none'), 2500);
  };

  const box = document.createElement('form');
  box.style.cssText =
    'position:fixed;top:30%;left:50%;transform:translateX(-50%);z-index:60;width:min(420px,90vw);' +
    'padding:12px;border:2px solid #ffd400;border-radius:8px;background:rgba(24,28,34,.95);' +
    'color:#fff;font:14px system-ui;display:none';
  box.innerHTML =
    '<div style="margin-bottom:6px;font-weight:600">Note for this spot</div>' +
    '<input maxlength="200" style="width:100%;box-sizing:border-box;padding:6px;font:inherit">' +
    '<div style="margin-top:8px;display:flex;gap:8px;align-items:center">' +
    '<button type="submit">Save</button><button type="button">Cancel</button>' +
    '<span style="opacity:.7">Saved to content/notes for everyone. Enter saves, Esc cancels.</span></div>';
  document.body.append(box);
  const input = box.querySelector('input')!;
  const cancel = box.querySelectorAll('button')[1]!;
  // Keys and clicks in the box stay out of the game's controls (on window).
  for (const type of ['keydown', 'keyup', 'mousedown', 'mouseup', 'pointerdown'])
    box.addEventListener(type, (e) => e.stopPropagation());
  let at: number[] = [];
  let from: number[] = [];
  const close = (): void => {
    box.style.display = 'none';
    input.blur();
    pause.set('note', false);
    screen(false);
  };
  box.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    close();
    if (!text) return;
    addNote(map, at, text, from).then(
      (notes) => {
        show(notes);
        say('Note saved');
      },
      (err: unknown) => say(`Note not saved: ${err instanceof Error ? err.message : err}`),
    );
  });
  cancel.addEventListener('click', close);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });

  /** A note on what's drawn under the crosshair: not what collides, as much of a map doesn't. */
  const ray = new THREE.Raycaster();
  const shoot = (): void => {
    camera.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2(0, 0), camera);
    ray.far = REACH;
    const hit = ray.intersectObject(view, true).find((h) => shown(h.object));
    if (!hit) return say('Nothing there to put a note on');
    at = hit.point.toArray();
    from = camera.position.toArray();
    screen(true);
    pause.set('note', true);
    input.value = '';
    box.style.display = '';
    input.focus();
  };

  // The game has no hip crosshair; this one is where the note goes.
  const dot = document.createElement('div');
  dot.style.cssText =
    'position:fixed;top:50%;left:50%;width:6px;height:6px;margin:-4px 0 0 -4px;z-index:50;' +
    'border:1px solid #222;border-radius:50%;background:#ffd400;pointer-events:none;display:none';
  document.body.append(dot);

  let out = false;
  let wasDown = false;
  let wasFree = false;
  const take = (on: boolean): void => {
    out = on;
    dot.style.display = on ? '' : 'none';
    say(on ? 'Note gun: fire at what you want to note. N puts it away.' : 'Note gun away');
  };
  // On the way down, so N doesn't reach the game's own controls.
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.code !== 'KeyN' || e.metaKey || e.ctrlKey || e.altKey || pause.paused) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) take(!out);
    },
    true,
  );

  return {
    get out() {
      return out;
    },
    tick(trigger, free, drawing) {
      if (out && drawing) take(false);
      // Free last tick too: the click that captures the mouse again isn't a shot.
      const shot = out && trigger && !wasDown && free && wasFree;
      wasDown = trigger;
      wasFree = free;
      if (shot) shoot();
    },
  };
}

/** Whether an object is drawn: it and everything it's in is visible. */
function shown(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}
