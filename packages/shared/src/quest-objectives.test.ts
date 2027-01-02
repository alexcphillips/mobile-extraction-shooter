import { describe, expect, it } from 'vitest';
import type { CompiledMap } from './content/compile';
import { loadContent } from './content/format';
import { QUEST_FORMAT, checkQuests, type QuestDef } from './content/quests';
import { STARTING_KIT_FORMAT } from './content/starting-kits';
import { VENDOR_FORMAT, type VendorDef } from './content/vendors';
import { addItem, countOf } from './inventory/grid';
import { PROFILE_FORMAT, checkGear, newProfile, type Profile } from './profile';
import type { Gear } from './sim/gear';
import { applyInventory } from './sim/looting';
import { limitPouch, pouchAdd, pouchCount, pouchTake } from './sim/quest-pouch';
import {
  isTarget,
  acceptQuest,
  builtAsAsked,
  completeQuest,
  conditionsText,
  handOver,
  objectiveText,
  questStatus,
  raidObjectives,
  raidProgress,
  stepOpen,
  type RaidFacts,
} from './quests';
import { createItem } from './sim/create-item';
import { addGround } from './sim/ground';
import { CHEST, HEAD } from './sim/health';
import { recordQuests, zoneKey, type KillFact, type QuestRecord } from './sim/quest-record';
import { gearItems, keptGear, startQuests, startRaid } from './sim/raid';
import { createState, spawnCharacter, type Character, type PlayerInput } from './sim/state';
import { step } from './sim/step';
import { TEST_ITEMS as items } from './sim/test-items';
import { createWeapon, createWeaponStats, weaponStats } from './sim/weapons';
import { vendorLevel } from './vendors';
import { TICK_RATE } from './tick';
import { CollisionWorld } from './world/collision-world';
import { spawnEnemy } from './sim/ai';

/*
 * The quest objectives overhaul (features/vendors-and-quests.md → Objectives): the sim's
 * record, and the judge over it.
 */

const kit = loadContent(
  STARTING_KIT_FORMAT,
  { formatVersion: 1, id: 'test', money: 5000, stash: [] },
  'test.json',
);

function profile(): Profile {
  return loadContent(PROFILE_FORMAT, JSON.parse(JSON.stringify(newProfile(items, kit))), 'p');
}

function quest(raw: Record<string, unknown>): QuestDef {
  return loadContent(
    QUEST_FORMAT,
    { formatVersion: 1, id: 'q', name: 'Q', vendor: 'v', description: 'D', ...raw },
    'q.json',
  );
}

const active = (p: Profile, ...qs: QuestDef[]) => {
  for (const q of qs) p.quests[q.id] = { status: 'active', progress: {} };
};

const kill = (k: { [K in keyof KillFact]?: KillFact[K] | undefined } = {}): KillFact => ({
  enemy: 'scav-type',
  weapon: 'rifle',
  attachments: [],
  distance: 20,
  hit: 'chest',
  zones: [],
  worn: [],
  status: [],
  ...(k as Partial<KillFact>),
});

const record = (r: Partial<QuestRecord> = {}): QuestRecord => ({
  zones: [],
  kills: [],
  used: [],
  ...r,
});

const enemies = new Map([
  ['scav-type', { faction: 'scav' as const }],
  ['guard', { faction: 'boss' as const }],
]);

/** Judges a raid on map 'm' for a profile. */
function judge(p: Profile, qs: QuestDef[], facts: Partial<RaidFacts>, map = 'm') {
  const gear = JSON.parse(JSON.stringify(p.gear)) as Profile['gear'];
  return raidProgress(
    p,
    qs,
    items,
    map,
    { how: 'extracted', investigated: [], ...facts },
    gear,
    enemies,
  );
}

