import {
  NO_UI,
  StateSync,
  TICK_RATE,
  createState,
  eyeHeight,
  recordingFrom,
  recordingTicks,
  spawnCharacter,
  type Character,
  type EntityId,
  type FromWatcher,
  type RaidTick,
  type RaidUiNews,
  type RaidWatching,
  type RaidWelcome,
  type Replay,
  type ReplaySnapshot,
  type SimState,
} from '@mes/shared';
import type { GuestLink } from '../play/coop';
import type { ReplayData } from './load';
import { screenAt, screensOf, type Screens } from './screens';

/*
 * A recorded raid as a watcher's connection (docs/features/replays.md): the raid screen
 * watches it as it watches a live one (docs/coop.md Phase 7), sent one player's view, the
 * very welcomes and ticks the raid sent them. The raid is run again here, in the page, by
 * the loop that ran it; this decides how fast, from where and through whose eyes.
 *
 * Or through no one's: the free camera. The raid screen draws from a character's eyes, so
 * the camera is one, a phantom that is only ever in the viewer's copy of the raid, moved
 * here by the viewer's keys and sent as any character's moves are. Its view is the whole
 * raid, every character in it, the AI's workings included: what no player is ever sent.
 */

/** Watching through no player's eyes (ReplayLink.watch). */
export const FREE_CAMERA = '';
/** The phantom's id: far past any the raid gives out. */
const PHANTOM = 0x3fffffff;
/** The free camera's speed (m/s), and how much faster with the fast key held. */
const FLY_SPEED = 10;
const FLY_FAST = 5;
const PITCH_LIMIT = 1.5;
/** Following a character: how far behind them the camera starts and may be (m), and its tilt. */
const FOLLOW_START = 5;
const FOLLOW_NEAR = 1.5;
const FOLLOW_FAR = 80;
const FOLLOW_PITCH = -0.35;
/** What the free camera's view leaves out of the raid's state: only what can't be drawn from. */
export const NOT_SHOWN: ReadonlySet<string> = new Set(['rng', 'events', 'shotKey']);

/** The speeds on offer. */
export const REPLAY_SPEEDS = [0.5, 1, 2, 4, 8] as const;
/** The most ticks run in one go while playing, so a slow machine falls behind, not over. */
const MOST_PER_FRAME = 24;
/** Ticks run between breaths while jumping to a time, so the page stays alive. */
const JUMP_CHUNK = 150;
/** Ticks between the snapshots kept for jumping (Replay.snapshot): half a minute of raid. */
const SNAP_TICKS = 30 * TICK_RATE;
/** The most snapshots kept; past it every other one goes, so a long raid's stay spread out. */
const MOST_SNAPS = 80;

/** Reading ahead: how long at a time (ms), and the most ticks in one go. */
const AHEAD_MS = 5;
const AHEAD_MOST = 300;

/** The replay as it stood after a tick of one of the recordings, to jump from. */
interface Kept {
  at: number;
  tick: number;
  snap: ReplaySnapshot;
}

interface Stretch {
  /** The ticks it covers: after `from`, up to `to`. */
  from: number;
  to: number;
}

export interface ReplayPlayer {
  account: string;
  name: string;
  /** Their character, once the raid has begun. */
  id: EntityId | null;
  /** There's a view of theirs to watch now: in the raid and connected. */
  view: boolean;
}

export class ReplayLink implements GuestLink {
  onClose: (why: string) => void = () => {};
  redial = false;
  playing = true;
  speed = 1;
  /** Jumping to a time: nothing is shown until it's there. */
  busy = false;
  /** The tick a recording first ran other than the raid did, or null. */
  drift: number | null = null;
  private listener: ((data: string) => void) | null = null;
  private readonly stretches: Stretch[];
  /** The screens players had open, for each recording; and what was last said of them. */
  private readonly screens: Screens[];
  private toldUi = JSON.stringify(NO_UI);
  private at = 0;
  private replay: Replay;
  private watched: string | null = null;
  /** The free camera: where it is (kept when not in use), and its sync while it's the view. */
  private camera: Character | null = null;
  private whole: StateSync | null = null;
  /** The free camera's keys: forward, right and up, each -1 to 1, and the fast key. */
  readonly fly = { forward: 0, right: 0, up: 0, fast: false };
  /** The character the free camera stays on, circling them at this distance; or null. */
  private followed: EntityId | null = null;
  private followDist = FOLLOW_START;
  private camMoved = false;
  private sinceCam = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private last = 0;
  private owed = 0;
  private closed = false;

