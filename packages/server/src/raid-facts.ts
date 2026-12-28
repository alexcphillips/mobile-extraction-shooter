/*
 * What a replayed raid tells about its play (docs/features/replays.md → Analytics): where
 * its players went, and its fights. Fed the raid's state after each tick of a replay
 * (scripts/raid-facts.mjs), it reads only what every build's state has (characters' places
 * and health, the tick's events), so today's reading works on an older build's raid. The
 * board's Play page draws what it gives (board-types.ts RaidFacts).
 */
import type { RaidFacts, RaidFight } from './board-types';

/** A character, as far as this reads one. */
export interface FactsCharacter {
  id: number;
  x: number;
  y: number;
  z: number;
  height: number;
  health: { dead: boolean };
  ai: { awareness: string; target: number } | null;
  look?: { type: string };
}

/** The tick's events this reads; any other is passed over. */
export type FactsEvent =
  | {
      type: 'shot';
      by: number;
      fromX: number;
      fromY: number;
      fromZ: number;
      toX: number;
      toY: number;
      toZ: number;
      hit: string;
      target: number;
      pellet: number;
    }
  | { type: 'damage'; by: number; target: number; amount: number }
  | { type: 'death'; by: number; target: number }
  | { type: 'other' };

export interface FactsState {
  tick: number;
  entities: FactsCharacter[];
  events: FactsEvent[];
}

interface Part {
  id: number;
  kind: string;
  account: string | null;
  shots: number;
  hits: number;
  dealt: number;
  died: boolean;
}

interface Fight {
  t0: number;
  t1: number;
  parts: Map<number, Part>;
  first: number;
  at: number;
  firstHit: number | null;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  unaware: boolean | null;
}

type Who = (c: FactsCharacter) => Pick<Part, 'id' | 'kind' | 'account'>;

/** The format of what `facts()` gives; a raid read by an older one is read again. */
export const FACTS_VERSION = 1;
/** Movement: the side of a cell (m), and the ticks between looks at where players are. */
export const HEAT_CELL = 4;
const HEAT_EVERY = 15;
/** A fight is over when no one in it has shot or hurt another for this long (ticks). */
const FIGHT_GAP = 10 * 30;
/** A shot that hit no one was at whoever its line passed this close to (m). */
const NEAR_MISS = 2.5;
const TICK_RATE = 30;

/** How far a point is from the segment a to b. */
function fromLine(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = dx * dx + dy * dy + dz * dz;
  const t = len
    ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / len))
    : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t, pz - az - dz * t);
}

export class FactsTaker {
  /** account → cell key → looks that found them there. */
  private readonly heat = new Map<string, Map<string, number>>();
  /** Fights still going, and those over. */
  private open: Fight[] = [];
  private readonly done: Fight[] = [];
  private ticks = 0;
  /** Everyone who played, by account. */
  private readonly players = new Map<string, string>();

  /**
   * After a tick. `sim` is the raid's state, `accountOf` gives a character's account if a
   * player plays it, `nameOf` that account's name.
   */
  tick(
    sim: FactsState,
    accountOf: (id: number) => string | null,
    nameOf: (account: string) => string,
  ): void {
    const tick = sim.tick;
    this.ticks = tick;
    if (tick % HEAT_EVERY === 0)
      for (const c of sim.entities) {
        if (c.ai || c.health.dead) continue;
        const account = accountOf(c.id);
        if (!account) continue;
        if (!this.players.has(account)) this.players.set(account, nameOf(account));
        let cells = this.heat.get(account);
        if (!cells) this.heat.set(account, (cells = new Map()));
        const key = `${Math.floor(c.x / HEAT_CELL)},${Math.floor(c.z / HEAT_CELL)},${Math.round(c.y)}`;
        cells.set(key, (cells.get(key) ?? 0) + 1);
      }
    if (sim.events.length) {
      const by = new Map(sim.entities.map((c) => [c.id, c]));
      const who: Who = (c) => {
        const account = c.ai ? null : accountOf(c.id);
        if (account && !this.players.has(account)) this.players.set(account, nameOf(account));
        return { id: c.id, kind: c.ai ? (c.look?.type ?? 'enemy') : 'player', account };
      };
      for (const e of sim.events) {
        if (e.type === 'shot' && !e.pellet) {
          const a = by.get(e.by);
          if (!a) continue;
          let b = e.hit === 'character' ? by.get(e.target) : undefined;
          if (!b) {
            // A miss: at whoever the shot passed closest to, if it passed close.
            let best = NEAR_MISS;
            for (const c of sim.entities) {
              if (c === a || c.health.dead) continue;
              const d = fromLine(
                c.x,
                c.y + c.height / 2,
                c.z,
                e.fromX,
                e.fromY,
                e.fromZ,
                e.toX,
                e.toY,
                e.toZ,
              );
              if (d < best) {
                best = d;
                b = c;
              }
            }
          }
          if (!b || b === a) continue;
          const f = this.fight(tick, a, b, who);
          f.parts.get(a.id)!.shots++;
          if (e.hit === 'character') f.parts.get(a.id)!.hits++;
        } else if (e.type === 'damage' && e.by && e.by !== e.target) {
          const a = by.get(e.by);
          const b = by.get(e.target);
          if (!a || !b) continue;
          const f = this.fight(tick, a, b, who);
          f.parts.get(a.id)!.dealt += e.amount;
          f.firstHit ??= a.id;
        } else if (e.type === 'death') {
          const f = this.open.find((x) => x.parts.has(e.target));
          if (!f) continue;
          f.parts.get(e.target)!.died = true;
          f.t1 = tick;
        }
      }
    }
    if (this.open.length && tick % TICK_RATE === 0) {
      const still: Fight[] = [];
      for (const f of this.open) (tick - f.t1 > FIGHT_GAP ? this.done : still).push(f);
      this.open = still;
    }
  }