describe('eliminate', () => {
  const hunt = quest({
    id: 'hunt',
    objectives: [
      {
        id: 'k',
        type: 'eliminate',
        count: 3,
        targets: ['scav'],
        conditions: { weapons: ['rifle'], distance: { min: 10 }, hit: ['head', 'chest'] },
      },
    ],
  });

  it('counts kills of the targets that meet every condition, over raids', () => {
    const p = profile();
    active(p, hunt);
    judge(p, [hunt], {
      record: record({
        kills: [
          kill(),
          kill({ enemy: 'guard' }), // a boss, not a scav
          kill({ weapon: 'pistol' }),
          kill({ distance: 5 }),
          kill({ hit: 'leg' }),
          kill({ enemy: undefined }), // a player
        ],
      }),
    });
    expect(p.quests.hunt).toEqual({ status: 'active', progress: { k: 1 } });
    // Died this time: kills still count, without the survive modifier.
    judge(p, [hunt], { how: 'killed', record: record({ kills: [kill(), kill(), kill()] }) });
    expect(questStatus(p, hunt)).toBe('ready');
  });

  it('in one raid: a raid short of the count counts nothing', () => {
    const q = quest({
      id: 'burst',
      objectives: [{ id: 'k', type: 'eliminate', count: 2, oneRaid: true }],
    });
    const p = profile();
    active(p, q);
    judge(p, [q], { record: record({ kills: [kill()] }) });
    expect(p.quests.burst).toEqual({ status: 'active', progress: {} });
    judge(p, [q], { record: record({ kills: [kill(), kill({ enemy: 'guard' })] }) });
    expect(questStatus(p, q)).toBe('ready');
  });

  it('checks the zone the killer stood in, on its map', () => {
    const where = { zone: 'mill', floor: -5, ceiling: 0 };
    const q = quest({
      id: 'tunnels',
      objectives: [{ id: 'k', type: 'eliminate', count: 1, conditions: { map: 'm', zone: where } }],
    });
    const p = profile();
    active(p, q);
    expect(raidObjectives(p, [q], 'm').zones).toEqual([where]);
    expect(raidObjectives(p, [q], 'other').zones).toBeUndefined();
    judge(p, [q], { record: record({ kills: [kill({ zones: [zoneKey({ zone: 'mill' })] })] }) });
    expect(questStatus(p, q)).toBe('active');
    judge(p, [q], { record: record({ kills: [kill({ zones: [zoneKey(where)] })] }) }, 'other');
    expect(questStatus(p, q)).toBe('active');
    judge(p, [q], { record: record({ kills: [kill({ zones: [zoneKey(where)] })] }) });
    expect(questStatus(p, q)).toBe('ready');
  });

  it('checks the scope zoom fitted and the body armor level worn, not a helmet', () => {
    const q = quest({
      id: 'marksman',
      objectives: [
        { id: 'k', type: 'eliminate', count: 1, conditions: { zoom: 3, armorLevel: 4 } },
      ],
    });
    const p = profile();
    active(p, q);
    const misses = [
      kill({ worn: ['vest'] }), // no scope
      kill({ attachments: ['scope'], worn: ['helmet'] }), // a level 3 helmet isn't body armor
      kill({ attachments: ['scope'] }), // no armor
    ];
    judge(p, [q], { record: record({ kills: misses }) });
    expect(questStatus(p, q)).toBe('active');
    judge(p, [q], {
      record: record({ kills: [kill({ attachments: ['scope'], worn: ['vest'] })] }),
    });
    expect(questStatus(p, q)).toBe('ready');
    expect(conditionsText(items, { zoom: 3, armorLevel: 4 })).toBe(
      ', through a 3× scope or stronger, in level 4+ body armor',
    );
  });
});

describe('modifiers', () => {
  it('survive: the raid counts only if they got out', () => {
    const q = quest({
      id: 's',
      objectives: [{ id: 'k', type: 'eliminate', count: 1, survive: true }],
    });
    const p = profile();
    active(p, q);
    judge(p, [q], { how: 'killed', record: record({ kills: [kill()] }) });
    expect(questStatus(p, q)).toBe('active');
    judge(p, [q], { how: 'extracted', record: record({ kills: [kill()] }) });
    expect(questStatus(p, q)).toBe('ready');
  });

  it("noKills: a kill of those spoils the raid's count, not the quest", () => {
    const q = quest({
      id: 'quiet',
      objectives: [
        { id: 'go', type: 'discover', map: 'm', where: { zone: 'mill' }, noKills: ['scav'] },
      ],
    });
    const p = profile();
    active(p, q);
    const entered = { key: zoneKey({ zone: 'mill' }), worn: [], status: [] };
    judge(p, [q], { record: record({ zones: [entered], kills: [kill()] }) });
    expect(questStatus(p, q)).toBe('active');
    judge(p, [q], { record: record({ zones: [entered], kills: [kill({ enemy: 'guard' })] }) });
    expect(questStatus(p, q)).toBe('ready');
  });
});

