import { describe, expect, it } from 'vitest';
import {
  FactsTaker,
  HEAT_CELL,
  type FactsCharacter,
  type FactsEvent,
  type FactsState,
} from './raid-facts';

/*
 * A raid's facts from its replayed state (docs/features/replays.md → Analytics): where its
 * players were, and its fights, read off made-up ticks of a raid.
 */

const man = (
  id: number,
  x: number,
  z: number,
  more: Partial<FactsCharacter> = {},
): FactsCharacter => ({
  id,
  x,
  y: 0,
  z,
  height: 1.8,
  health: { dead: false },
  ai: null,
  ...more,
});
const scav = (
  id: number,
  x: number,
  z: number,
  ai: Partial<NonNullable<FactsCharacter['ai']>> = {},
): FactsCharacter =>
  man(id, x, z, { ai: { awareness: 'unaware', target: 0, ...ai }, look: { type: 'scav' } });
type At = { x: number; z: number };
const shot = (by: number, from: At, to: At, target = 0): FactsEvent => ({
  type: 'shot',
  by,
  fromX: from.x,
  fromY: 1.5,
  fromZ: from.z,
  toX: to.x,
  toY: 1,
  toZ: to.z,
  hit: target ? 'character' : 'world',
  target,
  pellet: 0,
});
const accounts = new Map([
  [1, 'acc-a'],
  [2, 'acc-b'],
]);
const run = (
  taker: FactsTaker,
  sim: FactsState,
  from: number,
  to: number,
  events: (tick: number) => FactsEvent[] = () => [],
): void => {
  for (let tick = from; tick <= to; tick++) {
    sim.tick = tick;
    sim.events = events(tick);
    taker.tick(
      sim,
      (id) => accounts.get(id) ?? null,
      (a) => a.replace('acc-', ''),
    );
  }
};

describe('a raid’s facts', () => {
  it('counts where each living player was, by cell and height, and no AI', () => {
    const a = man(1, 1, 1);
    const b = man(2, 9, 1);
    const sim: FactsState = { tick: 0, entities: [a, b, scav(3, 20, 20)], events: [] };
    const t = new FactsTaker();
    run(t, sim, 1, 60);
    // B walks to the next cell and upstairs, then dies: no longer counted.
    b.x = 9 + HEAT_CELL;
    b.y = 3.2;
    run(t, sim, 61, 120);
    b.health.dead = true;
    run(t, sim, 121, 180);
    const f = t.facts('flat');
    expect(f.seconds).toBe(6);
    expect(f.players).toEqual([
      { account: 'acc-a', name: 'a' },
      { account: 'acc-b', name: 'b' },
    ]);
    // A look each half second: 12 for A in its one cell, 4 and 4 for B.
    expect(f.heat['acc-a']).toEqual([[0, 0, 0, 12]]);
    expect(f.heat['acc-b']).toEqual([
      [2, 0, 0, 4],
      [3, 0, 3, 4],
    ]);
    expect(f.look * 12).toBe(6);
    expect(Object.keys(f.heat)).toHaveLength(2);
  });

  it('makes one fight of an exchange: who shot first, from how far, who was hit and who died', () => {
    const a = man(1, 0, 0);
    const s = scav(3, 0, 30);
    const sim: FactsState = { tick: 0, entities: [a, s, man(2, 200, 200)], events: [] };
    const t = new FactsTaker();
    run(t, sim, 1, 400, (tick) => {
      // A misses past the scav, which hadn't noticed; it shoots back and hits; A kills it.
      if (tick === 100) return [shot(1, a, { x: 1, z: 40 })];
      if (tick === 130)
        return [shot(3, s, a, 1), { type: 'damage', by: 3, target: 1, amount: 30.4 }];
      if (tick === 160)
        return [
          shot(1, a, s, 3),
          { type: 'damage', by: 1, target: 3, amount: 80 },
          { type: 'death', by: 1, target: 3 },
        ];
      return [];
    });
    const [f, ...rest] = t.facts('flat').fights;
    expect(rest).toEqual([]);
    if (!f) throw new Error('no fight');
    expect(f).toMatchObject({ t: 3, secs: 2, x: 0, z: 0, tx: 0, tz: 30, range: 30, unaware: true });
    expect(f.parts[f.first]).toEqual({
      kind: 'player',
      account: 'acc-a',
      shots: 2,
      hits: 1,
      dealt: 80,
      died: false,
    });
    expect(f.parts[f.at]!).toEqual({ kind: 'scav', shots: 1, hits: 1, dealt: 30, died: true });
    // The scav drew first blood though A shot first.
    expect(f.firstHit).toBe(f.at);
  });

  it('starts a new fight after a lull, joins two that meet, and drops a stray shot', () => {
    const a = man(1, 0, 0);
    const b = man(2, 0, 20);
    const s = scav(3, 50, 0, { awareness: 'alert', target: 2 });
    const far = scav(4, 300, 300);
    const sim: FactsState = { tick: 0, entities: [a, b, s, far], events: [] };
    const t = new FactsTaker();
    const hit = (by: number, from: At, to: At, target: number): FactsEvent[] => [
      shot(by, from, to, target),
      { type: 'damage', by, target, amount: 10 },
    ];
    run(t, sim, 1, 2000, (tick) => {
      if (tick === 10) return hit(1, a, b, 2);
      // Long after: a second fight of the same two.
      if (tick === 900) return hit(2, b, a, 1);
      // The scav, alert to B, is shot by B: one fight with the one going, not a third.
      if (tick === 930) return hit(2, b, s, 3);
      // One shot past the far scav: nothing.
      if (tick === 1500) return [shot(1, a, { x: 301, z: 301 })];
      return [];
    });
    const fights = t.facts('flat').fights;
    expect(fights.map((f) => [f.t, f.parts.length])).toEqual([
      [0, 2],
      [30, 3],
    ]);
    // Only an AI's mind is read: a player shot at is neither aware nor unaware.
    expect(fights[0]!.unaware).toBeNull();
    expect(fights[1]!.parts.map((p) => p.kind).sort()).toEqual(['player', 'player', 'scav']);
  });
});
