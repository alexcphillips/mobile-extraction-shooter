import { DurableObject } from 'cloudflare:workers';
import {
  RaidLoop,
  nameOwnRounds,
  type RaidCheckpoint,
  type RaidContent,
  type RaidJoiner,
  type RaidResultOut,
  type ToPlayer,
  type ToRaid,
} from '@mes/shared';

/*
 * The raid server (docs/coop.md C14): one Durable Object per raid, a thin adapter round the
 * shared RaidLoop. It has no public route. The API signs a player in, reads their gear and
 * quests from the database, admits them here (admit, over RPC), then forwards their
 * sockets with their account in X-Mes-Account. Each player opens two sockets: every tick
 * goes out on both, and their inputs come in on either.
 */

/** The API's way in for results (packages/server worker.ts RaidResults). */
interface ResultsApi {
  end(
    account: string,
    raid: string,
    end: unknown,
  ): Promise<{ error: string; message?: string } | null>;
}

export interface Env {
  ASSETS: Fetcher;
  RAID: DurableObjectNamespace<RaidRoom>;
  QUEUE: DurableObjectNamespace<RaidQueue>;
  API: ResultsApi;
}

/**
 * Each player's result, stored the moment it's made and kept until the API has it (C16);
 * then `true`, so a raid carried on from an older checkpoint doesn't play them again.
 */
type Results = Record<string, RaidResultOut | true>;

/** What the queue tells a raid's object when it makes a match (prepare). */
export interface RaidSetup {
  /** The raid (content/raids) and its map. */
  raid: string;
  map: string;
  /** How long it lasts (s). */
  seconds: number;
  /** How many players are coming: it starts once they're all in, or JOIN_MS after the match. */
  expected: number;
  /** The accounts matched to it, each with its group (a party starts together, at its
   * own spawn): no one else is let in. */
  members: Record<string, string>;
}

export { RaidQueue } from './queue';
import type { RaidQueue } from './queue';

export default {
  fetch(): Response {
    return new Response('not found', { status: 404 });
  },
};

const TICK_MS = 1000 / 30;
/** The most ticks one timer callback runs, catching up. */
const MOST_PER_CALLBACK = 4;
/** Ticks behind real time, at a callback, that are marked (NetMark late): 4 is 133 ms. */
const LATE_MARKED = 4;
/** How long the raid waits for those expected to join, from the first (ms). */
const JOIN_MS = 15_000;
/** How long it holds the start for players to load the map (ms). */
const READY_MS = 60_000;
/** The biggest message a player may send (bytes): a few inputs, with inventory actions. */
const MOST_IN = 16_384;

/**
 * How often the raid is saved to the object's storage (ticks), to come back from a reset (a
 * deploy, an eviction): at most this much of the raid is lost. Each save is one row written.
 */
const CHECKPOINT_TICKS = 150;

/**
 * A running raid keeps an alarm this far ahead (ms). An object only wakes when called, so
 * after a reset with no one coming back, the alarm is what brings the raid back, for its
 * players' grace to run out and the raid to end.
 */
const WAKE_MS = 30_000;
/** How soon a result the API didn't take (unreachable, or a clash) is sent again (ms). */
const RETRY_MS = 2_000;

const unzip = async (res: Response): Promise<Uint8Array> => {
  if (!res.ok || !res.body) throw new Error(`asset ${res.url}: ${res.status}`);
  const body = res.body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(body).arrayBuffer());
};

const gzip = async (text: string): Promise<Uint8Array> => {
  const body = new Response(text).body!.pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(body).arrayBuffer());
};