  /** Snapshots taken as the replay passes, in no order: a jump starts from the nearest before it. */
  private kept: Kept[] = [];
  /** The replay that reads ahead (readAhead); null once it has reached the raid's end. */
  private scout: { at: number; replay: Replay } | null = null;

  constructor(
    private readonly data: ReplayData,
    /** Ticks between snapshots. */
    private readonly snapEvery = SNAP_TICKS,
  ) {
    this.stretches = data.recordings.map((r) => {
      const from = recordingFrom(r);
      return { from, to: from + recordingTicks(r) };
    });
    this.screens = data.recordings.map(screensOf);
    this.replay = this.open(0);
    // Up to the first tick that gives someone a view: the raid's beginning, for the welcome.
    while (!this.pick() && this.step());
    // From this same tick, without a second world and nav to build.
    this.scout = { at: this.at, replay: this.open(this.at, this.replay.snapshot()) };
  }

  private open(at: number, from?: ReplaySnapshot): Replay {
    this.at = at;
    return this.replayOf(at, from);
  }

  /** A recording's replay, on the build it runs on. */
  private replayOf(at: number, from?: ReplaySnapshot): Replay {
    const b = this.data.builds[at]!;
    return new b.Replay(b.content, b.map, b.nav, this.data.recordings[at]!, from);
  }

  /** How many snapshots are kept to jump from. */
  get snapshots(): number {
    return this.kept.length;
  }

  /** A snapshot of the replay where it stands, if this tick is one to keep and isn't kept. */
  private keep(at = this.at, replay = this.replay): void {
    const { tick } = replay.loop.sim;
    if (tick % this.snapEvery !== 0) return;
    if (this.kept.some((k) => k.at === at && k.tick === tick)) return;
    this.kept.push({ at, tick, snap: replay.snapshot() });
    if (this.kept.length <= MOST_SNAPS) return;
    this.kept.sort((a, b) => a.at - b.at || a.tick - b.tick);
    this.kept = this.kept.filter((_, i) => i % 2 === 0);
  }

  /**
   * Reads ahead for a few milliseconds: the raid run on unseen by a second replay, from
   * where the first began to the raid's end, keeping the snapshots it passes, so a jump far
   * ahead is quick soon after the viewer opens. It shares the map's world and nav with the
   * replay shown, which every tick sets to its own doors and glass.
   */
  private readAhead(): void {
    const s = this.scout;
    if (!s) return;
    const until = performance.now() + AHEAD_MS;
    for (let n = 0; n < AHEAD_MOST; n++) {
      if (s.replay.next()) {
        this.drift ??= s.replay.drift;
        this.keep(s.at, s.replay);
      } else if (s.at + 1 < this.data.recordings.length) {
        s.at++;
        s.replay = this.replayOf(s.at);
      } else {
        this.scout = null;
        return;
      }
      if (performance.now() >= until) return;
    }
  }

  /** The tick the reading ahead has reached: jumps up to it are quick. The length when done. */
  get readTo(): number {
    return this.scout ? this.scout.replay.loop.sim.tick : this.length;
  }

  /** The latest snapshot in a recording at or before a tick, if any. */
  private nearest(at: number, tick: number): Kept | null {
    let best: Kept | null = null;
    for (const k of this.kept)
      if (k.at === at && k.tick <= tick && (!best || k.tick > best.tick)) best = k;
    return best;
  }

  /** The raid's whole length, and where the replay is in it (ticks). */
  get length(): number {
    return this.stretches.at(-1)!.to;
  }

  get tick(): number {
    return this.replay.loop.sim.tick;
  }

