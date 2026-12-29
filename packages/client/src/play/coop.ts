import {
  apply,
  Cushion,
  diff,
  NEVER_SENT,
  predictOwn,
  restoreOwn,
  saveOwn,
  type Character,
  type CollisionWorld,
  type CompiledMap,
  type EntityId,
  type ItemDb,
  type OwnState,
  type PlayerInput,
  type RaidPerf,
  type RaidNetDevice,
  type NavBake,
  type NetMark,
  type NetMarkKind,
  NET_MARKS_KEPT,
  type RaidUi,
  type RaidWatching,
  type RaidWelcome,
  type FromWatcher,
  type ToWatcher,
  type SimEvent,
  type SimState,
  hypot3,
} from '@mes/shared';
import type { Camera, Scene } from 'three';
import { RaidLink } from '../net/raid-link';
import { WatchLink, type WatchTarget } from '../net/watch-link';

/*
 * Playing a raid on the raid server (docs/coop.md, C14, C17): every raid that brings loot
 * out. The server runs it; after every tick it sends what changed in your view (net/sync's
 * diff) with the events you saw or heard, which this applies to its copy in place and
 * draws, and it sends your input every tick.
 *
 * Smoothing (C6): your own character runs ahead of the server (sim/predict.ts), and what it
 * sends is taken about one a tick, through a Cushion, so packets arriving in bunches don't
 * show. (The class keeps its co-op name: the player is the raid server's guest.)
 */

/** A raid on the raid server: a party's room (party:<session>) or your own (solo:<raid id>). */
export type CoopOptions =
  | { role: 'server'; room: string; name: string }
  /**
   * Watching someone's raid (Phase 7): the raid server sends their view, and nothing goes
   * back but whom to watch. `over` is called once there's no one left to watch, with why.
   */
  | {
      role: 'watch';
      target: WatchTarget;
      over: (why: string) => void;
      /**
       * A recorded raid in place of the room (docs/features/replays.md): the admin's viewer,
       * which brings its own link and strip, so none of it is in the game's build.
       */
      replay?: {
        link: GuestLink;
        /** What none of its views hold (CoopGuest's omit). */
        omit: ReadonlySet<string>;
        /** The map it was played on and its nav bake, as they were then: drawn in place of today's. */
        map: CompiledMap;
        nav: NavBake | null;
        bar(parent: HTMLElement, leave: () => void, scene: Scene): WatchStrip;
      };
    };

/** The strip over a watched raid: the watch bar, or a replay's. */
export interface WatchStrip {
  update(who: EntityId, names: ReadonlyMap<number, string>): void;
  /** Each frame before the scene is drawn, for a strip that draws into it (a replay's). */
  draw?(camera: Camera): void;
  remove(): void;
}

/** What a guest needs of its link: the raid server's sockets (net/raid-link.ts). */
export interface GuestLink {
  listen(fn: (data: string) => void): void;
  send(data: string): void;
  close(): void;
  onClose: (why: string) => void;
  /** Whether a lost connection is dialed again: not once you're dead (you're out). */
  redial: boolean;
}

/** What the raid server sends once you're in (or back): your first view of the raid. */
export type Welcome = RaidWelcome;

type ToHost =
  | { t: 'ready' }
  | { t: 'input'; i: PlayerInput }
  | { t: 'giveUp' }
  | { t: 'perf'; perf: RaidPerf }
  | { t: 'ui'; ui: RaidUi };

/**
 * What the raid server sends (ToPlayer): welcomes, ticks, and `over` when it closes your
 * sockets; and to a watcher, whose view it is (`watching`).
 */
type ToGuest = ToWatcher;

/** How long a guest waits for its welcome: the raid server's join window and loading (ms). */
const WELCOME_MS = 90_000;

/** The most of your inputs you run ahead of the raid server by. */
const AHEAD_TICKS = 45;

/** A correction further than this (meters) is a jump, not eased into. */
const EASE_WITHIN = 2;
/** How much of a correction is left to ease in after each tick. */
const EASE = 0.8;
/** A correction smaller than this (meters) isn't counted (RaidNet): no one feels it. */
const FELT = 0.05;
/** Frames with no tick from the raid server, in a row, that are marked (NetMark quiet): 200 ms. */
const QUIET_MARKED = 6;
/** A gap between this phone's own ticks longer than this is marked (NetMark freeze), in ms. */
const FREEZE_MS = 200;
/** Corrections or trims this few ticks apart are one run (one NetMark). */
const RUN_GAP = 5;

/** A shot of your own drawn as you fired, before the host's word of it. */
interface ShownShot {
  /** Drawn striking someone. */
  hit: boolean;
  /** The host had it striking someone. */
  struck: boolean;
  /** The host has spoken of it, and it's been counted. */
  judged: boolean;
}

