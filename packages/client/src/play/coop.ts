import {
  apply,
  mergeInputs,
  Cushion,
  diff,
  NEVER_SENT,
  predictOwn,
  restoreOwn,
  saveOwn,
  strip,
  type Character,
  type CollisionWorld,
  type EntityId,
  type Gear,
  type ItemDb,
  type OwnState,
  type Patch,
  type PlayerInput,
  type RaidObjectives,
  type SimEvent,
  type SimState,
} from '@mes/shared';
import { answerHost, callGuests } from '../net/coop-link';
import type { PeerLink } from '../net/peer';
import { RaidLink } from '../net/raid-link';

/*
 * A party raid (docs/coop.md, C5). The host's device runs the raid as a solo raid runs,
 * with a character for each guest driven by the inputs they send. After every tick it
 * sends each guest what changed in the state (net/sync's diff), with the tick's events;
 * a guest applies that to its copy in place and draws it, and sends its input every tick.
 *
 * Smoothing (C6): a guest runs its own character ahead of the host (sim/predict.ts), and
 * both ends take what the other sends about one a tick, through a Cushion, so packets
 * arriving in bunches don't show.
 */

export type CoopOptions =
  | { role: 'host'; session: string; name: string; guests: { id: string; name: string }[] }
  | { role: 'guest'; session: string; name: string; host: { id: string; name: string } }
  // A raid on the raid server (C14): a party's (party:<session>) or your own (solo:<raid id>).
  | { role: 'server'; room: string; name: string };

/** What a guest needs of its link: a peer (device hosting) or the raid server's sockets. */
interface GuestLink {
  listen(fn: (data: string) => void): void;
  send(data: string): void;
  close(): void;
  onClose: (why: string) => void;
}

/** Left out of what's sent: the RNG and the AI's workings stay on the host. */
// The waves' queue and the content copied into it (sim/waves.ts) too: only the host spawns.
const OMIT = NEVER_SENT;

/** What the host sends a guest once, when it joins. */
export interface Welcome {
  t: 'welcome';
  /** The guest's own character. */
  you: EntityId;
  /** The whole state, without OMIT. */
  state: SimState;
  /** The player spawn everyone started at. */
  spawn: string;
  /** Every player's character and name, the host's included. */
  players: Record<EntityId, string>;
}

/** A guest's join: its name, the gear it brought, and what its own quests want here. */
interface Join {
  t: 'join';
  name: string;
  gear: Gear;
  /** Its active quests' markers and quest items on this map (missing from an older guest). */
  quests?: RaidObjectives;
}

type ToHost = Join | { t: 'ready' } | { t: 'input'; i: PlayerInput } | { t: 'giveUp' };

/**
 * A tick on the host. `a`: the last of this guest's inputs it had used (PlayerInput.seed).
 * From the raid server also `n`, its tick, and `over` when it closes your sockets.
 */
type ToGuest =
  | Welcome
  | { t: 'tick'; n?: number; a: number; p: Patch | null; e: SimEvent[] }
  | { t: 'over'; why: string };

/** How long the host waits for a connected guest's join message (ms). */
const JOIN_MS = 15_000;

/** How long a guest waits for its welcome: the raid server's join window and loading (ms). */
const WELCOME_MS = 90_000;

/** How long the host holds the raid's start for a guest to load the map (ms). */
const READY_MS = 60_000;

/** With no input from a guest for this many ticks, it stops rather than carrying on as it was. */
const SILENT_TICKS = 15;

/** Over this much waiting to go out (bytes), a guest's ticks are saved up into one. */
const BACKED_UP = 32_000;

/** The most of its inputs a guest runs ahead of the host by. */
const AHEAD_TICKS = 45;

/** A correction further than this (meters) is a jump, not eased into. */
const EASE_WITHIN = 2;
/** How much of a correction is left to ease in after each tick. */
const EASE = 0.8;

interface Guest {
  account: string;
  name: string;
  link: PeerLink;
  character: Character | null;
  /** Inputs since the last tick, merged into one when it runs. */
  queue: PlayerInput[];
  last: PlayerInput | null;
  givingUp: boolean;
  ready: () => void;
  cushion: Cushion;
  /** Ticks since it last sent an input. */
  silent: number;
  /** The last input used (PlayerInput.seed). */
  used: number;
  /** The state as it was last sent it. */
  mirror: unknown;
  /** Events of ticks not sent yet. */
  events: SimEvent[];
}

export class CoopHost {
  private readonly guests: Guest[] = [];

