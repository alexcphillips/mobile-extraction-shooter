import { describe, expect, it } from 'vitest';
import { contentDir } from './loot-math.mjs';
import {
  bandFit,
  chanceOf,
  climb,
  huntFinds,
  LEVELS_OPEN,
  mostOpen,
  questRaids,
  RAID,
  shapeProblems,
} from './quest-climb.mjs';

const world = {
  finds: (i) => ({ relay: 1, 'bank-key': 0.1 })[i] ?? 0,
  sold: (i) => ({ phone: 10_000 })[i],
  price: () => 10_000,
  keyFor: (m) => ({ vault: 'bank-key' })[m],
  given: (q) => new Set(q.givenKeys ?? []),
  faction: (t) => ({ captain: 'boss', scav: 'scav', pmc: 'pmc' })[t],
};
const q = (...objectives) => ({ id: 'q', requires: [], objectives });
const raids = (...os) => questRaids(q(...os), world).raids;
const kill = (o = {}) => ({ type: 'eliminate', count: 1, targets: ['scav'], ...o });

describe('the raids a quest takes', () => {
  it('counts kills by what a raid gets, fewer the more they ask', () => {
    expect(raids(kill({ count: 4 }))).toBeCloseTo(4 / RAID.kills.scav);
    expect(raids(kill({ targets: ['pmc'] }))).toBeGreaterThan(raids(kill()));
    expect(raids(kill({ conditions: { distance: { min: 60 } } }))).toBeCloseTo(raids(kill()) * 8);
    expect(raids(kill({ survive: true }))).toBeCloseTo(raids(kill()) / RAID.survive);
    expect(raids(kill({ count: 3, oneRaid: true }))).toBeGreaterThan(raids(kill({ count: 3 })));
    expect(raids(kill({ targets: ['captain'] }))).toBeCloseTo(1 / RAID.bossKills);
  });

  it('counts finds by what gets out, or their price where a vendor sells them', () => {
    const relays = { type: 'handOver', item: 'relay', count: 2 };
    expect(raids(relays)).toBeCloseTo(2 / RAID.survive);
    const phone = { type: 'handOver', item: 'phone', count: 1 };
    expect(raids(phone)).toBeLessThan(1);
    // Nothing on the map holds one: never done.
    expect(raids({ ...phone, foundInRaid: true })).toBe(Infinity);
  });

  it('takes objectives of a step side by side, and steps one after another', () => {
    const go = { type: 'investigate', marker: 'desk' };
    expect(raids(go, kill({ count: 9 }))).toBeCloseTo(raids(kill({ count: 9 })));
    expect(raids(go, { ...go, step: 2 })).toBeCloseTo(2 * raids(go));
  });

  it('shows a key to find apart, and not at all when an earlier quest gave it', () => {
    const vault = q({ type: 'investigate', marker: 'vault' });
    expect(questRaids(vault, world)).toMatchObject({ keys: ['bank-key'] });
    expect(questRaids(vault, world).keyRaids).toBeCloseTo(1 / (0.1 * RAID.survive));
    const given = questRaids({ ...vault, givenKeys: ['bank-key'] }, world);
    expect(given).toMatchObject({ keys: [], keyRaids: 0 });
    // Finding it doesn't put the quest over its band: it may be asked for on purpose.
    expect(bandFit(vault, questRaids(vault, world))).toBeNull();
  });

  it('is over or under the band of its PMC level', () => {
    expect(bandFit({ minLevel: 1 }, { raids: 2.4 })).toBeNull();
    expect(bandFit({ minLevel: 1 }, { raids: 2.6 })).toBe('over');
    expect(bandFit({ minLevel: 9 }, { raids: 2 })).toBe('under');
    expect(bandFit({}, { raids: Infinity })).toBe('over');
  });
});

