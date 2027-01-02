import { DurableObject } from 'cloudflare:workers';
import { SOCIAL, matchQueue, type FromQueue, type ToQueue, type Waiting } from '@mes/shared';
import type { Env, RaidSetup } from './index';

/*
 * Matchmaking (docs/coop.md C18): one object per region and raid, which players wait in
 * until a raid starts. The API signs a player in and forwards their socket here with who
 * they are and their group (X-Mes-Account, X-Mes-Group, X-Mes-Size); what raid and where
 * comes in X-Mes-Queue. Sockets are hibernated (acceptWebSocket): a queue with players
 * waiting costs nothing between messages, and its alarm wakes it when a raid is due.
 *
 * Making a match: a room of its own (match:<id>) in the queue's region, told who's coming
 * (RaidRoom.prepare), then each player is sent the room and their queue socket is closed.
 *
 * Leaving takes the whole group out: its other sockets are told and closed, and a member
 * whose menu was slower to see the party's start is turned back when they come. A socket
 * that only drops (a reload, a lost connection) takes no one with it.
 */

/** What the API tells the queue about the raid its players wait for. */
export interface QueueSetup {
  raid: string;
  map: string;
  seconds: number;
  /** The map's player spawns: the most groups in a raid. */
  spawns: number;
  /** Where its raids' rooms are made, or null for anywhere. */
  hint: DurableObjectLocationHint | null;
  /** How long the first player waits before a raid starts (ms); set on the dev server only. */
  waitMs?: number;
}

/** Kept on each socket across hibernation. */
interface Seat {
  account: string;
  group: string;
  size: number;
  since: number;
}

/** Groups called off by a member leaving, and when (ms), kept while the party's start is still on offer. */
type CalledOff = Record<string, number>;

/** How soon a run that failed is tried again (ms). */
const RETRY_MS = 5_000;

export class RaidQueue extends DurableObject<Env> {
  /** One match at a time: a run in progress, which a new one waits for. */
  private running: Promise<void> = Promise.resolve();