  /** Calls the guests; resolves with the host once those who answered are connected. */
  static async connect(
    opts: Extract<CoopOptions, { role: 'host' }>,
    status: (text: string) => void,
  ): Promise<CoopHost> {
    const links = await callGuests(opts.session, opts.guests, status);
    const host = new CoopHost();
    for (const g of opts.guests) {
      const link = links.get(g.id);
      if (link)
        host.guests.push({
          account: g.id,
          name: g.name,
          link,
          character: null,
          queue: [],
          last: null,
          givingUp: false,
          ready: () => {},
          cushion: new Cushion(),
          silent: 0,
          used: 0,
          mirror: null,
          events: [],
        });
    }
    return host;
  }

  /** How many guests connected. */
  get size(): number {
    return this.guests.length;
  }

  /**
   * Waits for each connected guest's join, makes its character (`spawn`, wearing the gear
   * it brought and set up with its quests), and sends it the state as it is, with the
   * players and the raid's spawns.
   */
  async admit(
    spawn: (name: string, join: Join, index: number) => Character,
    base: { spawn: string; host: Character; name: string },
    sim: SimState,
  ): Promise<{ character: Character; name: string }[]> {
    const joins = this.guests.map(
      (g) =>
        new Promise<Join | null>((resolve) => {
          const timer = setTimeout(() => resolve(null), JOIN_MS);
          g.link.listen((data) => {
            const m = JSON.parse(data) as ToHost;
            if (m.t === 'join') {
              clearTimeout(timer);
              resolve(m);
            } else if (m.t === 'input') g.queue.push(m.i);
            else if (m.t === 'giveUp') g.givingUp = true;
            else if (m.t === 'ready') g.ready();
          });
          g.link.onClose = () => resolve(null);
        }),
    );
    const got = await Promise.all(joins);
    const admitted: { character: Character; name: string }[] = [];
    got.forEach((join, i) => {
      const g = this.guests[i]!;
      if (!join) return;
      g.character = spawn(g.name, join, i);
      admitted.push({ character: g.character, name: g.name });
    });
    const players: Record<EntityId, string> = { [base.host.id]: base.name };
    for (const a of admitted) players[a.character.id] = a.name;
    for (const g of this.guests) {
      if (!g.character) {
        g.link.close();
        continue;
      }
      g.mirror = strip(sim, OMIT);
      this.send(g, {
        t: 'welcome',
        you: g.character.id,
        state: g.mirror as SimState,
        spawn: base.spawn,
        players,
      });
    }
    // The raid starts once they've loaded the map, not while they stand in it blind.
    await Promise.all(
      this.guests.map((g) =>
        g.character && g.link.open
          ? new Promise<void>((resolve) => {
              g.ready = resolve;
              g.link.onClose = () => resolve();
              setTimeout(resolve, READY_MS);
            })
          : null,
      ),
    );
    return admitted;
  }

  /** Puts each guest's input for this tick into `inputs`, and those giving up to death. */
  fillInputs(inputs: Record<EntityId, PlayerInput>, kill: (c: Character) => void): void {
    for (const g of this.guests) {
      if (!g.character) continue;
      const now = g.queue.splice(0, g.cushion.take(g.queue.length));
      let merged = mergeInputs(now, g.last);
      if (now.length) {
        g.silent = 0;
        g.used = now[now.length - 1]!.seed ?? g.used;
      } else if (merged && ++g.silent > SILENT_TICKS) {
        merged = { ...merged, moveX: 0, moveY: 0, sprint: false, fire: false, aim: false };
        merged.investigate = false;
        merged.looting = null;
        merged.switch = null;
      }
      if (merged) {
        g.last = merged;
        inputs[g.character.id] = merged;
      }
      if (g.givingUp) {
        g.givingUp = false;
        if (!g.character.health.dead) kill(g.character);
      }
    }
  }

  /** After a tick: what changed, and the tick's events, to every guest still connected. */
  afterTick(sim: SimState): void {
    for (const g of this.guests) {
      if (!g.character || !g.link.open) continue;
      g.events.push(...sim.events);
      // A connection that can't keep up gets fewer, bigger steps rather than falling behind.
      if (g.link.buffered > BACKED_UP) continue;
      const p = diff(g.mirror, sim, OMIT) ?? null;
      this.send(g, { t: 'tick', a: g.used, p, e: g.events });
      if (p) g.mirror = apply(g.mirror, p);
      g.events = [];
    }
  }

