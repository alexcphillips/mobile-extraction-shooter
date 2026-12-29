import { TICK_RATE, type EntityId } from '@mes/shared';
import type { Camera, Scene } from 'three';
import {
  OVERLAY_RANGES,
  ReplayOverlay,
  loadOverlaySettings,
  overlayName,
  saveOverlaySettings,
  type OverlaySettings,
} from './overlay';
import { FREE_CAMERA, REPLAY_SPEEDS, type ReplayLink } from './replay-link';

/*
 * The strip over a replayed raid (docs/features/replays.md), in the watch bar's place
 * (play/watch-bar.ts) and its look: play and pause, the speed, where in the raid it is with
 * a slider to jump, whose eyes it's through, and the way back to the board. The only thing
 * on the screen that's the viewer's own; the rest is the watched player's HUD.
 */

/** How far the free camera turns for a pixel dragged (radians). */
const LOOK = 0.004;

const clock = (ticks: number): string => {
  const s = Math.max(0, Math.floor(ticks / TICK_RATE));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export class ReplayBar {
  private readonly root = document.createElement('div');
  private readonly play = document.createElement('button');
  private readonly speed = document.createElement('button');
  private readonly time = document.createElement('span');
  private readonly slider = document.createElement('input');
  private readonly whose = document.createElement('select');
  /** Who the free camera follows: shown while it's the view. */
  private readonly follow = document.createElement('select');
  private followList = '';
  private readonly note = document.createElement('span');
  private shown = '';
  private listed = '';
  /** The slider is held: it shows where it's dragged to, not where the replay is. */
  private dragging = false;
  /** What's drawn over the picture (overlay.ts), and the buttons that set it. */
  private readonly overlay: ReplayOverlay;
  private readonly settings: OverlaySettings = loadOverlaySettings();
  private readonly names = new Map<number, string>();
  private who: EntityId = 0;

  constructor(
    parent: HTMLElement,
    private readonly link: ReplayLink,
    leave: () => void,
    scene: Scene,
  ) {
    this.overlay = new ReplayOverlay(scene, parent);
    this.root.id = 'watch-bar';
    this.root.classList.add('replay-bar');
    this.play.type = this.speed.type = 'button';
    this.play.addEventListener('click', () => {
      // At the end, Play starts the raid over.
      if (!link.playing && link.tick >= link.length) void link.seek(link.from + 1);
      link.playing = !link.playing;
    });
    this.speed.addEventListener('click', () => {
      const at = REPLAY_SPEEDS.indexOf(link.speed as (typeof REPLAY_SPEEDS)[number]);
      link.speed = REPLAY_SPEEDS[(at + 1) % REPLAY_SPEEDS.length]!;
    });
    this.slider.type = 'range';
    this.slider.min = String(link.from);
    this.slider.max = String(link.length);
    this.slider.step = String(TICK_RATE);
    this.slider.setAttribute('aria-label', 'Time in the raid');
    this.slider.addEventListener('input', () => (this.dragging = true));
    this.slider.addEventListener('change', () => {
      this.dragging = false;
      void link.seek(Number(this.slider.value));
    });
    this.whose.setAttribute('aria-label', 'Whose view');
    this.whose.addEventListener('change', () => link.watch(this.whose.value));
    this.follow.setAttribute('aria-label', 'Who the free camera follows');
    this.follow.hidden = true;
    this.follow.addEventListener('change', () => {
      link.follow(this.follow.value ? Number(this.follow.value) : null);
      // The keys go back to the camera, not to stepping through this list.
      this.follow.blur();
    });
    this.note.className = 'replay-note';
    const out = document.createElement('button');
    out.type = 'button';
    out.textContent = 'Back to the board';
    out.addEventListener('click', leave);
    const s = this.settings;
    const range = (): string => (s.range ? `${s.range} m` : 'Whole map');
    this.root.append(
      this.play,
      this.speed,
      this.time,
      this.slider,
      this.whose,
      this.follow,
      this.toggle('Boxes', 'A box round each character, through walls', 'boxes'),
      this.toggle('Names', 'Each character’s name and distance, through walls', 'names'),
      this.toggle('AI', 'Each AI’s state, route and who it’s after', 'ai'),
      this.cycle(range, 'How far from the camera characters are marked', () => {
        s.range =
          OVERLAY_RANGES[(OVERLAY_RANGES.indexOf(s.range as 50) + 1) % OVERLAY_RANGES.length]!;
      }),
      this.note,
      out,
    );
    parent.append(this.root);
    document.body.classList.add('watching');
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
  }

  /** A button that turns one of the overlay's parts on and off. */
  private toggle(words: string, title: string, key: 'boxes' | 'names' | 'ai'): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = words;
    b.title = title;
    b.setAttribute('aria-pressed', String(this.settings[key]));
    b.addEventListener('click', () => {
      this.settings[key] = !this.settings[key];
      b.setAttribute('aria-pressed', String(this.settings[key]));
      saveOverlaySettings(this.settings);
    });
    return b;
  }

  /** A button that steps through a setting's values, as the speed's does. */
  private cycle(words: () => string, title: string, next: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = words();
    b.title = title;
    b.addEventListener('click', () => {
      next();
      b.textContent = words();
      saveOverlaySettings(this.settings);
    });
    return b;
  }

  // The free camera's controls: W A S D to fly along the look, E and Q up and down, Shift
  // faster, and a drag on the scene to look about. Space plays and pauses in any view.
  private readonly held = new Set<string>();
  private looking = false;

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.target instanceof Element && e.target.matches('input, select, textarea')) return;
    const down = e.type === 'keydown';
    if (e.code === 'Space') {
      if (down && !e.repeat) this.play.click();
      e.preventDefault();
      return;
    }
    if (down) this.held.add(e.code);
    else this.held.delete(e.code);
    this.fly();
  };

  private readonly onBlur = (): void => {
    this.held.clear();
    this.looking = false;
    this.fly();
  };

  private fly(): void {
    const on = (code: string): number => (this.held.has(code) ? 1 : 0);
    const f = this.link.fly;
    f.forward = on('KeyW') - on('KeyS');
    f.right = on('KeyD') - on('KeyA');
    f.up = on('KeyE') - on('KeyQ');
    f.fast = this.held.has('ShiftLeft') || this.held.has('ShiftRight');
  }

  private readonly onDown = (e: PointerEvent): void => {
    // On the scene, not on the strip or a screen over it.
    if (e.target instanceof HTMLCanvasElement) this.looking = true;
  };

  private readonly onMove = (e: PointerEvent): void => {
    if (this.looking) this.link.turn(-e.movementX * LOOK, -e.movementY * LOOK);
  };

  private readonly onUp = (): void => {
    this.looking = false;
  };

  /** After a tick, as the watch bar: touches the page only on a change. */
  update(who: EntityId): void {
    const { link } = this;
    const players = link.players;
    this.who = who;
    for (const p of players) if (p.id !== null) this.names.set(p.id, p.name);
    const at = this.dragging ? Number(this.slider.value) : link.tick;
    const free = link.watchedAccount === FREE_CAMERA;
    const note = link.busy
      ? 'Jumping…'
      : link.drift !== null
        ? `Not as it ran from ${clock(link.drift)}`
        : link.otherBuild
          ? 'Made by another build: may not run as it ran'
          : link.readTo < link.length
            ? `Reading ahead: ${clock(link.readTo)}`
            : free
              ? link.following !== null
                ? 'Drag to circle; W S nearer and farther'
                : 'W A S D, E Q, Shift; drag to look'
              : link.drawnToday
                ? 'Drawn with today’s scenery'
                : '';
    const shown = [link.playing, link.speed, Math.floor(at / TICK_RATE), note].join('|');
    if (shown !== this.shown) {
      this.shown = shown;
      this.play.textContent = link.playing ? 'Pause' : 'Play';
      this.speed.textContent = `${link.speed}×`;
      this.time.textContent = `${clock(at)} / ${clock(link.length)}`;
      if (!this.dragging) this.slider.value = String(link.tick);
      this.note.textContent = note;
      this.note.hidden = !note;
    }
    this.showFollow(free);
    const listed = players.map((p) => `${p.account}:${p.view}`).join('|') + link.watchedAccount;
    if (listed === this.listed) return;
    this.listed = listed;
    const camera = document.createElement('option');
    camera.value = FREE_CAMERA;
    camera.textContent = 'Free camera';
    camera.selected = free;
    this.whose.replaceChildren(
      camera,
      ...players.map((p) => {
        const o = document.createElement('option');
        o.value = p.account;
        o.textContent = p.view ? p.name : `${p.name} (out)`;
        o.disabled = !p.view;
        o.selected = p.account === link.watchedAccount;
        return o;
      }),
    );
  }

  /** The list of who the free camera may follow: everyone alive, and the one followed. */
  private showFollow(free: boolean): void {
    const { link } = this;
    if (this.follow.hidden === free) this.follow.hidden = !free;
    if (!free) return;
    let list = String(link.following);
    for (const c of link.raid.entities)
      if (!c.health.dead || c.id === link.following) list += `,${c.id}`;
    if (list === this.followList) return;
    this.followList = list;
    const none = document.createElement('option');
    none.value = '';
    none.textContent = 'Follow no one';
    this.follow.replaceChildren(
      none,
      ...link.raid.entities
        .filter((c) => !c.health.dead || c.id === link.following)
        .map((c) => {
          const o = document.createElement('option');
          o.value = String(c.id);
          o.textContent = `Follow ${overlayName(c, this.names)}`;
          o.selected = c.id === link.following;
          return o;
        }),
    );
  }

  /** Each frame: the overlay over the raid as the replay holds it now. */
  draw(camera: Camera): void {
    this.overlay.draw(camera, this.link.raid, this.who, this.names, this.settings);
  }

  remove(): void {
    this.overlay.remove();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKey);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    this.root.remove();
    document.body.classList.remove('watching');
  }
}