export class CoopGuest {
  private readonly ticks: Extract<ToGuest, { t: 'tick' }>[] = [];
  private readonly events: SimEvent[] = [];
  private readonly cushion = new Cushion();
  /** Inputs sent so far, and the last of them the host had used as of the state here. */
  private seq = 0;
  private used = 0;
  /** Inputs the host hadn't used yet, run again on top of its word each tick. */
  private readonly ahead: PlayerInput[] = [];
  /** Your character as the host last had it. */
  private own: OwnState | null = null;
  /**
   * Inputs whose shots have been drawn already, so the host's word of them isn't drawn too;
   * each with how it was drawn and what the host said of it (RaidNetDevice's lostHits).
   */
  private readonly shown = new Map<number, ShownShot>();
  /** The shown shots the host spoke of in the tick being taken. */
  private readonly answered: ShownShot[] = [];
  /** How far you're drawn from where you are, easing a correction in. */
  readonly ease = { x: 0, y: 0, z: 0 };
  /** Rubber-banding so far, for the admin board (RaidNet): sent with the raid's perf. */
  readonly net: RaidNetDevice & { marks: NetMark[] } = {
    corrections: 0,
    pulled: 0,
    snaps: 0,
    marks: [],
    shown: 0,
    shownHits: 0,
    lostHits: 0,
  };
  /** Counts NetMarks made or grown, so the raid's perf goes sooner when there's news. */
  marksChanged = 0;
  /** Ticks heard from the raid server, and as of the last of your ticks. */
  private heard = 0;
  private heardBefore = 0;
  /** Your ticks in a row with none heard, and the tick that began on. */
  private quietFor = 0;
  private quietAt = 0;
  /** When your last tick ran (performance.now), for freezes. */
  private lastTickMs = 0;
  /** Why the connection went, once it has. */
  private gone: string | null = null;
  /** A whole new view from the raid server, back after a loss (C15), not taken in yet. */
  private again: Welcome | null = null;
  /**
   * Watching (Phase 7): whose view this is and whom it could change to, as the raid server
   * last said; null when playing. A watcher sends no inputs and runs nothing ahead.
   */
  watching: RaidWatching | null = null;
  /** Called as a whole new view is taken in: a watcher's may be another player's. */
  onView: (w: Welcome) => void = () => {};
  /** Watching: the screens the watched player has open, as last heard (net/raid-ui.ts). */
  theirUi: RaidUi | null = null;
  /** Playing: your screens as last told to the raid server, to tell it only of a change. */
  private toldUi = '';

  /**
   * What a whole new view leaves as it is in the copy: never sent, so the RNG and the AI's
   * workings stay on the raid server. A replay's free camera is sent the AI's too.
   */
  private omit: ReadonlySet<string> = NEVER_SENT;

  private constructor(private readonly link: GuestLink) {}

  /**
   * Starts watching a raid (Phase 7): resolves with the watched player's view as it stands.
   * Refused, the room says why on the socket and the error's message is that reason.
   */
  static async watch(
    target: WatchTarget,
    status: (text: string) => void,
    /** A recorded raid to watch in the room's place, and what its views never hold. */
    replay?: { link: GuestLink; omit: ReadonlySet<string> },
  ): Promise<{ guest: CoopGuest; welcome: Welcome }> {
    status('Connecting to the raid…');
    const link = replay?.link ?? (await WatchLink.connect(target));
    const guest = new CoopGuest(link);
    if (replay) guest.omit = replay.omit;
    // Until the room says whose view it is: none yet is still a watcher.
    guest.watching = { t: 'watching', who: -1, can: [] };
    const welcome = await guest.welcomed(link);
    return { guest, welcome };
  }

  /**
   * Says which screens you have open, when that's changed, for whoever may be watching. The
   * raid server never says whether anyone is, so it's always said.
   */
  ui(ui: RaidUi): void {
    if (this.watching) return;
    const text = JSON.stringify({ t: 'ui', ui } satisfies ToHost);
    if (text === this.toldUi) return;
    this.toldUi = text;
    this.link.send(text);
  }

  /** Asks to watch another of those the room offered (`watching.can`). */
  swap(who: EntityId): void {
    this.link.send(JSON.stringify({ t: 'watch', who } satisfies FromWatcher));
  }

  /**
   * The host's connection went: nothing more will come. Not until the ticks that came before
   * it are taken, though: the last of them may be your extraction.
   */
  get lost(): string | null {
    return this.ticks.length ? null : this.gone;
  }