describe('steps', () => {
  const chain = quest({
    id: 'chain',
    objectives: [
      { id: 'a', type: 'investigate', map: 'm', marker: 'radio', text: 'Look' },
      { id: 'b', type: 'investigate', map: 'm', marker: 'desk', text: 'Then here', step: 2 },
      { id: 'pay', type: 'pay', amount: 100, step: 2 },
    ],
  });

  it('open a step once the ones before are done, between raids only', () => {
    const p = profile();
    active(p, chain);
    expect(raidObjectives(p, [chain], 'm').investigate).toEqual(['radio']);
    expect(handOver(p, chain, 'pay')).toMatch(/steps before/);
    // Both markers in one raid: only the open step counts.
    judge(p, [chain], { investigated: ['radio', 'desk'] });
    expect(p.quests.chain).toEqual({ status: 'active', progress: { a: 1 } });
    expect(stepOpen(p, chain, chain.objectives[1]!)).toBe(true);
    expect(raidObjectives(p, [chain], 'm').investigate).toEqual(['desk']);
  });
});

describe('discover, use and survive', () => {
  it('discover needs the zone entered, wearing what it asks', () => {
    const q = quest({
      id: 'd',
      objectives: [
        {
          id: 'z',
          type: 'discover',
          map: 'm',
          where: { zone: 'mill', floor: 2 },
          conditions: { wearing: ['helmet'] },
        },
      ],
    });
    const p = profile();
    active(p, q);
    const key = zoneKey({ zone: 'mill', floor: 2 });
    judge(p, [q], { record: record({ zones: [{ key, worn: [], status: [] }] }) });
    expect(questStatus(p, q)).toBe('active');
    judge(p, [q], { record: record({ zones: [{ key, worn: ['helmet'], status: [] }] }) });
    expect(questStatus(p, q)).toBe('ready');
  });

  it('survive needs an extract by one of its exits, with enough found value', () => {
    const q = quest({
      id: 'out',
      objectives: [{ id: 'x', type: 'survive', map: 'm', exits: ['gate'], foundValue: 1 }],
    });
    const p = profile();
    active(p, q);
    const exit = (at: string) => ({ at, worn: [], status: [] });
    judge(p, [q], { record: record({ exit: exit('gate') }) });
    expect(questStatus(p, q)).toBe('active'); // nothing found
    p.gear.pockets.items.length = 0;
    addItem(items, p.gear.pockets, { ...createItem(items, 'watch'), found: true });
    judge(p, [q], { record: record({ exit: exit('road') }) });
    expect(questStatus(p, q)).toBe('active');
    judge(p, [q], { how: 'mia', record: record({ exit: exit('gate') }) });
    expect(questStatus(p, q)).toBe('active');
    judge(p, [q], { record: record({ exit: exit('gate') }) });
    expect(questStatus(p, q)).toBe('ready');
  });

  it('use counts the spot once used, and sets it up with its item', () => {
    const q = quest({
      id: 'u',
      objectives: [
        {
          id: 'p',
          type: 'use',
          action: 'place',
          map: 'm',
          marker: 'desk',
          item: 'watch',
          seconds: 2,
        },
      ],
    });
    const p = profile();
    active(p, q);
    expect(raidObjectives(p, [q], 'm').use).toEqual([
      { marker: 'desk', action: 'place', seconds: 2, item: 'watch', count: 1 },
    ]);
    judge(p, [q], { investigated: ['desk'] });
    expect(questStatus(p, q)).toBe('ready');
  });
});

