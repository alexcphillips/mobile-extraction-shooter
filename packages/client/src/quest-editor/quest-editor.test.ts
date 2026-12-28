import { beforeAll, describe, expect, it } from 'vitest';
import { OBJECTIVE_KINDS } from '@mes/shared';
import {
  ensureMaps,
  loadEnemies,
  loadItems,
  loadVendors,
  mapIds,
  mapZones,
  questDocs,
  questMarkerIds,
} from '../content';
import {
  ancestors,
  canRequire,
  descendants,
  layoutChains,
  newObjectiveId,
  newQuestId,
  rewireForDelete,
  type ChainQuest,
} from './chain';
import { QuestEditor } from './editor';

// Maps are fetched when first needed (content.ts → ensureMap): all of them, for these.
beforeAll(() => ensureMaps());

const chain = (...qs: [string, string, string[]?][]): Map<string, ChainQuest> =>
  new Map(qs.map(([id, vendor, requires = []]) => [id, { id, vendor, requires }]));

describe('quest chains', () => {
  // Mara's quest unlocks one for Kovacs, which unlocks another for Mara.
  const quests = chain(['a', 'mara'], ['b', 'kovacs', ['a']], ['c', 'mara', ['b']], ['d', 'mara']);

  it('walks requirements both ways', () => {
    expect([...ancestors(quests, 'c')].sort()).toEqual(['a', 'b']);
    expect([...descendants(quests, 'a')].sort()).toEqual(['b', 'c']);
  });

  it('refuses loops, itself and repeats', () => {
    expect(canRequire(quests, 'a', 'c')).toBe(false);
    expect(canRequire(quests, 'a', 'a')).toBe(false);
    expect(canRequire(quests, 'b', 'a')).toBe(false);
    expect(canRequire(quests, 'c', 'd')).toBe(true);
  });

  it('passes a deleted quest’s requirements on', () => {
    expect(rewireForDelete(quests, 'b')).toEqual(new Map([['c', ['a']]]));
    expect(rewireForDelete(quests, 'a')).toEqual(new Map([['b', []]]));
    const both = chain(['a', 'm'], ['b', 'm', ['a']], ['c', 'm', ['a', 'b']]);
    expect(rewireForDelete(both, 'b')).toEqual(new Map([['c', ['a']]]));
  });

  it('lays chains out by vendor lane, each quest right of what it needs', () => {
    const l = layoutChains(quests, ['kovacs', 'mara']);
    const at = (id: string) => l.cards.find((c) => c.id === id)!;
    expect(l.lanes.map((x) => x.vendor)).toEqual(['kovacs', 'mara']);
    expect([at('a').col, at('b').col, at('c').col]).toEqual([0, 1, 2]);
    expect(at('b').row).toBe(0);
    expect(new Set([at('a').row, at('c').row, at('d').row]).size).toBeGreaterThan(1);
    // An empty vendor still gets a lane.
    expect(layoutChains(quests, ['kovacs', 'mara', 'doc']).lanes.at(-1)).toMatchObject({
      vendor: 'doc',
      rows: 1,
    });
  });

  it('makes ids that are new and valid', () => {
    expect(newQuestId(() => false)).toMatch(/^q-[0-9a-f]{6}$/);
    expect(newObjectiveId(['o-0000'])).toMatch(/^o-[0-9a-f]{4}$/);
  });
});