  override async fetch(req: Request): Promise<Response> {
    const account = req.headers.get('X-Mes-Account');
    const group = req.headers.get('X-Mes-Group');
    const size = Number(req.headers.get('X-Mes-Size'));
    const setup = req.headers.get('X-Mes-Queue');
    if (req.headers.get('Upgrade') !== 'websocket' || !account || !group || !setup || !(size >= 1))
      return new Response('websocket only', { status: 426 });
    await this.ctx.storage.put('setup', JSON.parse(setup) as QueueSetup);
    // A second socket for the same player (a reload) replaces the first.
    for (const ws of this.ctx.getWebSockets(account)) ws.close(1000, 'replaced');
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server, [account]);
    server.serializeAttachment({ account, group, size, since: Date.now() } satisfies Seat);
    const calledOff = await this.ctx.storage.get<CalledOff>('calledOff');
    if (calledOff?.[group]) this.callOff(server);
    else await this.run();
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    if (typeof data !== 'string' || data.length > 100) return;
    let m: ToQueue;
    try {
      m = JSON.parse(data) as ToQueue;
    } catch {
      return;
    }
    if (m?.t === 'leave') await this.leave(ws);
    else await this.run();
  }

  /**
   * Takes a player's whole group out. After any match being made, never during one: a match
   * that came first stands, and its players' sockets are closed by then.
   */
  private leave(ws: WebSocket): Promise<void> {
    this.running = this.running
      .then(async () => {
        const seat = ws.deserializeAttachment() as Seat | null;
        if (!seat || ws.readyState !== WebSocket.OPEN) return;
        if (seat.size > 1) {
          const now = Date.now();
          const before = (await this.ctx.storage.get<CalledOff>('calledOff')) ?? {};
          const kept = Object.entries(before).filter(([, at]) => now - at < SOCIAL.startMs);
          await this.ctx.storage.put('calledOff', {
            ...Object.fromEntries(kept),
            [seat.group]: now,
          } satisfies CalledOff);
        }
        for (const other of this.ctx.getWebSockets()) {
          if (other === ws || other.readyState !== WebSocket.OPEN) continue;
          const s = other.deserializeAttachment() as Seat | null;
          if (s?.group === seat.group && s.account !== seat.account) this.callOff(other);
        }
        ws.close(1000, 'left');
      })
      .catch((err: unknown) => console.error('leaving the queue failed', err));
    return this.run();
  }

  /** Sends to a socket, if it's still open: one that's gone must not stop the others hearing. */
  private tell(ws: WebSocket, m: FromQueue): void {
    try {
      ws.send(JSON.stringify(m));
    } catch {
      // Gone: its close event runs the queue again.
    }
  }

  /** Tells a player their party has left the queue, and closes their socket. */
  private callOff(ws: WebSocket): void {
    this.tell(ws, { t: 'called-off' });
    ws.close(1000, 'called off');
  }

  override async webSocketClose(): Promise<void> {
    await this.run();
  }

  override async webSocketError(): Promise<void> {
    await this.run();
  }

  override async alarm(): Promise<void> {
    await this.run();
  }

  /** Matches whoever can go, tells the rest how many wait, and sets the alarm for the next. */
  private run(): Promise<void> {
    this.running = this.running
      .then(() => this.match())
      .catch(async (err: unknown) => {
        console.error('queue run failed', err);
        // A match that couldn't be made (its room wouldn't load) left no alarm set, and
        // those waiting waited for the next player to come: tried again shortly instead.
        await this.ctx.storage.setAlarm(Date.now() + RETRY_MS).catch(() => {});
      });
    return this.running;
  }

  private async match(): Promise<void> {
    const setup = await this.ctx.storage.get<QueueSetup>('setup');
    const open = this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN);
    const seats = new Map<WebSocket, Seat>();
    const groups = new Map<string, Waiting>();
    for (const ws of open) {
      const s = ws.deserializeAttachment() as Seat | null;
      if (!s) continue;
      seats.set(ws, s);
      const g = groups.get(s.group);
      if (g) {
        g.accounts.push(s.account);
        g.since = Math.min(g.since, s.since);
      } else
        groups.set(s.group, {
          group: s.group,
          accounts: [s.account],
          size: s.size,
          since: s.since,
        });
    }
    if (!setup || !groups.size) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const { matches, next } = matchQueue(
      [...groups.values()],
      setup.spawns,
      Date.now(),
      setup.waitMs,
    );
    for (const match of matches) {
      const members: Record<string, string> = {};
      for (const w of match) for (const a of w.accounts) members[a] = w.group;
      const count = Object.keys(members).length;
      const room = `match:${crypto.randomUUID()}`;
      const stub = this.env.RAID.get(
        this.env.RAID.idFromName(room),
        setup.hint ? { locationHint: setup.hint } : {},
      );
      const raid: RaidSetup = {
        raid: setup.raid,
        map: setup.map,
        seconds: setup.seconds,
        expected: count,
        members,
        room,
      };
      await stub.prepare(raid);
      console.log(`queue ${setup.raid}: a raid of ${count} in ${match.length} groups`);
      const told: FromQueue = { t: 'match', room };
      for (const [ws, s] of seats) if (members[s.account]) seats.delete(ws);
      // On the sockets open now: making the room took a while, and one may have gone or, its
      // page loaded again, been replaced since.
      for (const a of Object.keys(members))
        for (const ws of this.ctx.getWebSockets(a)) {
          this.tell(ws, told);
          ws.close(1000, 'matched');
        }
    }
    const waiting: FromQueue = { t: 'waiting', players: seats.size };
    for (const ws of seats.keys()) this.tell(ws, waiting);
    if (next !== null) await this.ctx.storage.setAlarm(next);
    else await this.ctx.storage.deleteAlarm();
  }
}