  /**
   * Joins a raid on the raid server (C14). It has your gear and quests from the database
   * already, so nothing is sent but your inputs; resolves with the state to start from.
   */
  static async server(
    room: string,
    status: (text: string) => void,
    /** The admin cheats asked for (cheatQuery); the dev server alone reads them. */
    cheats = '',
  ): Promise<{ guest: CoopGuest; welcome: Welcome }> {
    status('Connecting to the raid…');
    const link = await RaidLink.connect(room, cheats);
    const guest = new CoopGuest(link);
    status('Waiting for the raid to start…');
    const welcome = await guest.welcomed(link);
    return { guest, welcome };
  }

  /** Waits for the welcome, keeping any tick that comes with it. */
  private welcomed(link: GuestLink): Promise<Welcome> {
    return new Promise<Welcome>((resolve, reject) => {
      // The raid server waits for a party to join (15 s), then for it to load: longer here.
      const timer = setTimeout(() => reject(new Error('the raid never let us in')), WELCOME_MS);
      link.listen((data) => {
        const m = JSON.parse(data) as ToGuest;
        if (m.t === 'welcome') {
          clearTimeout(timer);
          // The state's own events and RNG aren't sent, nor from the raid server what only
          // it uses (net/view.ts SERVER_ONLY): the switches' noises are for its AI to hear.
          m.state.events = [];
          m.state.noises ??= [];
          resolve(m);
        } else if (m.t === 'tick') {
          this.ticks.push(m);
          this.heard++;
        } else if (m.t === 'watching') this.watching = m;
        else if (m.t === 'over') this.gone = m.why;
      });
      link.onClose = (why) => {
        this.gone ??= why;
        clearTimeout(timer);
        // A watcher refused: the room's own reason, said before it closed.
        reject(new Error(this.watching ? (this.gone ?? why) : `the connection closed (${why})`));
      };
    });
  }

  /**
   * One tick: sends your input, brings the copy up to date with the host, and runs your
   * own character (`me`) ahead of it, while it's alive and in the raid.
   * The state's events are the host's for the ticks taken, and your own shots.
   */
  tick(
    sim: SimState,
    me: Character,
    input: PlayerInput,
    world: CollisionWorld,
    items: ItemDb,
  ): void {
    if (this.watching) {
      // Their raid, not yours: nothing is sent, and their character is as the server has it.
      this.takeTicks(sim, me.id);
      return;
    }
    input.seed = ++this.seq;
    input.seen = sim.tick;
    this.link.send(JSON.stringify({ t: 'input', i: input } satisfies ToHost));
    this.ahead.push({ ...input });

    const { ease } = this;
    const x = me.x;
    const y = me.y;
    const z = me.z;
    if (this.own) restoreOwn(me, this.own);
    this.takeTicks(sim, me.id);
    if (this.own) this.markGaps(sim.tick);
    while (this.ahead.length && this.ahead[0]!.seed! <= this.used) this.ahead.shift();
    if (this.ahead.length > AHEAD_TICKS) {
      this.markRun('trim', sim.tick, this.ahead.length - AHEAD_TICKS);
      this.ahead.splice(0, this.ahead.length - AHEAD_TICKS);
    }

    if (me.health.dead || !sim.entities.includes(me)) {
      // Dead, you're out of the raid: a lost connection ends it here, with no dialing back in.
      this.link.redial = false;
      this.own = null;
      this.ahead.length = 0;
      ease.x = ease.y = ease.z = 0;
      return;
    }
    const first = !this.own;
    this.own = saveOwn(me);
    const last = this.ahead.length - 1;
    for (let i = 0; i < last; i++) predictOwn(sim, me, this.ahead[i]!, world, items);
    // Here is where last tick's drawing had you, unless the host saw it differently.
    const off = first ? 0 : hypot3(x - me.x, y - me.y, z - me.z);
    if (off > FELT) {
      this.net.corrections++;
      this.net.pulled += off;
      if (off > EASE_WITHIN) {
        this.net.snaps++;
        this.mark({ at: sim.tick, kind: 'jump', ticks: 1, amount: off });
      } else this.markRun('pull', sim.tick, off);
    }
    ease.x += x - me.x;
    ease.y += y - me.y;
    ease.z += z - me.z;
    if (first || hypot3(ease.x, ease.y, ease.z) > EASE_WITHIN) ease.x = ease.y = ease.z = 0;
    ease.x *= EASE;
    ease.y *= EASE;
    ease.z *= EASE;
    if (last < 0) return;
    const shots: SimEvent[] = [];
    predictOwn(sim, me, this.ahead[last]!, world, items, shots);
    if (shots.length) {
      const hit = shots.some((e) => e.type === 'shot' && e.hit === 'character');
      this.shown.set(input.seed, { hit, struck: false, judged: false });
      this.net.shown!++;
      // News for the raid's perf, so a death's last shots are in the count.
      this.marksChanged++;
      if (hit) this.net.shownHits!++;
      sim.events.push(...shots);
    }
  }