  /** Ticks the recordings don't cover: lost between a reset and the checkpoint before it. */
  get from(): number {
    return this.stretches[0]!.from;
  }

  /** Another build's recording, which may not run here as it ran. */
  get otherBuild(): string | null {
    const theirs = this.data.recordings[this.at]!.build;
    return theirs && theirs !== this.data.builds[this.at]!.build ? theirs : null;
  }

  /** No drawing of its map was kept, so what's drawn is today's (loadBuild). */
  get drawnToday(): boolean {
    return !this.data.builds[0]!.drawn;
  }

  /** The raid as the replay holds it now, every character in it: read, never changed. */
  get raid(): SimState {
    return this.replay.loop.sim;
  }

  get players(): ReplayPlayer[] {
    const { loop } = this.replay;
    return this.replay.players.map((p) => ({
      ...p,
      id: loop.characterOf(p.account),
      view: loop.watch(p.account) !== null,
    }));
  }

  /** One tick on, into the next recording at the end of one; false at the raid's end. */
  private step(): boolean {
    if (this.replay.next()) {
      this.drift ??= this.replay.drift;
      this.keep();
      return true;
    }
    if (this.at + 1 >= this.data.recordings.length) return false;
    this.replay = this.open(this.at + 1);
    // Another loop, another state: the free camera's view of it starts over.
    this.whole = null;
    return this.step();
  }

  /** Someone to watch, if no one is: the first with a view. */
  private pick(): boolean {
    if (this.watched === FREE_CAMERA) return true;
    if (this.watched && this.replay.loop.watch(this.watched)) return true;
    const next = this.players.find((p) => p.view);
    if (next) this.watched = next.account;
    return !!next;
  }

  /** The raid's state with the phantom in it: what the free camera's view is made from. */
  private view(): SimState {
    const { sim } = this.replay.loop;
    return { ...sim, entities: [...sim.entities, this.camera!] };
  }

  /** The phantom, made where the player last watched stands (or anyone, or the map's middle). */
  private phantom(): Character {
    const { loop } = this.replay;
    const id = this.watched ? loop.characterOf(this.watched) : null;
    const near = loop.sim.entities.find((e) => e.id === id) ?? loop.sim.entities[0];
    const c = spawnCharacter(
      createState(0),
      loop.world,
      near?.x ?? 0,
      near?.z ?? 0,
      near?.yaw ?? 0,
    );
    c.id = PHANTOM;
    c.mode = 'air';
    if (near) {
      // At their eyes, so the view doesn't jump; flying from there.
      c.y = eyeHeight(near) - (eyeHeight(c) - c.y);
      c.pitch = near.pitch;
    } else c.y += 20;
    return c;
  }

  /** The free camera's view, whole: on taking it up, after a jump, in a new recording. */
  private showFree(): void {
    this.camera ??= this.phantom();
    this.ride();
    this.whole = new StateSync(this.view(), NOT_SHOWN, true);
    const players: Record<EntityId, string> = {};
    for (const p of this.players) if (p.id !== null) players[p.id] = p.name;
    this.watching(PHANTOM);
    this.say({
      t: 'welcome',
      you: PHANTOM,
      state: this.whole.mirror as unknown as SimState,
      spawn: '',
      players,
      mates: [],
    } satisfies RaidWelcome);
    this.sayScreens();
  }

  /** What changed in the whole raid, and where the camera went, since the last sent. */
  private sayFree(events: RaidTick['e']): void {
    if (!this.whole) return this.showFree();
    this.ride();
    const p = this.whole.next(this.view());
    this.say({
      t: 'tick',
      n: this.tick,
      a: 0,
      ...(p ? { p } : {}),
      e: events,
    } as RaidTick);
    this.camMoved = false;
    this.sinceCam = 0;
  }

  get following(): EntityId | null {
    return this.followed;
  }

