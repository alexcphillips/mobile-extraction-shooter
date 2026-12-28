import { describe, expect, it } from 'vitest';
import type { RaidFacts, RaidFight } from '../../../server/src/board-types';
import { fightWords, sumFacts } from './play-facts';

/* Raids' facts added up for the board's Play page: testers left out, cells summed, figures. */

const part = (kind: string, account?: string, died = false): RaidFight['parts'][number] => ({
  kind,
  ...(account ? { account } : {}),
  shots: 3,
  hits: 1,
  dealt: 40,
  died,
});
const fight = (more: Partial<RaidFight>): RaidFight => ({
  t: 65,
  secs: 8,
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: 30,
  range: 30,
  first: 0,
  at: 1,
  firstHit: 0,
  unaware: null,
  parts: [part('player', 'ana'), part('player', 'ben', true)],
  ...more,
});
const facts = (more: Partial<RaidFacts>): RaidFacts => ({
  v: 1,
  map: 'calder',
  seconds: 600,
  cell: 4,
  look: 0.5,
  players: [],
  heat: {},
  fights: [],
  ...more,
});

describe('raids’ facts added up', () => {
  const raids = [
    {
      room: 'a',
      facts: facts({
        heat: { ana: [[1, 2, 0, 10]], bot: [[1, 2, 0, 100]] },
        fights: [
          fight({}),
          fight({
            range: 10,
            secs: 2,
            unaware: true,
            parts: [part('player', 'ana'), part('scav', undefined, true)],
          }),
          fight({ range: 50, unaware: false, parts: [part('player', 'bot', true), part('scav')] }),
        ],
      }),
    },
    {
      room: 'b',
      facts: facts({
        heat: {
          ana: [
            [1, 2, 0, 6],
            [1, 2, 3, 4],
          ],
        },
      }),
    },
    { room: 'c', facts: facts({ heat: { bot: [[9, 9, 0, 8]] } }) },
  ];
  const testers = new Set(['bot']);

  it('leaves testers out: their time, their fights, and raids only they were in', () => {
    const s = sumFacts(raids, testers, false);
    expect(s.raids).toBe(2);
    expect(s.seconds).toBe(10);
    expect(s.cells).toEqual([
      { x: 4, z: 8, size: 4, y: 0, seconds: 8 },
      { x: 4, z: 8, size: 4, y: 3, seconds: 2 },
    ]);
    expect(s.fights.map((f) => [f.room, f.pvp])).toEqual([
      ['a', true],
      ['a', false],
    ]);
    expect(s.figures).toEqual({
      pvp: 1,
      pve: 1,
      range: 30,
      secs: 8,
      decided: 2,
      firstLived: 2,
      onAi: 1,
      aiUnaware: 1,
    });
  });

  it('counts them when asked', () => {
    const s = sumFacts(raids, testers, true);
    expect(s.raids).toBe(3);
    expect(s.seconds).toBe(64);
    expect(s.fights).toHaveLength(3);
    expect(s.figures).toMatchObject({ pve: 2, decided: 3, firstLived: 2, onAi: 2, aiUnaware: 1 });
  });

  it('puts a fight in words', () => {
    const name = (a: string): string => a.toUpperCase();
    expect(fightWords(raids[0]!.facts.fights[1]!, name)).toBe(
      '1:05 in: ANA shot first at a scav from 10 m, who hadn’t noticed; 2 s, 6 shots; died: a scav',
    );
  });
});