  /** Whether a guest is still playing: connected, with a live character in the raid. */
  playing(sim: SimState): boolean {
    return this.guests.some(
      (g) =>
        g.link.open &&
        g.character &&
        !g.character.health.dead &&
        sim.entities.includes(g.character),
    );
  }

  close(): void {
    for (const g of this.guests) g.link.close();
  }

  private send(g: Guest, m: ToGuest): void {
    g.link.send(JSON.stringify(m));
  }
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
  /** Inputs whose shots have been drawn already, so the host's word of them isn't drawn too. */
  private readonly shown = new Set<number>();
  /** How far you're drawn from where you are, easing a correction in. */
  readonly ease = { x: 0, y: 0, z: 0 };
  /** Why the connection went, once it has. */
  private gone: string | null = null;

  private constructor(private readonly link: GuestLink) {}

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
  ): Promise<{ guest: CoopGuest; welcome: Welcome }> {
    status('Connecting to the raid…');
    const link = await RaidLink.connect(room);
    const guest = new CoopGuest(link);
    status('Waiting for the raid to start…');
    const welcome = await guest.welcomed(link, null);
    return { guest, welcome };
  }

  /** Waits for the welcome, keeping any tick that comes with it; `join` is sent first. */
  private welcomed(link: GuestLink, join: ToHost | null): Promise<Welcome> {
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
        } else if (m.t === 'tick') this.ticks.push(m);
        else if (m.t === 'over') this.gone = m.why;
      });
      link.onClose = (why) => {
        this.gone ??= why;
        clearTimeout(timer);
        reject(new Error(`the connection closed (${why})`));
      };
      if (join) link.send(JSON.stringify(join));
    });
  }

  /**
   * Connects to the host and joins, wearing `gear`, with `quests` (what its own quests want
   * on this map) for the host to set up; resolves with the state to start from.
   */
  static async connect(
    opts: Extract<CoopOptions, { role: 'guest' }>,
    name: string,
    gear: Gear,
    quests: RaidObjectives,
    status: (text: string) => void,
  ): Promise<{ guest: CoopGuest; welcome: Welcome }> {
    const link = await answerHost(opts.session, opts.host, status);
    const guest = new CoopGuest(link);
    status(`Joining ${opts.host.name}'s raid…`);
    const welcome = await guest.welcomed(link, { t: 'join', name, gear, quests });
    return { guest, welcome };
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
    while (this.ahead.length && this.ahead[0]!.seed! <= this.used) this.ahead.shift();
    if (this.ahead.length > AHEAD_TICKS) this.ahead.splice(0, this.ahead.length - AHEAD_TICKS);

    if (me.health.dead || !sim.entities.includes(me)) {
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
    ease.x += x - me.x;
    ease.y += y - me.y;
    ease.z += z - me.z;
    if (first || Math.hypot(ease.x, ease.y, ease.z) > EASE_WITHIN) ease.x = ease.y = ease.z = 0;
    ease.x *= EASE;
    ease.y *= EASE;
    ease.z *= EASE;
    if (last < 0) return;
    const shots: SimEvent[] = [];
    predictOwn(sim, me, this.ahead[last]!, world, items, shots);
    if (shots.length) {
      this.shown.add(input.seed);
      sim.events.push(...shots);
    }
  }

  /** Applies the host's ticks due now, in order; the state's events are all of theirs. */
  private takeTicks(sim: SimState, me: EntityId): void {
    this.events.length = 0;
    for (const t of this.ticks.splice(0, this.cushion.take(this.ticks.length))) {
      if (t.p) apply(sim, t.p);
      this.used = t.a;
      for (const e of t.e) {
        const drawn = e.type === 'shot' && e.by === me && e.seed !== undefined;
        if (!drawn || !this.shown.has(e.seed!)) this.events.push(e);
      }
    }
    sim.events = this.events;
    // Older than anything the host can still send word of.
    for (const seed of this.shown) if (seed < this.used - 300) this.shown.delete(seed);
  }

  /** Starts listening for ticks: call once the copy is set up. */
  start(): void {
    this.link.listen((data) => {
      const m = JSON.parse(data) as ToGuest;
      if (m.t === 'tick') this.ticks.push(m);
      else if (m.t === 'over') this.gone ??= m.why;
    });
    this.link.onClose = (why) => (this.gone ??= why);
    this.link.send(JSON.stringify({ t: 'ready' } satisfies ToHost));
  }

  giveUp(): void {
    this.link.send(JSON.stringify({ t: 'giveUp' } satisfies ToHost));
  }

  close(): void {
    this.link.close();
  }
}