describe('between raids', () => {
  it('pay takes money from the balance', () => {
    const q = quest({ id: 'fee', objectives: [{ id: 'p', type: 'pay', amount: 9000 }] });
    const p = profile();
    active(p, q);
    expect(handOver(p, q, 'p')).toMatch(/costs/);
    p.money = 10_000;
    expect(handOver(p, q, 'p')).toBeNull();
    expect(p.money).toBe(1000);
    expect(questStatus(p, q)).toBe('ready');
  });

  it('build takes a gun built to spec, with its parts', () => {
    const q = quest({
      id: 'b',
      objectives: [{ id: 'g', type: 'build', item: 'rifle', attachments: ['scope'] }],
    });
    const p = profile();
    active(p, q);
    addItem(items, p.stash[0]!, createWeapon(items, 'rifle'));
    expect(handOver(p, q, 'g', items)).toMatch(/no gun built/);
    addItem(items, p.stash[0]!, createWeapon(items, 'rifle', ['scope']));
    expect(handOver(p, q, 'g', items)).toBeNull();
    expect(countOf(p.stash[0]!, 'rifle')).toBe(1);
    expect(questStatus(p, q)).toBe('ready');
    // Stat bounds, in the gun's shown points.
    const gun = createWeapon(items, 'rifle');
    const handling = Math.round(weaponStats(items, gun, createWeaponStats()).points.handling);
    const want = (min: number) =>
      builtAsAsked(
        items,
        { id: 'g', type: 'build', item: 'rifle', stats: { handling: { min } } },
        gun,
      );
    expect(want(handling)).toBe(true);
    expect(want(handling + 1)).toBe(false);
  });

  it("vendor level: reached levels stay when another quest's rep loss takes rep", () => {
    const smith: VendorDef = loadContent(
      VENDOR_FORMAT,
      {
        formatVersion: 2,
        id: 'smith',
        name: 'Smith',
        levels: [
          { rep: 0.2, spent: 0 },
          { rep: 0.4, spent: 0 },
          { rep: 0.6, spent: 0 },
        ],
        sells: [{ item: 'bandage' }],
      },
      'smith.json',
    );
    const v: VendorDef = { ...smith, id: 'v', name: 'V' };
    const vendors = new Map([
      ['smith', smith],
      ['v', v],
    ]);
    const reach = quest({
      id: 'reach',
      objectives: [{ id: 'l', type: 'vendorLevel', vendor: 'smith', level: 2 }],
    });
    const rival = quest({
      id: 'rival',
      objectives: [{ id: 'p', type: 'pay', amount: 1 }],
      rewards: { repLoss: [{ vendor: 'smith', rep: 0.5 }] },
    });
    const p = profile();
    active(p, reach, rival);
    p.vendors.smith = { rep: 0.3, spent: 0 };
    expect(questStatus(p, reach)).toBe('active'); // level not noted yet
    handOver(p, rival, 'p');
    expect(completeQuest(p, items, rival, 0, vendors)).toBeNull();
    // Noted at II before the loss, and kept after it.
    expect(p.vendors.smith).toEqual({ rep: 0, spent: 0, level: 2 });
    expect(vendorLevel(smith, p.vendors.smith!)).toBe(2);
    expect(questStatus(p, reach)).toBe('ready');
  });
});

