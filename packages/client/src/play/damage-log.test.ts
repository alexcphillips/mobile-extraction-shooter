import { describe, expect, it } from 'vitest';
import { CHEST, HEAD, LEFT_LEG, STOMACH, TICK_RATE, type DamageEvent } from '@mes/shared';
import {
  lastCombat,
  logBleed,
  logFight,
  logHit,
  logKiller,
  logKillingHit,
  logOwnDeath,
  ownDeathName,
  ownHit,
  type DamageLog,
  type FightLog,
} from './damage-log';

const hit = (
  by: number,
  zone: DamageEvent['zone'],
  amount: number,
  absorbed = 0,
  wear = 0,
): DamageEvent => ({
  type: 'damage',
  target: 1,
  by,
  zone,
  amount,
  absorbed,
  wear,
  cause: 'shot',
});

describe('the damage log', () => {
  it('adds up hits by who fired them, with bleeding and the killer', () => {
    const log: DamageLog = [];
    logHit(log, hit(5, CHEST, 40, 12), 'Jug');
    logHit(log, hit(7, LEFT_LEG, 20), 'Scav');
    logBleed(log, 3.4);
    logBleed(log, -1);
    const key = logHit(log, hit(5, HEAD, 35), 'Jug');
    logKiller(log, key);
    expect(log.map((s) => [s.name, s.hits, Math.round(s.damage), s.absorbed])).toEqual([
      ['Jug', 2, 75, 12],
      ['Scav', 1, 20, 0],
      ['Bleeding', 0, 3, 0],
    ]);
    expect(log.filter((s) => s.killed).map((s) => s.name)).toEqual(['Jug']);
  });
});

describe('the fight log', () => {
  const at = (target: number, by: number, zone: DamageEvent['zone'], amount: number) => ({
    ...hit(by, zone, amount),
    target,
  });

  it('lists the fight with one enemy both ways, newest first, pellets in a tick as one row', () => {
    const log: FightLog = [];
    logFight(log, at(5, 1, CHEST, 30), 1, 10); // you hit the Jug
    logFight(log, at(1, 7, HEAD, 10), 1, 12); // a Scav hits you: another fight
    logFight(log, at(1, 5, CHEST, 20), 1, 15); // two pellets from the Jug
    logFight(log, at(1, 5, LEFT_LEG, 5), 1, 15);
    logFight(log, at(1, 0, LEFT_LEG, 5), 1, 16); // a fall: no one's
    logFight(log, at(5, 1, HEAD, 0), 1, 17); // did nothing
    logFight(log, at(1, 5, HEAD, 50), 1, 20);
    logKillingHit(log, 5);
    const rows = log.filter((h) => h.other === 5).reverse();
    expect(rows.map((h) => [h.dealt, h.zones, h.hits, h.damage])).toEqual([
      [false, ['head'], 1, 50],
      [false, ['chest', 'left leg'], 2, 25],
      [true, ['chest'], 1, 30],
    ]);
    expect(rows.map((h) => !!h.killing)).toEqual([true, false, false]);
  });

  it('names where the killing hit landed and spilled to, on that row alone', () => {
    const log: FightLog = [];
    logFight(log, { ...hit(5, STOMACH, 10) }, 1, 10);
    logFight(log, { ...hit(5, STOMACH, 69) }, 1, 20);
    logKillingHit(log, 5, { from: STOMACH, to: HEAD });
    expect(log.map((h) => h.spill)).toEqual([undefined, { from: 'stomach', to: 'head' }]);
  });

  it('ends with a fall or your own grenade when that killed you, its hits as one row', () => {
    const log: FightLog = [];
    logFight(log, hit(5, CHEST, 10), 1, 10);
    const fall = (zone: DamageEvent['zone'], amount: number) =>
      ({ ...hit(0, zone, amount), cause: 'fall' }) as const;
    let own = ownHit(null, fall(LEFT_LEG, 40), 20);
    own = ownHit(own, fall(CHEST, 0), 20);
    own = ownHit(own, fall(STOMACH, 5), 20);
    logOwnDeath(log, own!, { from: LEFT_LEG, to: HEAD });
    const [top, next] = lastCombat(log);
    expect(top).toMatchObject({
      other: 0,
      killing: true,
      damage: 45,
      zones: ['left leg', 'stomach'],
      spill: { from: 'left leg', to: 'head' },
    });
    expect(ownDeathName(top!)).toBe('Fall');
    expect(next!.other).toBe(5);
  });

  it('keeps the fight you bled out from, however long after it', () => {
    const log: FightLog = [];
    logFight(log, hit(5, CHEST, 10), 1, 10);
    logFight(log, hit(5, LEFT_LEG, 10), 1, 100 * TICK_RATE);
    const bleed = {
      ...ownHit(null, hit(0, LEFT_LEG, 8), 300 * TICK_RATE)!,
      cause: 'bleed' as const,
    };
    logOwnDeath(log, bleed);
    const rows = lastCombat(log);
    expect(rows.map((h) => h.zones)).toEqual([['left leg'], ['left leg']]);
    expect(rows[0]!.spill).toBeUndefined();
    expect(ownDeathName(rows[0]!)).toBe('Bleeding');
  });

  it("adds up what the armor lost, a fully stopped round's too, kept from before it was", () => {
    const log: FightLog = [];
    // White rounds into a better vest: no HP through, all stopped, a little durability lost.
    const stopped = { ...hit(1, CHEST, 0, 50, 2.4), target: 5 };
    logFight(log, stopped, 1, 10);
    logFight(log, stopped, 1, 10);
    logFight(log, stopped, 1, 14);
    expect(log.map((h) => [h.hits, h.damage, h.wear])).toEqual([
      [2, 0, 4.8],
      [1, 0, 2.4],
    ]);
  });

  it('keeps the latest fight with everyone in it, and how far and with what', () => {
    const log: FightLog = [];
    const s = (n: number) => n * TICK_RATE;
    logFight(log, at(1, 5, CHEST, 10), 1, s(10)); // an old fight
    logFight(log, at(7, 1, HEAD, 30), 1, s(100), { distance: 12 }); // you hit a Scav
    logFight(log, at(1, 7, LEFT_LEG, 5), 1, s(120));
    logFight(log, at(1, 5, HEAD, 60), 1, s(140), { distance: 38, weapon: 'm416', ammo: 'x' });
    const rows = lastCombat(log);
    expect(rows.map((h) => [h.other, h.dealt])).toEqual([
      [5, false],
      [7, false],
      [7, true],
    ]);
    expect(rows[0]).toMatchObject({ distance: 38, weapon: 'm416', ammo: 'x' });
    expect(rows[2]!.distance).toBe(12);
  });
});