describe('finding one item', () => {
  it('goes to the few places that hold the most of it, for one raid of searching', () => {
    const rich = { containers: 10, spots: 0, items: 2 };
    const poor = { containers: 100, spots: 0, items: 1 };
    expect(huntFinds([poor, rich])).toBeCloseTo(2 + (RAID.searched - 10) * 0.01);
    expect(huntFinds([])).toBe(0);
  });

  it('works out the chance of so many in one raid', () => {
    expect(chanceOf(0, 2)).toBe(1);
    expect(chanceOf(1, 2)).toBeCloseTo(1 - Math.exp(-2));
  });
});

describe("a vendor's set", () => {
  const vendor = { id: 'v', levels: [{ rep: 0.5 }, { rep: 1.2 }, { rep: 2.4 }] };
  const quest = (id, minLevel, requires = [], rep = 0.1) => ({
    id,
    vendor: 'v',
    minLevel,
    requires,
    rewards: { rep, xp: 0 },
  });
  const nine = () => [
    quest('s1', 1),
    quest('s2', 2, ['s1']),
    quest('s3', 5, ['s2']),
    quest('s4', 8, ['s3']),
    quest('s5', 9, ['s4']),
    quest('t1', 1),
    quest('t2', 4, ['t1']),
    quest('t3', 6, ['t2']),
    quest('t4', 9, ['t3']),
  ];

  it('is fine as two strands of nine, enough for level II with one to spare', () => {
    expect(shapeProblems(nine(), [vendor], 2)).toEqual([]);
    expect(shapeProblems(nine(), [vendor]).join('\n')).toMatch(/level 3 takes 12 quests, and 9/);
  });

  it('is out of shape with too few to spare, a fork, a lower level or odd reputation', () => {
    const says = (change) => {
      const qs = nine();
      change(qs);
      return shapeProblems(qs, [vendor], 2).join('\n');
    };
    expect(says((qs) => (qs[7].minLevel = 9))).toMatch(/level 2 takes 5 quests, and 5/);
    expect(says((qs) => (qs[7].requires = ['s2']))).toMatch(/s2: 2 of its vendor's/);
    expect(says((qs) => (qs[2].minLevel = 1))).toMatch(/s3: opens at a lower PMC level/);
    expect(says((qs) => (qs[3].rewards.rep = 0.3))).toMatch(/s4: gives other reputation/);
  });

  it('counts the most quests open at once, in any order they could be done', () => {
    expect(mostOpen(nine())).toBe(2);
    // One opens three, and a fourth waits on two of them.
    const fan = [
      quest('a', 1),
      quest('b', 1, ['a']),
      quest('c', 1, ['a']),
      quest('d', 1, ['a']),
      quest('e', 1, ['b', 'c']),
    ];
    expect(mostOpen(fan)).toBe(3);
    const loose = ['a', 'b', 'c', 'd', 'e'].map((id) => quest(id, 1));
    expect(shapeProblems(loose, [])).toEqual(['5 quests can be open at once, over 4']);
  });

  it("shows a wait for a PMC level, and doesn't fail it", () => {
    const qs = [quest('a', 1), quest('b', 3, ['a'])];
    const way = climb(
      qs,
      new Map([
        ['a', 1],
        ['b', 1],
      ]),
      {
        levelOf: (xp) => 1 + Math.floor(xp / (4 * RAID.xp)),
      },
    );
    expect(way.quiet).toEqual(
      [{ from: 2, to: 8, level: 1 }].map((s) =>
        expect.objectContaining({ from: s.from, to: s.to }),
      ),
    );
    expect([...way.done.keys()]).toEqual(['a', 'b']);
    expect(shapeProblems(qs, [])).toEqual([]);
  });
});

describe("the game's own quests", () => {
  it('are in shape, with quests to spare at every vendor level open now', () => {
    expect(shapeProblems(contentDir('quests'), contentDir('vendors'), LEVELS_OPEN)).toEqual([]);
  });

  it('take no reputation from another vendor', () => {
    for (const q of contentDir('quests')) expect(q.rewards.repLoss ?? [], q.id).toEqual([]);
  });
});