describe('content checks', () => {
  const vendors = new Map([['v', { id: 'v' } as VendorDef]]);
  const check = (objectives: unknown[]) => () =>
    checkQuests(new Map([['q', quest({ objectives })]]), vendors, items, enemies);

  it('refuse conditions a kind can’t use, bad targets and items of the wrong kind', () => {
    expect(
      check([
        {
          id: 'a',
          type: 'discover',
          map: 'm',
          where: { zone: 'z' },
          conditions: { hit: ['head'] },
        },
      ]),
    ).toThrow(/can't use the "hit"/);
    expect(check([{ id: 'a', type: 'eliminate', targets: ['nobody'] }])).toThrow(/no enemy/);
    expect(check([{ id: 'a', type: 'use', action: 'place', map: 'm', marker: 'x' }])).toThrow(
      /needs an item/,
    );
    expect(check([{ id: 'a', type: 'build', item: 'watch' }])).toThrow(/isn't a gun/);
    expect(check([{ id: 'a', type: 'eliminate', conditions: { zone: { zone: 'z' } } }])).toThrow(
      /needs a map/,
    );
    expect(check([{ id: 'a', type: 'eliminate', targets: ['scav', 'guard'] }])).not.toThrow();
  });

  it('describe objectives with their conditions and modifiers', () => {
    const q = quest({
      objectives: [
        {
          id: 'a',
          type: 'eliminate',
          count: 2,
          targets: ['scav'],
          oneRaid: true,
          conditions: { hit: ['head'], distance: { max: 30 } },
        },
      ],
    });
    expect(objectiveText(items, q.objectives[0]!)).toBe(
      'Eliminate 2 scavs, from under 30 m, to the head (in one raid)',
    );
  });

  it('name maps with capitals', () => {
    const q = quest({
      objectives: [
        { id: 'a', type: 'eliminate', count: 2, targets: ['scav'], conditions: { map: 'calder' } },
        { id: 'b', type: 'survive', map: 'serova-lab' },
      ],
    });
    expect(q.objectives.map((o) => objectiveText(items, o))).toEqual([
      'Eliminate 2 scavs on Calder',
      'Get out of Serova Lab',
    ]);
  });
});

// The sim's side: holding the use button at a spot, and the record it fills.
const world = new CollisionWorld({
  terrain: { minX: -32, minZ: -32, cellSize: 8, cols: 8, rows: 8, heights: Array(81).fill(0) },
  boxes: [],
  ramps: [],
  ladders: [],
});
const map = {
  zones: [
    {
      id: 'mill',
      name: 'Mill',
      points: [
        [10, -5],
        [20, -5],
        [20, 5],
        [10, 5],
      ],
    },
  ],
  markers: [{ type: 'questMarker', id: 'desk', x: 0, y: 0, z: 0 }],
} as unknown as CompiledMap;
const still: PlayerInput = {
  moveX: 0,
  moveY: 0,
  yaw: 0,
  pitch: 0,
  sprint: false,
  crouch: false,
  jump: false,
  fire: false,
  aim: false,
  reload: false,
};

describe('the quest record in the sim', () => {
  it('a held spot takes its seconds and its item, and letting go starts over', () => {
    const state = createState(1);
    startRaid(state, map, 600);
    const c = spawnCharacter(state, world, 0, 0);
    startQuests(state, map, items, c.id, {
      investigate: [],
      extract: [],
      use: [{ marker: 'desk', action: 'place', seconds: 1, item: 'watch' }],
    });
    const ticks = (n: number, holding: boolean) => {
      for (let i = 0; i < n; i++)
        step(state, world, items, { [c.id]: { ...still, investigate: holding } });
    };
    // Without the item it can't start.
    ticks(TICK_RATE * 2, true);
    expect(state.raid!.investigate[0]!.done).toBe(false);
    addItem(items, c.gear.pockets, createItem(items, 'watch'));
    ticks(TICK_RATE / 2, true);
    expect(c.questing?.marker).toBe('desk');
    ticks(1, false);
    expect(c.questing).toBeUndefined();
    ticks(TICK_RATE + 1, true);
    expect(state.raid!.investigate[0]!.done).toBe(true);
    expect(countOf(c.gear.pockets, 'watch')).toBe(0);
    expect(state.raid!.records![c.id]!.used.map((u) => u.marker)).toEqual(['desk']);
  });

  it('records the zones entered, and kills with the killing hit and where the killer stood', () => {
    const state = createState(1);
    startRaid(state, map, 600);
    const c = spawnCharacter(state, world, 0, 0);
    startQuests(state, map, items, c.id, {
      investigate: [],
      extract: [],
      zones: [{ zone: 'mill' }],
    });
    step(state, world, items, {});
    expect(state.raid!.records?.[c.id]?.zones ?? []).toEqual([]);
    c.x = 15;
    step(state, world, items, {});
    const key = zoneKey({ zone: 'mill' });
    expect(state.raid!.records![c.id]!.zones.map((z) => z.key)).toEqual([key]);
    const enemy = spawnEnemy(state, world, 25, 0, 0, 0, { type: 'scav-type' } as never);
    enemy.look = { type: 'scav-type', outfit: 0 };
    state.events.length = 0;
    state.events.push(
      { type: 'death', target: enemy.id, by: c.id },
      {
        type: 'damage',
        target: enemy.id,
        by: c.id,
        zone: HEAD,
        amount: 50,
        absorbed: 0,
        wear: 0,
        cause: 'shot',
      },
    );
    recordQuests(state);
    const k = state.raid!.records![c.id]!.kills[0]!;
    expect(k).toMatchObject({ enemy: 'scav-type', hit: 'head', zones: [key] });
    expect(k.distance).toBeCloseTo(10);
  });

  it("names the killing hit's part, not where a shotgun's first pellet landed", () => {
    const state = createState(1);
    startRaid(state, map, 600);
    const c = spawnCharacter(state, world, 0, 0);
    const enemy = spawnEnemy(state, world, 5, 0, 0, 0, { type: 'scav-type' } as never);
    const pellet = (zone: typeof HEAD | typeof CHEST) => ({
      type: 'damage' as const,
      target: enemy.id,
      by: c.id,
      zone,
      amount: 10,
      absorbed: 0,
      wear: 0,
      cause: 'shot' as const,
    });
    state.events.length = 0;
    state.events.push(pellet(CHEST), { type: 'death', target: enemy.id, by: c.id }, pellet(HEAD));
    recordQuests(state);
    expect(state.raid!.records![c.id]!.kills[0]!.hit).toBe('head');
  });
});

describe('real players killed', () => {
  const mate = { enemy: undefined };
  const stranger = { enemy: undefined, player: true as const };

  it('count as PMCs and as anyone, never as another faction; party members as no one', () => {
    expect(isTarget(kill(stranger), ['pmc'], enemies)).toBe(true);
    expect(isTarget(kill(stranger), undefined, enemies)).toBe(true);
    expect(isTarget(kill(stranger), ['scav', 'boss'], enemies)).toBe(false);
    expect(isTarget(kill(mate), ['pmc'], enemies)).toBe(false);
    expect(isTarget(kill(mate), undefined, enemies)).toBe(false);
  });

  it('are recorded as players unless they were in the party', () => {
    const state = createState(1);
    startRaid(state, map, 600);
    const [me, friend, other, loner] = [0, 5, 10, 15].map((x) =>
      spawnCharacter(state, world, x, 0),
    ) as [Character, Character, Character, Character];
    state.raid!.sides = { [me.id]: 'us', [friend.id]: 'us', [other.id]: 'them' };
    state.events = [friend, other, loner].map((c) => ({ type: 'death', target: c.id, by: me.id }));
    recordQuests(state);
    const kills = state.raid!.records![me.id]!.kills;
    expect(kills.map((k) => k.player)).toEqual([undefined, true, true]);
    expect(kills.every((k) => k.enemy === undefined)).toBe(true);
  });
});

describe('the quest pouch', () => {
  const docs = quest({
    id: 'docs',
    objectives: [
      { id: 'get', type: 'extract', item: 'notes', map: 'a', spots: ['desk'] },
      { id: 'put', type: 'use', action: 'place', map: 'b', marker: 'safe', item: 'notes', step: 2 },
    ],
  });
  const raid = (
    p: Profile,
    map: string,
    how: RaidFacts['how'],
    change: (g: Gear) => void,
    used: string[] = [],
  ) => {
    const gear = JSON.parse(JSON.stringify(p.gear)) as Gear;
    change(gear);
    const kept = keptGear(gear, how === 'extracted');
    raidProgress(p, [docs], items, map, { how, investigated: used }, kept, enemies);
    p.gear = kept;
  };

  it('banks a quest item got out with while a later step needs it, through deaths, till used', () => {
    const p = profile();
    active(p, docs);
    expect(raidObjectives(p, [docs], 'a').extract).toEqual([{ item: 'notes', spots: ['desk'] }]);
    // Picked up, then died: lost, and the objective isn't done.
    raid(p, 'a', 'killed', (g) => pouchAdd(g, 'notes', 1));
    expect(p.gear.quest).toBeUndefined();
    // Got out with it: the extract is done, and the place step still needs it, so it's banked.
    raid(p, 'a', 'extracted', (g) => pouchAdd(g, 'notes', 1));
    expect(p.quests.docs).toEqual({ status: 'active', progress: { get: 1 } });
    expect(p.gear.quest).toEqual([{ item: 'notes', count: 1, banked: true }]);
    // It isn't put out again on map a.
    expect(raidObjectives(p, [docs], 'a').extract).toEqual([]);
    // Died on map b without placing it: the checkpoint holds, no refetching.
    raid(p, 'b', 'killed', () => {});
    expect(p.gear.quest).toEqual([{ item: 'notes', count: 1, banked: true }]);
    // Placed it (the sim takes it from the pouch), then died: placed counts, nothing's left.
    raid(p, 'b', 'killed', (g) => pouchTake(g, 'notes', 1), ['safe']);
    expect(questStatus(p, docs)).toBe('ready');
    expect(p.gear.quest).toBeUndefined();
  });

  it('a death with a banked item from an extract objective is not getting out', () => {
    const fetch = quest({
      id: 'fetch',
      objectives: [{ id: 'get', type: 'extract', item: 'notes', map: 'a', spots: ['desk'] }],
    });
    const p = profile();
    active(p, fetch);
    p.gear.quest = [{ item: 'notes', count: 1, banked: true }];
    const kept = keptGear(JSON.parse(JSON.stringify(p.gear)) as Gear, false);
    raidProgress(p, [fetch], items, 'a', { how: 'killed', investigated: [] }, kept, enemies);
    expect(questStatus(p, fetch)).toBe('active');
  });

  it('gives what a quest hands over on accepting it, banked', () => {
    const given = quest({
      id: 'given',
      gives: [{ item: 'notes' }],
      objectives: [
        { id: 'put', type: 'use', action: 'place', map: 'b', marker: 'safe', item: 'notes' },
      ],
    });
    const p = profile();
    expect(acceptQuest(p, given)).toBeNull();
    expect(p.gear.quest).toEqual([{ item: 'notes', count: 1, banked: true }]);
    const vendors = new Map([['v', { id: 'v' } as VendorDef]]);
    expect(() => checkQuests(new Map([['given', given]]), vendors, items)).not.toThrow();
    const stray = quest({
      id: 'stray',
      gives: [{ item: 'notes' }],
      objectives: [{ id: 'p', type: 'pay', amount: 1 }],
    });
    expect(() => checkQuests(new Map([['stray', stray]]), vendors, items)).toThrow(/no objective/);
  });

  it('the server keeps no more than went in, plus what the raid put out if they got out', () => {
    const before = profile().gear;
    before.quest = [{ item: 'notes', count: 1, banked: true }];
    const sent = (): Gear => {
      const g = JSON.parse(JSON.stringify(before)) as Gear;
      g.quest = [{ item: 'notes', count: 5 }];
      return g;
    };
    const died = sent();
    limitPouch(died, before, ['notes'], false);
    expect(died.quest).toEqual([{ item: 'notes', count: 1 }]);
    const out = sent();
    limitPouch(out, before, ['notes'], true);
    expect(out.quest).toEqual([{ item: 'notes', count: 2 }]);
  });

  it('a quest item picked up goes to the pouch, never a grid; gear with one in a grid is refused', () => {
    const state = createState(1);
    startRaid(state, map, 600);
    const c = spawnCharacter(state, world, 0, 0);
    const lying = addGround(state, { item: createItem(items, 'notes'), x: 0, y: 0, z: 0, yaw: 0 });
    const ok = applyInventory(state, c, items, {
      type: 'quick',
      from: { owner: { kind: 'ground' }, ground: lying.id, item: 'notes' },
      to: { kind: 'self' },
    });
    expect(ok).toBe(true);
    expect(state.ground).toEqual([]);
    expect(pouchCount(c.gear, 'notes')).toBe(1);
    expect(gearItems(c.gear).some((i) => i.item === 'notes')).toBe(false);
    const bad = JSON.parse(JSON.stringify(c.gear)) as Gear;
    addItem(items, bad.pockets, createItem(items, 'notes'));
    expect(checkGear(items, bad)).toMatch(/quest pouch/);
    expect(checkGear(items, c.gear)).toBeNull();
  });
});
