import type { Profile, QuestDef } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { nextQuestLevel, openQuests, raidQuests } from './quest-groups';

const quest = (id: string, objectives: unknown[], more: object = {}): QuestDef =>
  ({ id, name: id, vendor: 'v', requires: [], objectives, ...more }) as unknown as QuestDef;
const kill = (map?: string): object => ({
  id: 'o',
  type: 'eliminate',
  count: 1,
  targets: ['pmc'],
  ...(map && { conditions: { map } }),
});
const profile = (quests: object): Profile =>
  ({ xp: 0, money: 0, stash: [], gear: {}, quests, standing: {} }) as unknown as Profile;
const active = { status: 'active', progress: {} };
const maps = new Map([
  ['calder', 'Calder'],
  ['blackwater', 'Blackwater'],
]);
const shape = (quests: QuestDef[], p: Profile): string[] =>
  openQuests(quests, p, maps).map((e) => `${e.q.id}: ${e.place}`);

describe('the quest screens', () => {
  it('orders open quests by what to do next, ready first and new last', () => {
    const quests = [
      quest('fresh', [kill()]),
      quest('anywhere', [kill()]),
      quest('water', [kill('blackwater')]),
      quest('town', [kill('calder')]),
      quest('pay', [{ id: 'o', type: 'pay', amount: 5 }]),
      quest('ready', [kill('calder')]),
    ];
    const p = profile({
      anywhere: active,
      water: active,
      town: active,
      pay: active,
      ready: { status: 'active', progress: { o: 1 } },
    });
    expect(shape(quests, p)).toEqual([
      'ready: Between raids',
      'pay: Between raids',
      'town: Calder',
      'water: Blackwater',
      'anywhere: Any map',
      'fresh: Any map',
    ]);
  });

  it("puts a raid's own quests first and sets the ones for elsewhere apart", () => {
    const quests = [
      quest('anywhere', [kill()]),
      quest('water', [kill('blackwater')]),
      quest('pay', [{ id: 'o', type: 'pay', amount: 5 }]),
      quest('town', [kill('calder')]),
      quest('both', [kill('blackwater'), { ...kill('calder'), id: 'p' }]),
      quest('ready', [kill('calder')]),
      quest('fresh', [kill('calder')]),
    ];
    const p = profile({
      anywhere: active,
      water: active,
      pay: active,
      town: active,
      both: active,
      ready: { status: 'active', progress: { o: 1 } },
    });
    const { here, elsewhere } = raidQuests(quests, p, 'calder');
    expect(here.map((q) => q.id)).toEqual(['town', 'both', 'anywhere']);
    expect(elsewhere.map((q) => q.id)).toEqual(['water', 'pay', 'ready']);
  });

  it('leaves out quests not open yet and finished ones', () => {
    const quests = [
      quest('done', [kill()]),
      quest('later', [kill()], { requires: ['other'] }),
      quest('level', [kill()], { minLevel: 9 }),
    ];
    expect(shape(quests, profile({ done: { status: 'done', progress: {} } }))).toEqual([]);
  });

  it('names the level only of a quest that waits on nothing else', () => {
    const quests = [
      quest('blocked', [kill()], { minLevel: 5, requires: ['other'] }),
      quest('level', [kill()], { minLevel: 9 }),
    ];
    expect(nextQuestLevel(quests, profile({}))).toBe(9);
    expect(nextQuestLevel(quests.slice(0, 1), profile({}))).toBeNull();
  });
});
