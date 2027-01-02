import { DurableObject } from 'cloudflare:workers';
import {
  NO_UI,
  RECORDING_VERSION,
  RaidLoop,
  Recorder,
  cleanUi,
  maySwap,
  faultResult,
  linkOrder,
  loadCheckpoint,
  watchSeat,
  watchable,
  type FromWatcher,
  type RaidCheckpoint,
  type RaidContent,
  type RaidJoiner,
  type RaidResultOut,
  type RecordingStart,
  type ToPlayer,
  type ToRaid,
  type ToWatcher,
  type WatchAsk,
  type WatchSeat,
} from '@mes/shared';

/*
 * The raid server (docs/coop.md C14): one Durable Object per raid, a thin adapter round the
 * shared RaidLoop. It has no public route. The API signs a player in, reads their gear and
 * quests from the database, admits them here (admit, over RPC), then forwards their
 * sockets with their account in X-Mes-Account. Each player opens two sockets: every tick
 * goes out on both, and their inputs come in on either.
 *
 * A watcher (Phase 7) comes the same way with X-Mes-Watch beside the account: one socket,
 * sent the messages of the player they watch as that player gets them, and nothing of
 * their own but which player that is. Who may watch whom is shared net/watch.ts.
 */

/** The API's way in for results (packages/server worker.ts RaidResults). */
interface ResultsApi {
  end(
    account: string,
    raid: string,
    end: unknown,
  ): Promise<{ error: string; message?: string } | null>;
  /** A part of the raid's recording (RaidResults.recording): null once kept, or why not. */
  recording(
    room: string,
    seg: number,
    seq: number,
    data: Uint8Array,
  ): Promise<{ error: string } | null>;
}

/** A stored part of a recording not yet with the API: `rec:<seg>:<seq>`. */
const REC = 'rec:';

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
  /** The room's name, as the API knows it (raids.room): what its recording is kept under. */
  room?: string;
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
/** The biggest message a watcher may send (bytes): only whom to watch. */
const MOST_IN_WATCHING = 64;
/**
 * The most watchers from outside a player's group on that player at once: each is another
 * send a tick. Their own group's dead aren't counted; a party is small.
 */
const MOST_WATCHING = 2;

/** The most a player's word of their screens may be (bytes), and how many are taken a tick. */
const MOST_IN_UI = 256;
const UI_PER_TICK = 4;

/** One watcher's socket: who they are, and whose view they're sent. */
interface Watcher extends WatchSeat {
  ws: WebSocket;
  account: string;
  /** The last `watching` sent, to send it again only when it changes. */
  told: string;
}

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
/**
 * Ticks that throw in a row before the raid is ended as our fault (C27): about a third of
 * a second. One that throws is a sim bug that most likely throws again every tick; without
 * this the raid froze for everyone with no results, and its alarm kept it awake for good.
 */
const MOST_FAILED = 10;
/** How soon a result the API didn't take (unreachable, or a clash) is sent again (ms). */
const RETRY_MS = 2_000;
/**
 * How many times in a row the recording may fail to reach the API before what's stored of
 * it is dropped: unlike a result, it's never worth holding a room open for.
 */