describe('quest editor', () => {
  const make = (docs: ReadonlyMap<string, unknown> = questDocs()) => {
    const markers = new Map(mapIds().map((m) => [m, questMarkerIds(m) ?? []]));
    const zones = new Map(mapIds().map((m) => [m, mapZones(m) ?? []]));
    return new QuestEditor(
      docs,
      { vendors: loadVendors(), items: loadItems(), markers, zones, enemies: loadEnemies().types },
      '',
    );
  };

  it('adds every objective kind valid as it comes, and resets progress when its ask changes', () => {
    const e = make();
    const id = e.create({ vendor: [...loadVendors().keys()][0]! });
    for (const kind of OBJECTIVE_KINDS) {
      e.addObjective(kind);
      const problem = e.getState().problems.get(id);
      // Discover needs a zone drawn on some map; everything else is valid as added.
      if (kind !== 'discover') expect(problem, kind).toBeUndefined();
      else if (problem) e.edit((d) => d.objectives.pop());
    }
    const q = e.getState().quests.get(id)!;
    const at = q.objectives.findIndex((o) => o.type === 'eliminate');
    const before = q.objectives[at]!.id;
    e.editObjective(at, (o) => o.type === 'eliminate' && (o.count = 9));
    expect(e.getState().quests.get(id)!.objectives[at]!.id).toBe(before);
    e.editObjective(at, (o) => o.type === 'eliminate' && (o.targets = ['pmc']));
    expect(e.getState().quests.get(id)!.objectives[at]!.id).not.toBe(before);
    // Every edit checks all content: slow beside the rest of the suite.
  }, 30_000);

  it('opens content/quests with no problems', () => {
    const e = make();
    expect(e.getState().problem).toBeNull();
    expect(e.getState().quests.size).toBe(questDocs().size);
  });

  // A chain of its own, so these don't hang on which quests content holds: FIRST → SECOND,
  // and LOOSE standing alone (copies of the quests in content/quests, relinked).
  const FIRST = 'case-notes';
  const SECOND = 'shiny-stock';
  const LOOSE = 'loose-end';
  const chained = () => {
    const docs = new Map(questDocs()) as Map<string, Record<string, unknown>>;
    const second = docs.get(SECOND)!;
    docs.set(FIRST, { ...docs.get(FIRST)!, requires: undefined });
    docs.set(SECOND, { ...second, requires: [FIRST] });
    docs.set(LOOSE, { ...second, id: LOOSE, name: 'Loose end', requires: undefined });
    return make(docs);
  };

  it('renames without touching other quests', () => {
    const e = chained();
    e.select(FIRST);
    e.edit((q) => (q.name = 'Renamed'));
    expect(e.getState().unsaved).toEqual([FIRST]);
    expect(e.getState().quests.get(SECOND)!.requires).toEqual([FIRST]);
    expect(e.getState().problem).toBeNull();
  });

  it('deletes a quest in the middle of a chain without breaking it, and undoes', () => {
    const e = chained();
    // a quest after SECOND makes it the middle of a chain of three
    const last = e.create({ vendor: 'armorer', after: SECOND });
    e.remove(SECOND);
    const s = e.getState();
    expect(s.quests.has(SECOND)).toBe(false);
    expect(s.quests.get(last)!.requires).toEqual([FIRST]);
    expect(s.problem).toBeNull();
    expect(s.unsaved).toContain(SECOND);
    e.undo();
    expect(e.getState().quests.get(last)!.requires).toEqual([SECOND]);
  });

  it('makes a quest unlocked by another, for another vendor, that passes the checks', () => {
    const e = chained();
    // One not locked behind other quests (vendor `requires`), which would need those too.
    const vendor = [...loadVendors().values()].find(
      (v) => v.id !== 'guns-ammo-vendor' && !v.requires,
    )!.id;
    const id = e.create({ vendor, after: SECOND });
    const q = e.getState().quests.get(id)!;
    expect(q.vendor).toBe(vendor);
    expect(q.requires).toEqual([SECOND]);
    expect(e.getState().problem).toBeNull();
  });

  it('refuses a loop', () => {
    const e = chained();
    e.require(FIRST, SECOND);
    expect(e.getState().quests.get(FIRST)!.requires).toBeUndefined();
    expect(e.getState().message).toMatch(/loop/);
  });

  it('gives an objective a new id when what it asks for changes, not its count', () => {
    const e = make();
    e.select('shiny-stock');
    e.editObjective(0, (o) => o.type === 'handOver' && (o.count = 3));
    expect(e.getState().quests.get('shiny-stock')!.objectives[0]!.id).toBe('hand-over');
    e.retypeObjective(0, 'investigate');
    const o = e.getState().quests.get('shiny-stock')!.objectives[0]!;
    expect(o.type).toBe('investigate');
    expect(o.id).not.toBe('hand-over');
    expect(e.getState().problem).toBeNull();
  });

  it('inserts a new quest before one, taking its requirements', () => {
    const e = chained();
    const id = e.create({ vendor: 'armorer', before: SECOND });
    const s = e.getState();
    expect(s.quests.get(id)!.requires).toEqual([FIRST]);
    expect(s.quests.get(SECOND)!.requires).toEqual([id]);
    expect(s.problem).toBeNull();
    e.undo();
    expect(e.getState().quests.has(id)).toBe(false);
    expect(e.getState().quests.get(SECOND)!.requires).toEqual([FIRST]);
  });

  it('moves a quest before another in one step, closing the gap it left', () => {
    const e = chained();
    e.move(LOOSE, SECOND, 'before');
    const s = e.getState();
    expect(s.quests.get(LOOSE)!.requires).toEqual([FIRST]);
    expect(s.quests.get(SECOND)!.requires).toEqual([LOOSE]);
    expect(s.problem).toBeNull();
    e.undo();
    expect(e.getState().unsaved).toEqual([]);
  });

  it('moves a quest after another, its old dependents rewired', () => {
    const e = chained();
    e.move(LOOSE, SECOND, 'before');
    e.move(LOOSE, SECOND, 'after');
    const s = e.getState();
    expect(s.quests.get(SECOND)!.requires).toEqual([FIRST]);
    expect(s.quests.get(LOOSE)!.requires).toEqual([SECOND]);
    expect(s.problem).toBeNull();
  });

  it('sets several requirements at once, refusing a loop', () => {
    const e = chained();
    e.setRequires(SECOND, [FIRST, LOOSE]);
    expect(e.getState().quests.get(SECOND)!.requires).toEqual([FIRST, LOOSE]);
    e.setRequires(FIRST, [SECOND]);
    expect(e.getState().quests.get(FIRST)!.requires).toBeUndefined();
    expect(e.getState().message).toMatch(/loop/);
  });

  it('gives a quest to another vendor, keeping its links', () => {
    const e = chained();
    e.setVendor(SECOND, 'medic');
    const q = e.getState().quests.get(SECOND)!;
    expect(q.vendor).toBe('medic');
    expect(q.requires).toEqual([FIRST]);
  });
});