export class RaidRoom extends DurableObject<Env> {
  private loop: RaidLoop | null = null;
  private setup: RaidSetup | null = null;
  private loading: Promise<void> | null = null;
  /** Admitted before the raid was loaded, let in once it is. */
  private readonly waiting: RaidJoiner[] = [];
  /** Each player's open sockets. */
  private readonly sockets = new Map<string, WebSocket[]>();
  private joinTimer: ReturnType<typeof setTimeout> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** The raid has run and stopped: no one comes in again. */
  private over = false;
  /** When the ticking started, and the ticks run since (or skipped, too far behind). */
  private started = 0;
  private ticks = 0;
  /** A checkpoint is being written. */
  private saving = false;
  private results: Results = {};
  private delivering = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Woken after a reset with a raid saved: it carries on from there, its players
    // reconnecting. One that ended stays ended.
    void ctx.blockConcurrencyWhile(async () => {
      const [over, setup, results] = await Promise.all([
        ctx.storage.get<boolean>('over'),
        ctx.storage.get<RaidSetup>('setup'),
        ctx.storage.get<Results>('results'),
      ]);
      if (results) {
        this.results = results;
        void this.deliver();
      }
      if (over) this.over = true;
      else if (setup) {
        this.setup = setup;
        this.loading = this.load(setup, true);
        console.log(`raid ${setup.raid} resuming after a reset`);
      }
    });
  }

  /**
   * The queue made a match for this room (C18): what raid, and who. It loads the raid, and
   * starts once they're all connected, or JOIN_MS from now with those who are.
   */
  async prepare(setup: RaidSetup): Promise<void> {
    if (this.setup || this.over) return;
    this.setup = setup;
    this.loading = this.load(setup);
    this.joinTimer = setTimeout(() => void this.begin(), JOIN_MS);
    await this.loading;
  }

  /** Lets a player in (from the API): null, or why not. */
  async admit(joiner: RaidJoiner, raid: string): Promise<string | null> {
    if (this.over) return 'raid-over';
    if (!this.setup) return 'no-raid';
    if (raid !== this.setup.raid) return 'another-raid';
    const group = this.setup.members[joiner.account];
    if (!group) return 'not-yours';
    // The group is the queue's, never the API's guess.
    joiner = { ...joiner, group };
    if (this.loop) {
      if (!this.loop.join(joiner)) return 'raid-started';
    } else this.waiting.push(joiner);
    await this.loading;
    return null;
  }

  private async load(setup: RaidSetup, resume = false): Promise<void> {
    const get = (name: string) => this.env.ASSETS.fetch(`https://assets/${name}`).then(unzip);
    const [c, m, nav] = await Promise.all([
      get('content.dat'),
      get(`${setup.map}-map.dat`),
      get(`${setup.map}-nav.dat`),
    ]);
    const text = new TextDecoder();
    const entries = JSON.parse(text.decode(c)) as Record<string, [string, unknown][]>;
    const content = Object.fromEntries(
      Object.entries(entries).map(([k, v]) => [k, new Map(v)]),
    ) as unknown as RaidContent;
    const map = JSON.parse(text.decode(m));
    if (resume) {
      const saved = await this.ctx.storage.get<Uint8Array>('raid');
      if (saved) {
        const unzipped = await unzip(new Response(saved));
        const checkpoint = JSON.parse(text.decode(unzipped)) as RaidCheckpoint;
        // Saved before guns lost their own round: a gun holding it names it, or it can't fire.
        nameOwnRounds(checkpoint.sim);
        this.loop = RaidLoop.restore(content, map, nav, checkpoint);
        // Results made after that checkpoint stand: those players stay out.
        for (const account of Object.keys(this.results)) this.loop.settled(account);
        // At once: the players' grace runs whether or not they come back.
        this.tickOn();
        return;
      }
    }
    this.loop = new RaidLoop(
      content,
      map,
      nav,
      setup.seconds,
      crypto.getRandomValues(new Uint32Array(1))[0]!,
    );
    for (const j of this.waiting.splice(0)) this.loop.join(j);
  }

  /** A player's socket, forwarded by the API once it admitted them. */
  override async fetch(req: Request): Promise<Response> {
    const account = req.headers.get('X-Mes-Account');
    if (req.headers.get('Upgrade') !== 'websocket' || !account)
      return new Response('websocket only', { status: 426 });
    await this.loading;
    if (!this.loop || this.over) return new Response('raid over', { status: 410 });
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    // Not the hibernation API: a raid ticks the whole time anyone is in it.
    server.accept();
    const mine = this.sockets.get(account) ?? [];
    mine.push(server);
    this.sockets.set(account, mine);
    // Their first socket: a whole view if the raid is running (they came late, or back).
    const welcome = this.loop.connection(account, true);
    if (welcome) server.send(JSON.stringify(welcome));
    else if (this.loop.phase === 'running' && this.loop.out(account)) {
      // Back after they'd left (dead, missing in action while away, or the raid ended for them).
      this.close(account, 'out');
      return new Response(null, { status: 101, webSocket: client });
    }
    // Everyone expected is connected: no need to wait out the join window.
    if (this.loop.phase === 'joining' && this.loop.connected >= this.setup!.expected)
      void this.begin();
    server.addEventListener('message', (ev) => {
      const data = ev.data;
      if (typeof data !== 'string' || data.length > MOST_IN) return;
      let m: ToRaid;
      try {
        m = JSON.parse(data) as ToRaid;
      } catch {
        return;
      }
      if (m && typeof m === 'object') this.loop?.receive(account, m);
    });
    const gone = (ev: Event): void => {
      if (ev.type === 'close') console.log(`socket closed ${(ev as CloseEvent).code}`);
      const left = (this.sockets.get(account) ?? []).filter((w) => w !== server);
      if (left.length) this.sockets.set(account, left);
      else {
        this.sockets.delete(account);
        this.loop?.connection(account, false);
        this.stopIfEmpty();
      }
    };
    server.addEventListener('close', gone);
    server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Starts the raid with whoever joined: welcomes, then ticks once they've loaded. */
  private async begin(): Promise<void> {
    const loop = this.loop;
    if (!loop || loop.phase !== 'joining' || this.over) return;
    if (this.joinTimer) clearTimeout(this.joinTimer);
    // Those admitted but not connected yet get theirs when they are.
    const welcomes = loop.begin();
    for (const [account, w] of welcomes) this.sockets.get(account)?.[0]?.send(JSON.stringify(w));
    console.log(`raid ${this.setup?.raid} began with ${welcomes.size} players`);
    const started = Date.now();
    await new Promise<void>((resolve) => {
      const check = setInterval(() => {
        if (loop.allReady || Date.now() - started > READY_MS || !loop.anyoneIn) {
          clearInterval(check);
          resolve();
        }
      }, 100);
    });
    if (this.stopIfEmpty()) return;
    // Saved from now on: a reset before this was only the waiting room.
    await this.ctx.storage.put('setup', this.setup);
    this.tickOn();
  }

  /**
   * The alarm: woken after a reset (the constructor resumes), or still running, or with
   * results the API hasn't taken: again later.
   */
  override async alarm(): Promise<void> {
    await this.loading;
    await this.deliver();
    if ((this.loop && !this.over) || this.undelivered)
      await this.ctx.storage.setAlarm(Date.now() + WAKE_MS);
  }

  private get undelivered(): boolean {
    return Object.values(this.results).some((r) => r !== true);
  }

  /** Stores results the moment they're made, then sends them. */
  private keep(out: RaidResultOut[]): void {
    for (const r of out) this.results[r.account] = r;
    void this.ctx.storage.put('results', this.results);
    void this.deliver();
  }

  /**
   * Sends the API each result it doesn't have. A refusal other than a clash (stale) is a
   * bug or a raid ended another way (abandoned): logged and dropped. Unreachable, or a
   * clash, it's sent again soon, and by the alarm after a reset.
   */
  private async deliver(): Promise<void> {
    if (this.delivering) return;
    this.delivering = true;
    let again = false;
    try {
      for (const [account, r] of Object.entries(this.results)) {
        if (r === true) continue;
        try {
          const refused = await this.env.API.end(account, r.raid, r.end);
          if (refused?.error === 'stale') {
            again = true;
            continue;
          }
          if (refused)
            console.error(
              `result for ${r.raid} refused: ${refused.error} ${refused.message ?? ''}`,
            );
          this.results[account] = true;
        } catch (err) {
          console.warn(`result for ${r.raid} not sent: ${String(err)}`);
          again = true;
        }
      }
      await this.ctx.storage.put('results', this.results);
    } finally {
      this.delivering = false;
    }
    if (again) setTimeout(() => void this.deliver(), RETRY_MS);
    else if (this.over && !this.undelivered) {
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      await this.ctx.storage.put('over', true);
    }
  }

  private tickOn(): void {
    void this.ctx.storage.setAlarm(Date.now() + WAKE_MS);
    this.started = Date.now();
    this.ticks = 0;
    this.timer = setInterval(() => this.due(), TICK_MS);
  }

  /** Saves the raid, to come back from a reset; one save at a time. */
  private async save(): Promise<void> {
    if (!this.loop || this.saving) return;
    this.saving = true;
    try {
      await this.ctx.storage.put('raid', await gzip(JSON.stringify(this.loop.checkpoint())));
    } finally {
      this.saving = false;
    }
  }

  /**
   * A timer callback: the ticks real time says are due, so a late interval doesn't slow the
   * raid's clock. The clock here only moves on I/O, so it's read once, at the start, where
   * it's right; never to time a tick. Too far behind, the debt is dropped rather than chased.
   */
  private due(): void {
    const owed = Math.floor((Date.now() - this.started) / TICK_MS) - this.ticks;
    const n = Math.min(owed, MOST_PER_CALLBACK);
    // Behind enough to feel (a stall that's the raid server's own): marked for raid-lag.mjs.
    if (owed >= LATE_MARKED) this.loop?.late(owed, Math.max(0, owed - MOST_PER_CALLBACK));
    for (let i = 0; i < n && this.loop; i++) this.tick();
    if (owed > MOST_PER_CALLBACK) this.ticks += owed - MOST_PER_CALLBACK;
  }

  private tick(): void {
    const loop = this.loop;
    if (!loop) return;
    this.ticks++;
    for (const [account, t] of loop.tick()) this.send(account, t);
    const made = loop.takeResults();
    if (made.length) this.keep(made);
    if (loop.sim.tick % CHECKPOINT_TICKS === 0) void this.save();
    for (const account of this.sockets.keys())
      // Out of the raid (dead, extracted, or out of time): after the tick that showed it,
      // nothing more to see.
      if (loop.out(account)) this.close(account, 'out');
    this.stopIfEmpty();
  }

  private send(account: string, m: ToPlayer): void {
    const text = JSON.stringify(m);
    for (const ws of this.sockets.get(account) ?? [])
      try {
        ws.send(text);
      } catch {
        // Closing: its close event tidies up.
      }
  }

  private close(account: string, why: string): void {
    this.send(account, { t: 'over', why });
    for (const ws of this.sockets.get(account) ?? []) ws.close(1000, why);
    this.sockets.delete(account);
    this.loop?.connection(account, false);
  }

  /** Stops the raid once no one is in it: it never runs on for the AI alone. */
  private stopIfEmpty(): boolean {
    const loop = this.loop;
    if (!loop || loop.phase === 'joining' || loop.anyoneIn) return false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const account of [...this.sockets.keys()]) this.close(account, 'raid over');
    if (loop.missed.length) console.warn(`missed touches: ${loop.missed.join(', ')}`);
    console.log(`raid ${this.setup?.raid} stopped at tick ${loop.sim.tick}`);
    this.over = true;
    this.loop = null;
    // Nothing kept but that it ended, so a late player or a reset can't start it again.
    // Results not yet taken by the API are kept, and the alarm with them, until they are.
    if (this.undelivered)
      void this.ctx.storage
        .delete(['raid', 'setup'])
        .then(() => this.ctx.storage.put('over', true));
    else
      void this.ctx.storage
        .deleteAlarm()
        .then(() => this.ctx.storage.deleteAll())
        .then(() => this.ctx.storage.put('over', true));
    return true;
  }
}