const MOST_REC_TRIES = 20;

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
  /** Which link those are (net/link-id.ts), as they named it. */
  private readonly links = new Map<string, string>();
  /** Those watching a player here (Phase 7). */
  private readonly watchers = new Set<Watcher>();
  /** Each player's screens as they last said (net/raid-ui.ts), as sent on to watchers. */
  private readonly ui = new Map<string, string>();
  /** How many of those each has sent this tick. */
  private readonly uiTaken = new Map<string, number>();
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
  /** Asked to deliver while delivering: once more after. */
  private deliverAgain = false;
  /**
   * The raid's recording (docs/features/replays.md): what reaches the loop, stored in parts
   * with each checkpoint, so it never runs past what a reset keeps, and handed to the API.
   */
  private rec: Recorder | null = null;
  /** Which recording of this room this is: one more each time the raid is carried on. */
  private recSeg = 0;
  /** Its next part. Part 0 is the head, written with the first. */
  private recSeq = 0;
  private recHead = '';
  /** Parts may be stored that the API hasn't got. True after a reset: delivering finds out. */
  private recPending = true;
  /** Sends of the recording that failed, in a row (MOST_REC_TRIES). */
  private recTries = 0;
  /** Ticks that threw, in a row. */
  private failed = 0;
  /**
   * The fingerprint of the shared game code this Worker was built from (assets/build.txt,
   * scripts/shared-build.mjs), or '' if it has none. A client built from other code is told
   * to reload (C30).
   */
  private build = '';

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Woken after a reset with a raid saved: it carries on from there, its players
    // reconnecting. One that ended stays ended.
    void ctx.blockConcurrencyWhile(async () => {
      const [over, setup, results, recSeg] = await Promise.all([
        ctx.storage.get<boolean>('over'),
        ctx.storage.get<RaidSetup>('setup'),
        ctx.storage.get<Results>('results'),
        ctx.storage.get<number>('recSeg'),
      ]);
      this.recSeg = recSeg ?? 0;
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
    await this.loading;
    // From here, not from before the load: the players hear of the room only once this
    // returns, and one who comes after the start is refused.
    this.joinTimer = setTimeout(() => void this.begin(), JOIN_MS);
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
    this.build = await this.env.ASSETS.fetch('https://assets/build.txt')
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => t.trim())
      .catch(() => '');
    if (!this.build) console.warn('no build.txt among the assets: clients are not checked');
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
        // A checkpoint this code can't carry on from (C29: no step from its version, from
        // newer code, or broken) ends the raid as our fault. Never run wrong, never left
        // hanging. A failure to fetch the assets above is another matter: thrown, and tried
        // again by the next call or the alarm.
        try {
          const stored = text.decode(await unzip(new Response(saved)));
          const checkpoint: RaidCheckpoint = loadCheckpoint(JSON.parse(stored));
          this.loop = RaidLoop.restore(content, map, nav, checkpoint);
          // Before anything else reaches the loop. The start is the checkpoint as stored.
          this.record(
            this.loop,
            setup,
            // The head holds the checkpoint's text; the recorder needs none of it.
            { how: 'restore', checkpoint: null },
            `{"how":"restore","checkpoint":${stored}}`,
          );
        } catch (err) {
          await this.resumeFailed(setup, err);
          return;
        }
        // Results made after that checkpoint stand: those players stay out.
        for (const account of Object.keys(this.results)) this.loop.settled(account);
        // At once: the players' grace runs whether or not they come back.
        this.tickOn();
        return;
      }
    }
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    this.loop = new RaidLoop(content, map, nav, setup.seconds, seed);
    this.record(this.loop, setup, { how: 'begin', seed, seconds: setup.seconds });
    for (const j of this.waiting.splice(0)) this.loop.join(j);
  }

  /**
   * Records the loop from here, as a new recording of this room. `text` is the start as
   * JSON, where it's a checkpoint: its own stored text, not parsed and written out again.
   * Nothing is stored until the next checkpoint: a reset before it starts this one over.
   */
  private record(
    loop: RaidLoop,
    setup: RaidSetup,
    start: RecordingStart,
    text = JSON.stringify(start),
  ): void {
    this.rec = new Recorder(start);
    loop.recordTo(this.rec);
    this.recSeq = 0;
    this.recHead = `{"v":${RECORDING_VERSION},"build":${JSON.stringify(this.build)},"map":${JSON.stringify(setup.map)},"start":${text}}`;
  }

  /**
   * The recording's parts made since the last were taken (the head first, once), as text by
   * storage key. Taken in the same breath as the checkpoint they're stored with.
   */
  private recParts(): Record<string, string> {
    const parts: Record<string, string> = {};
    if (!this.rec) return parts;
    const ops = this.rec.take();
    if (this.recSeq === 0) {
      parts[`${REC}${this.recSeg}:0`] = this.recHead;
      this.recHead = '';
      this.recSeq = 1;
    }
    if (ops.length) parts[`${REC}${this.recSeg}:${this.recSeq++}`] = JSON.stringify(ops);
    return parts;
  }

  /** Those parts gzipped, with which recording the next one will be, to store in one write. */
  private async recStored(parts: Record<string, string>): Promise<Record<string, unknown>> {
    const put: Record<string, unknown> = {};
    for (const [key, text] of Object.entries(parts)) put[key] = await gzip(text);
    if (Object.keys(put).length) {
      put.recSeg = this.recSeg + 1;
      this.recPending = true;
    }
    return put;
  }

  /**
   * Hands the API each stored part of the recording, dropping it once kept, or refused for
   * good (logged: a recording is never worth holding a room open for). False if any is
   * still to send.
   */
  private async deliverRecording(): Promise<boolean> {
    const room = this.setup?.room ?? this.ctx.id.toString();
    for (;;) {
      const parts = await this.ctx.storage.list<Uint8Array>({ prefix: REC, limit: 16 });
      if (!parts.size) {
        this.recPending = false;
        return true;
      }
      for (const [key, data] of parts) {
        const [seg, seq] = key.slice(REC.length).split(':').map(Number);
        try {
          const refused = await this.env.API.recording(room, seg!, seq!, data);
          if (refused) console.error(`recording part ${key} of ${room} refused: ${refused.error}`);
        } catch (err) {
          console.warn(`recording part ${key} of ${room} not sent: ${String(err)}`);
          if (++this.recTries < MOST_REC_TRIES) return false;
          // Given up on: recording stops, and what's stored of it goes.
          console.error(`recording of ${room} dropped: the API hasn't taken it`);
          this.rec = null;
          this.loop?.recordTo(null);
          // A delete takes so many keys at a time.
          for (;;) {
            const some = await this.ctx.storage.list({ prefix: REC, limit: 100 });
            if (!some.size) break;
            await this.ctx.storage.delete([...some.keys()]);
          }
          this.recPending = false;
          return true;
        }
        this.recTries = 0;
        await this.ctx.storage.delete(key);
      }
    }
  }

  /**
   * The raid can't be carried on from its checkpoint: ended as our fault (C27's rule), a
   * result for each player whose raid hadn't ended, from the list kept apart from the
   * checkpoint (`raids`), and nothing kept but those results until the API has them.
   */
  private async resumeFailed(setup: RaidSetup, err: unknown): Promise<void> {
    console.error(
      `raid ${setup.raid} (${this.ctx.id.toString()}) can't resume; ended as a raid server fault: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`,
    );
    const raids = (await this.ctx.storage.get<Record<string, string>>('raids')) ?? {};
    for (const [account, raid] of Object.entries(raids))
      if (!this.results[account])
        this.results[account] = faultResult(account, raid, 0, "Raid server couldn't resume");
    this.over = true;
    this.loop = null;
    await this.ctx.storage.put('results', this.results);
    // Over first, so the setup can stay (it names the room the recording is kept under)
    // without a reset here starting the raid afresh.
    await this.ctx.storage.put('over', true);
    await this.ctx.storage.delete(['raid', 'raids']);
    await this.ctx.storage.setAlarm(Date.now() + RETRY_MS);
    void this.deliver();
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
    // Built from other shared code than this Worker (C30): told to reload, which brings
    // the new client back into this room as after any dropped connection. The API leaves
    // the header out on the dev server, where the two are rebuilt as they change.
    const theirs = req.headers.get('X-Mes-Build');
    if (theirs !== null && this.build && theirs !== this.build) {
      server.send(JSON.stringify({ t: 'over', why: 'reload' } satisfies ToPlayer));
      server.close(1000, 'reload');
      return new Response(null, { status: 101, webSocket: client });
    }
    const watch = req.headers.get('X-Mes-Watch');
    if (watch !== null) {
      this.seatWatcher(server, account, watch);
      return new Response(null, { status: 101, webSocket: client });
    }
    const link = (new URL(req.url).searchParams.get('link') ?? '').slice(0, 40);
    if (this.sockets.has(account)) {
      const order = linkOrder(this.links.get(account) ?? '', link);
      if (order === 'older') {
        server.close(1000, 'moved');
        return new Response(null, { status: 101, webSocket: client });
      }
      // Dialed again, or the page loaded again, before the old pair was known to be dead:
      // let go of, so the new one gets a whole view below rather than patches to a copy
      // that missed some. One still alive (another window) is told, and stops dialing.
      if (order === 'newer') this.close(account, 'moved');
    }
    this.links.set(account, link);
    const mine = this.sockets.get(account) ?? [];
    mine.push(server);
    this.sockets.set(account, mine);
    // Their first socket: a whole view if the raid is running (they came late, or back).
    const welcome = this.loop.connection(account, true);
    if (welcome) {
      server.send(JSON.stringify(welcome));
      // Back after a drop: those watching them start again from where the player does.
      this.restartWatchers(account);
    } else if (this.loop.phase === 'running' && this.loop.out(account)) {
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
      if (!m || typeof m !== 'object') return;
      if (m.t === 'ui') this.takeUi(account, m.ui, data.length);
      else this.loop?.receive(account, m);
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

  /**
   * A watcher's socket (Phase 7), already accepted so a refusal can say why: seated on one
   * player's view, or told why not and closed. It never touches the raid: nothing it sends
   * reaches the loop.
   */
  private seatWatcher(ws: WebSocket, account: string, raw: string): void {
    const refuse = (why: string): void => {
      ws.send(JSON.stringify({ t: 'over', why } satisfies ToWatcher));
      ws.close(1000, why);
    };
    const loop = this.loop!;
    const members = this.setup!.members;
    let ask: WatchAsk;
    try {
      const a = JSON.parse(raw) as { target?: unknown; party?: unknown };
      const party = Array.isArray(a.party) ? a.party.filter((x) => typeof x === 'string') : [];
      ask = { watcher: account, party, target: typeof a.target === 'string' ? a.target : null };
    } catch {
      return refuse('not-there');
    }
    if (loop.phase !== 'running') return refuse('not-started');
    const out = (a: string): boolean => loop.out(a);
    const seat = watchSeat(members, out, ask);
    if (typeof seat === 'string') return refuse(seat);
    if (!seat.mate) {
      let n = 0;
      for (const w of this.watchers) if (!w.mate && w.target === seat.target) n++;
      if (n >= MOST_WATCHING) return refuse('full');
    }
    // One seat an account: a second socket takes the place of the first.
    for (const w of [...this.watchers]) if (w.account === account) this.dropWatcher(w, 'moved');
    const w: Watcher = { ...seat, ws, account, told: '' };
    this.watchers.add(w);
    this.point(w, seat.target);
    ws.addEventListener('message', (ev) => {
      const data = ev.data;
      if (typeof data !== 'string' || data.length > MOST_IN_WATCHING || !this.loop) return;
      let m: FromWatcher;
      try {
        m = JSON.parse(data) as FromWatcher;
      } catch {
        return;
      }
      if (!m || m.t !== 'watch' || typeof m.who !== 'number') return;
      const to = this.loop.accountOf(m.who);
      if (to && to !== w.target && maySwap(members, (a) => !!this.loop?.out(a), w, to))
        this.point(w, to);
    });
    const gone = (): void => void this.watchers.delete(w);
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
  }

  /**
   * A player's word of which screens they have open: checked, kept, and passed to those
   * watching them. It goes nowhere else, and they're never told whether anyone watches.
   */
  private takeUi(account: string, raw: unknown, size: number): void {
    const n = this.uiTaken.get(account) ?? 0;
    if (size > MOST_IN_UI || n >= UI_PER_TICK) return;
    this.uiTaken.set(account, n + 1);
    const ui = cleanUi(raw);
    if (!ui) return;
    const text = JSON.stringify({ t: 'ui', ui } satisfies ToWatcher);
    if (this.ui.get(account) === text) return;
    this.ui.set(account, text);
    this.rec?.ui(account, ui);
    for (const w of this.watchers) if (w.target === account) this.sendText(w, text);
  }

  private sendText(w: Watcher, text: string): void {
    try {
      w.ws.send(text);
    } catch {
      // Closing: its close event tidies up.
    }
  }

  private toWatcher(w: Watcher, m: ToWatcher): void {
    try {
      w.ws.send(JSON.stringify(m));
    } catch {
      // Closing: its close event tidies up.
    }
  }

  /** Tells a watcher whose view they get and whom they may change to, if that's news. */
  private tell(w: Watcher): void {
    const loop = this.loop!;
    const who = loop.characterOf(w.target);
    if (who === null) return;
    const group = this.setup!.members[w.target]!;
    const can = w.mate
      ? watchable(this.setup!.members, (a) => loop.out(a), group)
          .map((a) => loop.characterOf(a))
          .filter((id) => id !== null)
      : [];
    const told = `${who}:${can.join(',')}`;
    if (told === w.told) return;
    w.told = told;
    this.toWatcher(w, { t: 'watching', who, can });
  }

  /** Puts a watcher on a player's view: who it is, then that player's copy as it stands. */
  private point(w: Watcher, target: string): void {
    w.target = target;
    this.tell(w);
    // None while the player's own sockets are gone: it comes when they're back.
    const welcome = this.loop!.watch(target);
    if (welcome) this.toWatcher(w, welcome);
    // Their screens as they stand; none said yet is none open.
    this.sendText(
      w,
      this.ui.get(target) ?? JSON.stringify({ t: 'ui', ui: NO_UI } satisfies ToWatcher),
    );
  }

  /** A player got a whole new view (back after a drop): so do those watching them. */
  private restartWatchers(account: string): void {
    for (const w of this.watchers) if (w.target === account) this.point(w, account);
  }

  private dropWatcher(w: Watcher, why: string): void {
    this.watchers.delete(w);
    this.toWatcher(w, { t: 'over', why });
    try {
      w.ws.close(1000, why);
    } catch {
      // Closed already.
    }
  }

  /**
   * After a tick: a watcher whose player is out moves to the next of their own group still
   * in, or is told how it ended and dropped; the rest hear if whom they may watch changed.
   */
  private afterTick(loop: RaidLoop): void {
    const members = this.setup!.members;
    const out = (a: string): boolean => loop.out(a);
    for (const w of [...this.watchers]) {
      if (!loop.out(w.target)) {
        if (w.mate) this.tell(w);
        continue;
      }
      const next = w.mate ? watchable(members, out, members[w.target]!)[0] : undefined;
      if (next === undefined) this.dropWatcher(w, loop.ending(w.target));
      else this.point(w, next);
    }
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
    // Whose raid is whose, apart from the checkpoint: to end it for them if that can't resume.
    await this.ctx.storage.put('raids', loop.raidIds);
    this.tickOn();
  }

  /**
   * The alarm: woken after a reset (the constructor resumes), or still running, or with
   * results the API hasn't taken: again later.
   */
  override async alarm(): Promise<void> {
    await this.loading;
    await this.deliver();
    if ((this.loop && !this.over) || this.undelivered || this.recPending)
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
   * raid ended another way (abandoned), or a result the API found wrong, which it settles
   * as our fault and keeps for the board itself (raids.ts): logged and done with here. Unreachable, or a
   * clash, it's sent again soon, and by the alarm after a reset.
   */
  private async deliver(): Promise<void> {
    if (this.delivering) {
      this.deliverAgain = true;
      return;
    }
    this.delivering = true;
    this.deliverAgain = false;
    let again = false;
    /** Sent this run: a result made while one was being sent is sent in the same run. */
    const tried = new Set<string>();
    try {
      for (;;) {
        const next = Object.entries(this.results).find(([a, r]) => r !== true && !tried.has(a));
        if (!next) break;
        const [account, r] = next as [string, RaidResultOut];
        tried.add(account);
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
      // After the results, which matter more.
      if (this.recPending && !(await this.deliverRecording())) again = true;
    } finally {
      this.delivering = false;
    }
    if (this.deliverAgain) void this.deliver();
    else if (again) setTimeout(() => void this.deliver(), RETRY_MS);
    else if (this.over && !this.undelivered && !this.recPending) {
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
      // The checkpoint and the recording up to it, read together and stored in one write.
      const state = JSON.stringify(this.loop.checkpoint());
      const parts = this.recParts();
      await this.ctx.storage.put({ raid: await gzip(state), ...(await this.recStored(parts)) });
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
    for (let i = 0; i < n && this.loop; i++) {
      try {
        this.tick();
        this.failed = 0;
      } catch (err) {
        // The tick is counted as run (tick() counts first), so the raid's clock keeps time.
        this.tickFailed(err);
        break;
      }
    }
    if (owed > MOST_PER_CALLBACK) this.ticks += owed - MOST_PER_CALLBACK;
  }

  /**
   * A tick threw (C27). The first of a run is reported with the raid and where it was; if
   * they keep coming the raid is ended on purpose: everyone still in gets their gear as it
   * went in (RaidLoop.fail), is told why, and the raid stops as any other does.
   */
  private tickFailed(err: unknown): void {
    const loop = this.loop;
    if (!loop) return;
    const where = `raid ${this.setup?.raid} (${this.ctx.id.toString()}) tick ${loop.sim.tick}`;
    if (++this.failed === 1)
      console.error(
        `${where}: a tick threw: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`,
      );
    if (this.failed < MOST_FAILED) return;
    console.error(`${where}: ${this.failed} ticks threw in a row; ended as a raid server fault`);
    loop.fail('Raid server fault');
    this.keep(loop.takeResults());
    for (const account of [...this.sockets.keys()]) this.close(account, 'fault');
    this.stopIfEmpty();
  }

  private tick(): void {
    const loop = this.loop;
    if (!loop) return;
    this.ticks++;
    this.uiTaken.clear();
    for (const [account, t] of loop.tick()) {
      const text = this.send(account, t);
      // The very message the player got, to those watching them.
      for (const w of this.watchers)
        if (w.target === account)
          try {
            w.ws.send(text);
          } catch {
            // Closing: its close event tidies up.
          }
    }
    const made = loop.takeResults();
    if (made.length) this.keep(made);
    if (loop.sim.tick % CHECKPOINT_TICKS === 0) void this.save();
    for (const account of this.sockets.keys())
      // Out of the raid (dead, extracted, or out of time): after the tick that showed it,
      // nothing more to see.
      if (loop.out(account)) {
        this.ui.delete(account);
        this.close(account, 'out');
      }
    if (this.watchers.size) this.afterTick(loop);
    this.stopIfEmpty();
  }

  /** Sends a player a message on each of their sockets; returns it as sent. */
  private send(account: string, m: ToPlayer): string {
    const text = JSON.stringify(m);
    for (const ws of this.sockets.get(account) ?? [])
      try {
        ws.send(text);
      } catch {
        // Closing: its close event tidies up.
      }
    return text;
  }

  private close(account: string, why: string): void {
    this.send(account, { t: 'over', why });
    for (const ws of this.sockets.get(account) ?? [])
      try {
        ws.close(1000, why);
      } catch {
        // Closed already.
      }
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
    for (const w of [...this.watchers]) this.dropWatcher(w, 'raid over');
    if (loop.missed.length) console.warn(`missed touches: ${loop.missed.join(', ')}`);
    console.log(`raid ${this.setup?.raid} stopped at tick ${loop.sim.tick}`);
    this.over = true;
    this.loop = null;
    // The recording's last part: what ran since the last checkpoint did happen, now.
    const parts = this.recParts();
    this.rec = null;
    // Nothing kept but that it ended, so a late player or a reset can't start it again.
    // Results and recording parts not yet taken by the API are kept, and the alarm with
    // them, until they are: delivering clears the rest once they're gone.
    void this.recStored(parts)
      .then((put) => this.ctx.storage.put({ ...put, over: true }))
      // The setup stays while parts do: it names the room they're kept under.
      .then(() => this.ctx.storage.delete(['raid']))
      .then(() => this.deliver());
    return true;
  }
}