  /** Marks a freeze of this phone's own ticks, and a quiet spell with no tick heard. */
  private markGaps(tick: number): void {
    const ms = performance.now();
    if (this.lastTickMs && ms - this.lastTickMs > FREEZE_MS)
      this.mark({ at: tick, kind: 'freeze', ticks: 1, amount: ms - this.lastTickMs });
    this.lastTickMs = ms;
    const heard = this.heard - this.heardBefore;
    this.heardBefore = this.heard;
    if (heard === 0) {
      if (this.quietFor++ === 0) this.quietAt = tick;
      return;
    }
    if (this.quietFor >= QUIET_MARKED)
      this.mark({ at: this.quietAt, kind: 'quiet', ticks: this.quietFor, amount: heard });
    this.quietFor = 0;
  }

  /** Grows the latest mark of this kind if it ended within RUN_GAP ticks, or starts one. */
  private markRun(kind: NetMarkKind, tick: number, amount: number): void {
    const { marks } = this.net;
    for (let i = marks.length - 1; i >= 0 && i >= marks.length - 4; i--) {
      const m = marks[i]!;
      if (m.kind !== kind) continue;
      if (m.at + m.ticks + RUN_GAP < tick) break;
      m.ticks = tick - m.at + 1;
      m.amount += amount;
      this.marksChanged++;
      return;
    }
    this.mark({ at: tick, kind, ticks: 1, amount });
  }

  private mark(m: NetMark): void {
    const { marks } = this.net;
    marks.push(m);
    if (marks.length > NET_MARKS_KEPT) marks.shift();
    this.marksChanged++;
  }

  /** Applies the host's ticks due now, in order; the state's events are all of theirs. */
  private takeTicks(sim: SimState, me: EntityId): void {
    this.events.length = 0;
    if (this.again) this.takeAgain(sim);
    for (const t of this.ticks.splice(0, this.cushion.take(this.ticks.length))) {
      if (t.p) apply(sim, t.p);
      this.used = t.a;
      const { answered } = this;
      for (const e of t.e) {
        const shown =
          e.type === 'shot' && e.by === me && e.seed !== undefined
            ? this.shown.get(e.seed)
            : undefined;
        if (!shown || e.type !== 'shot') {
          this.events.push(e);
          continue;
        }
        if (e.hit === 'character') shown.struck = true;
        if (!answered.includes(shown)) answered.push(shown);
      }
      // Each as the host first fired it (a shell's pellets all come in the one tick): a
      // trigger held through a stall fires the same input again, which isn't the shot drawn.
      for (const shown of answered) {
        if (!shown.judged && shown.hit && !shown.struck) {
          this.net.lostHits!++;
          this.markRun('lost', sim.tick, 1);
        }
        shown.judged = true;
      }
      answered.length = 0;
    }
    sim.events = this.events;
    // Older than anything the host can still send word of.
    for (const seed of this.shown.keys()) if (seed < this.used - 300) this.shown.delete(seed);
  }

  /**
   * Takes in a whole new view: what differs from the copy is changed in place, so what's
   * drawn keeps its objects. Inputs sent while away are dropped, and prediction starts over.
   */
  private takeAgain(sim: SimState): void {
    const w = this.again!;
    this.again = null;
    w.state.events = [];
    w.state.noises ??= [];
    const p = diff(sim, w.state, this.omit);
    if (p) apply(sim, p);
    this.ahead.length = 0;
    this.own = null;
    this.used = 0;
    // Away is the loss itself, not a freeze or a quiet spell.
    this.lastTickMs = 0;
    this.quietFor = 0;
    // The raid server may be a new one (a reset): it's told your screens again.
    this.toldUi = '';
    this.onView(w);
  }

  /** Starts listening for ticks: call once the copy is set up. */
  start(): void {
    this.link.listen((data) => {
      const m = JSON.parse(data) as ToGuest;
      if (m.t === 'tick') {
        this.ticks.push(m);
        this.heard++;
      } else if (m.t === 'over') this.gone ??= m.why;
      else if (m.t === 'watching') this.watching = m;
      else if (m.t === 'ui') this.theirUi = m.ui;
      else if (m.t === 'welcome') {
        // Back after a loss: what came before it is from a view that's gone.
        this.ticks.length = 0;
        this.again = m;
      }
    });
    this.link.onClose = (why) => (this.gone ??= why);
    if (!this.watching) this.link.send(JSON.stringify({ t: 'ready' } satisfies ToHost));
  }

  giveUp(): void {
    if (this.watching) return;
    this.link.send(JSON.stringify({ t: 'giveUp' } satisfies ToHost));
  }

  /** How the raid runs here, for the admin board: the raid server sends it with your result. */
  perf(perf: RaidPerf): void {
    if (this.watching) return;
    this.link.send(JSON.stringify({ t: 'perf', perf } satisfies ToHost));
  }

  close(): void {
    this.link.close();
  }
}