  /**
   * Keeps the free camera on a character (taking the free camera up if it isn't the view):
   * behind them to start, then the drag circles them and forward and back come nearer and
   * go farther. Null lets go, the camera staying where it is.
   */
  follow(id: EntityId | null): void {
    const c = id === null ? undefined : this.raid.entities.find((e) => e.id === id);
    if (!c) {
      this.followed = null;
      return;
    }
    const cam = (this.camera ??= this.phantom());
    this.followed = c.id;
    this.followDist = FOLLOW_START;
    cam.yaw = c.yaw;
    cam.pitch = FOLLOW_PITCH;
    // Its first picture is already from behind them.
    if (this.watched !== FREE_CAMERA) this.watch(FREE_CAMERA);
    else this.ride();
  }

  /** The camera to its place by the one it follows, looking at them; lets go of one gone. */
  private ride(): void {
    const cam = this.camera;
    if (!cam || this.followed === null) return;
    const c = this.raid.entities.find((e) => e.id === this.followed);
    if (!c) {
      this.followed = null;
      return;
    }
    const d = this.followDist;
    const cp = Math.cos(cam.pitch);
    const x = c.x + Math.sin(cam.yaw) * cp * d;
    const z = c.z + Math.cos(cam.yaw) * cp * d;
    // The camera's eyes that far back along its look from their chest; y is its feet.
    const y = c.y + c.height * 0.8 - Math.sin(cam.pitch) * d - (eyeHeight(cam) - cam.y);
    if (x === cam.x && y === cam.y && z === cam.z) return;
    cam.x = x;
    cam.y = y;
    cam.z = z;
    this.camMoved = true;
  }