  /** The fight `a` going at `b` belongs to: one either is in, the two joined if each is in one, or a new one. */
  private fight(tick: number, a: FactsCharacter, b: FactsCharacter, who: Who): Fight {
    const fa = this.open.find((f) => f.parts.has(a.id));
    const fb = this.open.find((f) => f.parts.has(b.id));
    let f = fa ?? fb;
    if (fa && fb && fa !== fb) {
      // Two fights become one: the earlier one's beginning stands.
      const [first, second] = fa.t0 <= fb.t0 ? [fa, fb] : [fb, fa];
      for (const [id, p] of second.parts) if (!first.parts.has(id)) first.parts.set(id, p);
      first.firstHit ??= second.firstHit;
      this.open.splice(this.open.indexOf(second), 1);
      f = first;
    }
    if (!f) {
      f = {
        t0: tick,
        t1: tick,
        parts: new Map(),
        first: a.id,
        at: b.id,
        firstHit: null,
        x: a.x,
        y: a.y,
        z: a.z,
        tx: b.x,
        ty: b.y,
        tz: b.z,
        // Shot at before it knew: only an AI's mind can be read.
        unaware: b.ai ? b.ai.awareness === 'unaware' || b.ai.target !== a.id : null,
      };
      this.open.push(f);
    }
    for (const c of [a, b])
      if (!f.parts.has(c.id))
        f.parts.set(c.id, { ...who(c), shots: 0, hits: 0, dealt: 0, died: false });
    f.t1 = tick;
    return f;
  }

  /** The raid's facts, once its last tick is in. */
  facts(map: string): RaidFacts {
    const round = (n: number): number => Math.round(n * 10) / 10;
    const fights: RaidFight[] = [];
    for (const f of [...this.done, ...this.open]) {
      const parts = [...f.parts.values()];
      // A stray shot or two past someone is no fight.
      if (!parts.some((p) => p.hits || p.dealt) && parts.reduce((n, p) => n + p.shots, 0) < 3)
        continue;
      fights.push({
        t: Math.round(f.t0 / TICK_RATE),
        secs: Math.round((f.t1 - f.t0) / TICK_RATE),
        x: round(f.x),
        y: round(f.y),
        z: round(f.z),
        tx: round(f.tx),
        ty: round(f.ty),
        tz: round(f.tz),
        range: round(Math.hypot(f.tx - f.x, f.ty - f.y, f.tz - f.z)),
        first: parts.findIndex((p) => p.id === f.first),
        at: parts.findIndex((p) => p.id === f.at),
        firstHit: f.firstHit === null ? null : parts.findIndex((p) => p.id === f.firstHit),
        unaware: f.unaware,
        parts: parts.map((p) => ({
          kind: p.kind,
          ...(p.account ? { account: p.account } : {}),
          shots: p.shots,
          hits: p.hits,
          dealt: Math.round(p.dealt),
          died: p.died,
        })),
      });
    }
    fights.sort((a, b) => a.t - b.t);
    return {
      v: FACTS_VERSION,
      map,
      seconds: Math.round(this.ticks / TICK_RATE),
      cell: HEAT_CELL,
      // What one look is worth, in seconds.
      look: HEAT_EVERY / TICK_RATE,
      players: [...this.players].map(([account, name]) => ({ account, name })),
      heat: Object.fromEntries(
        [...this.heat].map(([account, cells]) => [
          account,
          [...cells].map(([key, n]) => [...key.split(',').map(Number), n]),
        ]),
      ),
      fights,
    };
  }
}
