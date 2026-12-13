import { DurableObject } from 'cloudflare:workers';
import {
  RaidLoop,
  type RaidContent,
  type RaidJoiner,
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

export interface Env {
  ASSETS: Fetcher;
  RAID: DurableObjectNamespace<RaidRoom>;
}

/** What the API tells a raid's object when it admits the first player. */
export interface RaidSetup {
  /** The raid (content/raids) and its map. */
  raid: string;
  map: string;
  /** How long it lasts (s). */
  seconds: number;
  /** How many players are coming: it starts once they're all in, or JOIN_MS after the first. */
  expected: number;
}

export default {
  fetch(): Response {
    return new Response('not found', { status: 404 });
  },
};

const TICK_MS = 1000 / 30;
/** The most ticks one timer callback runs, catching up. */
const MOST_PER_CALLBACK = 4;
/** How long the raid waits for those expected to join, from the first (ms). */
const JOIN_MS = 15_000;
/** How long it holds the start for players to load the map (ms). */
const READY_MS = 60_000;
/** The biggest message a player may send (bytes): a few inputs, with inventory actions. */
const MOST_IN = 16_384;

const unzip = async (res: Response): Promise<Uint8Array> => {
  if (!res.ok || !res.body) throw new Error(`asset ${res.url}: ${res.status}`);
  const body = res.body.pipeThrough(new DecompressionStream('gzip'));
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

  /** Lets a player in (from the API): null, or why not. */
  async admit(joiner: RaidJoiner, setup: RaidSetup): Promise<string | null> {
    if (this.over) return 'raid-over';
    if (this.setup && (setup.raid !== this.setup.raid || setup.map !== this.setup.map))
      return 'another-raid';
    if (!this.setup) {
      this.setup = setup;
      this.loading = this.load(setup);
      this.joinTimer = setTimeout(() => void this.begin(), JOIN_MS);
    }
    if (this.loop) {
      if (!this.loop.join(joiner)) return 'raid-started';
    } else this.waiting.push(joiner);
    await this.loading;
    return null;
  }

  private async load(setup: RaidSetup): Promise<void> {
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
    const gone = (): void => {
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
    this.started = Date.now();
    this.timer = setInterval(() => this.due(), TICK_MS);
  }

  /**
   * A timer callback: the ticks real time says are due, so a late interval doesn't slow the
   * raid's clock. The clock here only moves on I/O, so it's read once, at the start, where
   * it's right; never to time a tick. Too far behind, the debt is dropped rather than chased.
   */
  private due(): void {
    const owed = Math.floor((Date.now() - this.started) / TICK_MS) - this.ticks;
    const n = Math.min(owed, MOST_PER_CALLBACK);
    for (let i = 0; i < n && this.loop; i++) this.tick();
    if (owed > MOST_PER_CALLBACK) this.ticks += owed - MOST_PER_CALLBACK;
  }

  private tick(): void {
    const loop = this.loop;
    if (!loop) return;
    this.ticks++;
    for (const [account, t] of loop.tick()) this.send(account, t);
    for (const account of this.sockets.keys())
      // Out of the raid (extracted, or out of time): nothing more to watch.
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
    return true;
  }
}