  /** Turns the free camera (radians): the viewer's drag. */
  turn(yaw: number, pitch: number): void {
    const c = this.camera;
    if (!c || this.watched !== FREE_CAMERA) return;
    c.yaw += yaw;
    c.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, c.pitch + pitch));
    this.camMoved = true;
  }

  /** Flies the free camera for `dt` seconds by its keys: forward along its look. */
  private flyOn(dt: number): void {
    const c = this.camera;
    const { forward, right, up, fast } = this.fly;
    if (!c || (!forward && !right && !up)) return;
    const d = FLY_SPEED * (fast ? FLY_FAST : 1) * dt;
    if (this.followed !== null) {
      // Held to the one it follows: forward and back are nearer and farther.
      this.followDist = Math.max(FOLLOW_NEAR, Math.min(FOLLOW_FAR, this.followDist - forward * d));
      return;
    }
    const sy = Math.sin(c.yaw);
    const cy = Math.cos(c.yaw);
    const cp = Math.cos(c.pitch);
    c.x += (-sy * cp * forward + cy * right) * d;
    c.z += (-cy * cp * forward - sy * right) * d;
    c.y += (Math.sin(c.pitch) * forward + up) * d;
    this.camMoved = true;
  }

  /** The screens the watched player has open, when that's news; the free camera has none. */
  private sayScreens(again = false): void {
    const seat = this.replay.players.findIndex((p) => p.account === this.watched);
    const ui = seat < 0 ? NO_UI : screenAt(this.screens[this.at]!, seat, this.tick);
    const text = JSON.stringify(ui);
    if (!again && text === this.toldUi) return;
    this.toldUi = text;
    this.say({ t: 'ui', ui } satisfies RaidUiNews);
  }

  private say(m: object): void {
    this.listener?.(JSON.stringify(m));
  }

  /** The watched player's view as it stands, whole: after a jump or a change of player. */
  private show(): void {
    if (this.watched === FREE_CAMERA) return this.showFree();
    if (!this.watched) return;
    const { loop } = this.replay;
    const welcome = loop.watch(this.watched);
    if (!welcome) return;
    this.watching(welcome.you);
    this.say(welcome);
    this.sayScreens();
  }

  private watching(who: EntityId): void {
    const can = this.players.filter((p) => p.view && p.id !== null).map((p) => p.id!);
    this.say({ t: 'watching', who, can } satisfies RaidWatching);
  }

  listen(fn: (data: string) => void): void {
    const first = !this.listener;
    this.listener = fn;
    // The raid screen's own listener, once it's set up: it missed what came before it.
    if (!first) return this.sayScreens(true);
    // After the caller has its listener in hand.
    queueMicrotask(() => {
      this.show();
      this.last = performance.now();
      this.timer = setInterval(() => this.run(), 1000 / 60);
    });
  }

  /** The ticks real time says are due, at the speed set. */
  private run(): void {
    const now = performance.now();
    const passed = now - this.last;
    this.last = now;
    if (this.busy || this.closed) return;
    const free = this.watched === FREE_CAMERA;
    if (free) {
      // The camera flies on real time, paused or not, whatever the speed.
      this.flyOn(Math.min(0.1, passed / 1000));
      this.ride();
      this.sinceCam += passed;
    }
    if (this.playing) {
      this.owed = Math.min(MOST_PER_FRAME, this.owed + (passed / 1000) * TICK_RATE * this.speed);
      while (this.owed >= 1) {
        this.owed--;
        if (!this.step()) {
          this.playing = false;
          this.owed = 0;
          break;
        }
        this.deliver();
      }
    }
    // The camera moved with no tick to carry it (paused, or between ticks): one of its own.
    if (free && this.camMoved && this.sinceCam >= 1000 / TICK_RATE) this.sayFree([]);
    this.readAhead();
  }

  /** What the tick just run sent the watched player. */
  private deliver(): void {
    const who = this.watched;
    if (who === FREE_CAMERA) return this.sayFree(this.replay.loop.sim.events);
    if (!who) {
      if (this.pick()) this.show();
      return;
    }
    // No one left with a view (all dead or gone): the raid goes on, seen from above it.
    if (!this.replay.loop.watch(who) && !this.players.some((p) => p.view))
      return this.watch(FREE_CAMERA);
    // A view that started over (they came back): whole again, as they got it.
    const welcome = this.replay.welcomes.get(who);
    if (welcome) {
      this.watching(welcome.you);
      this.say(welcome);
    }
    const tick = this.replay.sent.get(who);
    if (tick) this.say(tick);
    this.sayScreens();
  }

  /** The watcher's own message: another player to watch. */
  send(data: string): void {
    const m = JSON.parse(data) as FromWatcher;
    if (m.t !== 'watch') return;
    const to = this.players.find((p) => p.id === m.who);
    if (to) this.watch(to.account);
  }

  /** Through this player's eyes from now, if they have a view; or the free camera's. */
  watch(account: string): void {
    if (account === FREE_CAMERA) {
      // From the eyes of the player watched until now.
      this.camera ??= this.phantom();
      this.watched = FREE_CAMERA;
      return this.showFree();
    }
    if (!this.replay.loop.watch(account)) return;
    this.followed = null;
    // Next time the free camera starts from this player.
    this.camera = null;
    this.whole = null;
    this.watched = account;
    this.show();
  }

  get watchedAccount(): string | null {
    return this.watched;
  }

  /**
   * Jumps to a tick: on from here if it's ahead in this recording, from the nearest snapshot
   * before it if that's nearer, else from the start of the recording that holds it; run
   * without showing until it's there.
   */
  async seek(tick: number): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const target = Math.max(this.from + 1, Math.min(this.length, Math.round(tick)));
      let at = 0;
      for (let i = 0; i < this.stretches.length; i++) if (this.stretches[i]!.from < target) at = i;
      // On from here if it's ahead in this recording; from a snapshot if one is nearer;
      // else from the recording's start.
      const here = at === this.at && target >= this.tick;
      const snap = this.nearest(at, target);
      if (snap && (!here || snap.tick > this.tick)) this.replay = this.open(at, snap.snap);
      else if (!here) this.replay = this.open(at);
      this.whole = null;
      let run = 0;
      while (this.tick < target && this.step())
        if (++run % JUMP_CHUNK === 0) await new Promise((r) => setTimeout(r));
      this.owed = 0;
      if (this.pick()) this.show();
    } finally {
      this.busy = false;
    }
  }

  close(): void {
    this.closed = true;
    if (this.timer) clearInterval(this.timer);
  }
}
