// Spike: one raid in a Durable Object at 30 Hz, two players over WebSockets.
// The Worker routes /raid/<room>?p=<0|1>&secs=<n> to the room's object; everything else is assets.
// Clocks in Workers stand still while code runs and move on at I/O (timers count), so compute is
// measured between timer callbacks: a batch bench at the start, and lateness during play.
import { DurableObject } from 'cloudflare:workers';
import { MODE, botInput, fighting, setupRaid, tick, type Raid } from './raid';

interface Env {
  ASSETS: Fetcher;
  RAID: DurableObjectNamespace<RaidRoom>;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const m = /^\/raid\/([\w-]+)$/.exec(url.pathname);
    if (m) return env.RAID.get(env.RAID.idFromName(m[1])).fetch(req);
    // A plain Worker's WebSocket (no Durable Object) that echoes: a second path to compare.
    if (url.pathname === '/echo' && req.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair();
      pair[1].accept();
      pair[1].addEventListener('message', (ev) => pair[1].send(ev.data as string));
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    return new Response('not found', { status: 404 });
  },
};

const TICK_MS = 1000 / 30;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class RaidRoom extends DurableObject<Env> {
  raid: Raid | null = null;
  instance = crypto.randomUUID().slice(0, 8);
  born = Date.now();
  loading: Promise<void> | null = null;
  sockets: (WebSocket | null)[] = [null, null];
  /** Every open socket of each player (two-socket test: a player may have two). */
  links: WebSocket[][] = [[], []];
  /** Inbound inputs per player: the newest seq, when it came, and the worst wait for a new one. */
  inbound = [0, 1].map(() => ({ q: -1, at: 0, maxGap: 0, over1s: 0, dupes: 0, sock: [] as { at: number; maxGap: number }[] }));
  log: string[] = [];
  setup: Record<string, number> = {};
  bench: number[] = [];
  start = 0;
  done = 0;
  endAt = 0;
  // Per 5 s window.
  win = { late: 0, maxLate: 0, over50: 0, callbacks: 0, bytes: 0, inMsgs: 0, fightMax: 0 };
  totalIn = 0;
  totalBytes = 0;

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('ws only', { status: 426 });
    const url = new URL(req.url);
    const p = Number(url.searchParams.get('p') ?? 0);
    const secs = Number(url.searchParams.get('secs') ?? 60);
    const map = url.searchParams.get('map') ?? 'calder';
    const every = Number(url.searchParams.get('every') ?? 0);
    if (every && !this.loading) { MODE.shared = true; MODE.every = every; }
    if (url.searchParams.get('idle') && !this.loading) this.idle = true;
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    server.accept(); // not the hibernation API: the object stays awake while a socket is open
    this.sockets[p] = server;
    this.links[p].push(server);
    const si = this.inbound[p].sock.push({ at: 0, maxGap: 0 }) - 1;
    server.addEventListener('message', (ev) => {
      this.win.inMsgs++;
      this.totalIn++;
      const msg = JSON.parse(String(ev.data));
      if (msg.t === 'in' && typeof msg.q === 'number') {
        const now = Date.now();
        const ib = this.inbound[p];
        const sk = ib.sock[si];
        if (sk.at) sk.maxGap = Math.max(sk.maxGap, now - sk.at);
        sk.at = now;
        if (msg.q > ib.q) {
          if (ib.at) {
            const gap = now - ib.at;
            ib.maxGap = Math.max(ib.maxGap, gap);
            if (gap > 1000) ib.over1s++;
          }
          ib.q = msg.q;
          ib.at = now;
        } else ib.dupes++;
      }
      if (msg.t === 'ping') server.send(JSON.stringify({ t: 'pong', at: msg.at }));
    });
    server.addEventListener('close', (ev) => {
      console.log(`socket p${p} closed ${(ev as CloseEvent).code} at tick ${this.done}`);
      if (this.sockets[p] === server) this.sockets[p] = null;
      this.links[p] = this.links[p].filter((w) => w !== server);
    });
    if (!this.loading) this.loading = this.load(map, secs, req.url);
    this.loading.then(
      () => server.send(JSON.stringify({ t: 'ready', instance: this.instance, ageS: (Date.now() - this.born) / 1000, done: this.done, enemies: this.raid?.enemies })),
      (err) => server.send(JSON.stringify({ t: 'error', where: 'load', err: String(err?.stack ?? err) })),
    );
    return new Response(null, { status: 101, webSocket: client });
  }

  async load(map: string, secs: number, base: string): Promise<void> {
    const get = async (name: string) => {
      const res = await this.env.ASSETS.fetch(new URL(`/${name}`, base));
      if (!res.ok || !res.body) throw new Error(`asset ${name}: ${res.status}`);
      return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    };
    const t0 = Date.now();
    const [c, mp, nv] = await Promise.all([get('content.dat'), get(`${map}-map.dat`), get(`${map}-nav.dat`)]);
    const t1 = Date.now();
    const dec = new TextDecoder();
    const content = JSON.parse(dec.decode(c));
    const mapJson = JSON.parse(dec.decode(mp));
    await wait(0);
    const t2 = Date.now();
    this.raid = setupRaid(content, mapJson, nv, 2);
    await wait(0);
    const t3 = Date.now();
    this.setup = { fetchMs: t1 - t0, parseMs: t2 - t1, setupMs: t3 - t2 };
    // Bench: batches of 30 ticks back to back, each batch its own timer callback.
    for (let b = 0; b < 4; b++) {
      const a = Date.now();
      for (let i = 0; i < 30; i++) this.step();
      await wait(0);
      this.bench.push((Date.now() - a) / 30);
    }
    this.start = Date.now();
    this.endTicks = secs * 30;
    this.loop();
  }

  idle = false;

  step(): void {
    const r = this.raid!;
    if (this.idle) {
      // Control: no sim, the same 15 Hz of ~2 kB messages.
      if (this.done % 2) return;
      for (const l of this.links) for (const ws of l) ws.send(`{"t":"tick","n":${this.done},"s":${Date.now()},"pad":"${'x'.repeat(2000)}"}`);
      return;
    }
    const hunt = r.sim.tick > 30 * 10;
    const inputs: Record<number, any> = {};
    for (const c of r.players) inputs[c.id] = botInput(r, c, hunt);
    const sizes = tick(r, inputs);
    // Each player's patch goes to its socket (rebuilt here so the bytes are real).
    for (let i = 0; i < 2; i++) {
      const ws = this.sockets[i];
      if (!ws || !sizes[i]) continue;
      const msg = `{"t":"tick","n":${r.sim.tick},"pad":"${'x'.repeat(Math.max(0, sizes[i] - 30))}"}`;
      ws.send(msg);
      this.win.bytes += msg.length;
      this.totalBytes += msg.length;
    }
    this.win.fightMax = Math.max(this.win.fightMax, fighting(r));
  }

  timer: ReturnType<typeof setInterval> | null = null;

  /** One tick a timer callback; the runtime's timer keeps real time, the clock in here doesn't. */
  loop = (): void => {
    this.timer = setInterval(() => {
      // No one connected for 5 s: stop, so an abandoned room doesn't keep burning CPU.
      if (this.links.some((l) => l.length)) this.empty = 0;
      else if (++this.empty > 150) {
        clearInterval(this.timer!);
        console.log(`room abandoned at tick ${this.done}`);
        return;
      }
      this.step();
      this.done++;
      if (this.done % 1800 === 0) console.log(`tick ${this.done}`);
      if (this.done % 150 === 0) this.report(Date.now());
      if (this.done >= this.endTicks) {
        clearInterval(this.timer!);
        this.report(Date.now(), true);
        for (const l of this.links) for (const ws of l) ws.close(1000, 'raid over');
      }
    }, TICK_MS);
  };
  endTicks = 0;
  empty = 0;

  report(now: number, final = false): void {
    const r = this.raid!;
    const msg = JSON.stringify({
      t: final ? 'final' : 'stats',
      wallS: +((now - this.start) / 1000).toFixed(1),
      ticks: this.done,
      alive: r.sim.entities.filter((e) => e.ai && !e.health.dead).length,
      ...this.win,
      totalIn: this.totalIn,
      totalMB: +(this.totalBytes / 1e6).toFixed(1),
      ...(final ? { inbound: this.inbound } : {}),
    });
    for (const l of this.links) for (const ws of l) ws.send(msg);
    this.win = { late: 0, maxLate: 0, over50: 0, callbacks: 0, bytes: 0, inMsgs: 0, fightMax: 0 };
  }
}
