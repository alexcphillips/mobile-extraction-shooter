// Each of loot-check's errors fires on a made-up world built to break it, a clean world
// passes, and a keep entry with a reason silences it (LB-1).
import { describe, expect, it } from 'vitest';
import { checkLoot } from './loot-check.mjs';

const LIMITS = {
  oftenRolls: 3,
  fewItems: 8,
  medianHigh: 2.5,
  medianLow: 0.25,
  medianGroup: 6,
  overflowShare: 0.01,
  kindShare: 0.4,
  kindMin: 1,
  barterFound: { 2: 0.25, 3: 0.1 },
};
const loot = (id, rarity, value, category = 'Household') => ({
  id,
  type: 'loot',
  rarity,
  value,
  category,
});
const ids = (n, p = 'i') => Array.from({ length: n }, (_, k) => `${p}${k}`);

/** Ten cheap commons in one big table, rolled by one map: nothing wrong. */
function world() {
  const items = new Map(ids(10).map((id, k) => [id, loot(id, 'common', 300 + k)]));
  const tables = new Map([
    ['big', { id: 'big', items: ids(10).map((item, k) => ({ item, weight: 10 - k })) }],
  ]);
  const map = {
    id: 'm',
    volume: true,
    itemRolls: new Map(ids(10).map((id) => [id, 1])),
    tableRolls: new Map([['big', 10]]),
    kindItems: new Map(),
    itemMarkers: new Map(ids(10).map((id) => [id, 5])),
    bodyItems: new Set(),
  };
  return { items, tables, maps: [map] };
}
const codes = (r) => r.errors.map((e) => e.code);

describe('loot-check', () => {
  it('passes a clean world', () => {
    const r = checkLoot(world(), {}, LIMITS);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('errs on a Hangar cost item no live map rolls and no vendor sells; warns on one a live map misses', () => {
    const w = world();
    w.items.set('core', loot('core', 'mythic', 900000));
    w.items.set('gem', loot('gem', 'epic', 50000));
    w.tables.get('big').items.push({ item: 'core', weight: 0 }, { item: 'gem', weight: 0 });
    w.maps.push({ ...w.maps[0], id: 'n', itemRolls: new Map([['i0', 1]]) });
    w.maps.push({ ...w.maps[0], id: 'tut', volume: false, itemRolls: new Map([['core', 1]]) });
    w.hangar = [
      {
        id: 'grid',
        levels: [
          {
            cost: [
              { item: 'core', count: 1 },
              { item: 'i1', count: 2 },
            ],
          },
        ],
      },
    ];
    const keep = { 'no-table': {}, 'never-rolled': { core: 'x', gem: 'x' } };
    const r = checkLoot(w, keep, LIMITS);
    expect(codes(r)).toEqual(['hangar-unobtainable']);
    expect(r.warnings.filter((x) => x.code === 'hangar-off-map').map((x) => x.msg)).toEqual([
      "i1: grid L1 needs it, but n can't roll it",
    ]);
    w.sold = new Map([['core', 'fence']]);
    expect(codes(checkLoot(w, keep, LIMITS))).toEqual([]);
  });

  it('errs on a loot item no table holds', () => {
    const w = world();
    w.items.set('lost', loot('lost', 'common', 500));
    expect(codes(checkLoot(w, {}, LIMITS))).toEqual(['no-table']);
    expect(codes(checkLoot(w, { 'no-table': { lost: 'vendor only' } }, LIMITS))).toEqual([]);
  });

  it("errs on an item too big for a container kind's grid either way round", () => {
    const w = world();
    w.items.set('i0', { ...w.items.get('i0'), size: [3, 1] }); // fits a 1×3 turned
    w.items.set('i1', { ...w.items.get('i1'), size: [2, 2] }); // fits nothing 1 wide
    w.maps[0].kindItems.set(
      'coat',
      new Map([
        ['i0', 0.5],
        ['i1', 0.5],
      ]),
    );
    w.kinds = new Map([['coat', { id: 'coat', grid: [1, 3] }]]);
    const r = checkLoot(w, {}, LIMITS);
    expect(codes(r)).toEqual(['fit']);
    expect(r.errors[0].msg).toContain('i1 2×2');
    expect(r.errors[0].msg).not.toContain('i0');
    expect(
      codes(checkLoot(w, { fit: { coat: { i1: 'drawn bigger than it is' } } }, LIMITS)),
    ).toEqual([]);
  });

  it('errs on an item in a table no map rolls, and on that table', () => {
    const w = world();
    w.items.set('shelved', loot('shelved', 'rare', 5000));
    w.tables.set('shelf', { id: 'shelf', items: [{ item: 'shelved', weight: 1 }] });
    expect(codes(checkLoot(w, {}, LIMITS)).sort()).toEqual(['never-rolled', 'unrolled-table']);
  });

  it('errs on a place rolled often that draws on too few items', () => {
    const w = world();
    const short = (id, from) =>
      w.tables.set(id, { id, items: ids(4).map((_, k) => ({ item: `i${from + k}`, weight: 1 })) });
    short('fridge', 0);
    short('pantry', 4);
    w.maps[0].tableRolls.set('fridge', 3).set('pantry', 3);
    w.maps[0].sources = [{ id: 'kind fridge', tables: ['fridge'], rolls: 3 }];
    expect(codes(checkLoot(w, {}, LIMITS))).toEqual(['few-items']);
    expect(
      codes(checkLoot(w, { 'few-items': { 'kind fridge': 'short by nature' } }, LIMITS)),
    ).toEqual([]);
    // rolled less often, it's fine
    w.maps[0].sources = [{ id: 'kind fridge', tables: ['fridge'], rolls: 2.9 }];
    expect(codes(checkLoot(w, {}, LIMITS))).toEqual([]);
    // two short tables in one blend hold eight between them: the blend is judged, not the table
    w.maps[0].sources = [{ id: 'blend kitchen', tables: ['fridge', 'pantry'], rolls: 9 }];
    expect(codes(checkLoot(w, {}, LIMITS))).toEqual([]);
    // the same item in both tables counts once
    short('pantry', 2);
    expect(codes(checkLoot(w, {}, LIMITS))).toEqual(['few-items']);
  });

  it('errs on a pricier item weighted above a cheaper one of its rarity', () => {
    const w = world();
    w.tables.get('big').items[9].weight = 20; // i9 is the priciest
    const r = checkLoot(w, {}, LIMITS);
    expect(new Set(codes(r))).toEqual(new Set(['pricier-likelier']));
    // across rarities nothing is implied
    w.items.set('i9', loot('i9', 'uncommon', 2000));
    expect(codes(checkLoot(w, {}, LIMITS))).toEqual([]);
  });

  it('leaves gear out of the weight rule', () => {
    const w = world();
    w.items.set('i9', { id: 'i9', type: 'ammo', rarity: 'common', value: 9999 });
    w.tables.get('big').items[9].weight = 20;
    expect(codes(checkLoot(w, {}, LIMITS))).toEqual([]);
  });

  it('errs on a map whose containers or spots write out their own mix', () => {
    const w = world();
    w.maps[0].ownMixes = ['desk-1'];
    expect(codes(checkLoot(w, {}, LIMITS))).toEqual(['own-mix']);
  });

  it('errs when a map rolls an item kept off it', () => {
    const keep = { 'off-map': { m: { i0: 'not in a town' } } };
    expect(codes(checkLoot(world(), keep, LIMITS))).toEqual(['off-map']);
  });

  it('judges an item against its own rarity and category, on its own map', () => {
    const w = world();
    // six scarce factory parts beside ten common household items: fine among themselves
    for (const id of ids(6, 'f')) {
      w.items.set(id, loot(id, 'common', 500, 'Industrial'));
      w.tables.get('big').items.push({ item: id, weight: 0 });
      w.maps[0].itemRolls.set(id, 0.1);
      w.maps[0].itemMarkers.set(id, 5);
    }
    // a second map where one of them is common: only that map warns, and names itself
    w.maps.push({
      ...w.maps[0],
      id: 'n',
      itemRolls: new Map([...w.maps[0].itemRolls, ['f0', 1]]),
    });
    const med = checkLoot(w, {}, LIMITS).warnings.filter((x) => x.code === 'median');
    expect(med.map((x) => x.msg.split(':')[0])).toEqual(['n']);
    expect(med[0].msg).toContain('f0');
    // a reason kept for one map excuses the item there only
    const kept = (map) => checkLoot(w, { median: { [map]: { f0: 'wanted' } } }, LIMITS).warnings;
    expect(kept('n').filter((x) => x.code === 'median')).toEqual([]);
    expect(kept('m').filter((x) => x.code === 'median')).toHaveLength(1);
    // and a group of fewer than medianGroup items isn't judged at all
    for (const id of ids(3, 'f')) (w.maps[1].itemRolls.delete(id), w.maps[0].itemRolls.delete(id));
    w.maps[1].itemRolls.set('f3', 1);
    expect(checkLoot(w, {}, LIMITS).warnings.filter((x) => x.code === 'median')).toEqual([]);
  });

  it('errs on a barter input found too rarely for its vendor level, unless it is sold for cash', () => {
    const w = world();
    w.maps[0].foundRolls = new Map([
      ['i0', 0.2],
      ['i1', 0.05],
    ]);
    // the best live map counts, the tutorial doesn't, and nor do bodies (itemRolls is 1)
    w.maps.push({ ...w.maps[0], id: 'n', foundRolls: new Map([['i2', 0.3]]) });
    w.maps.push({ ...w.maps[0], id: 'tut', volume: false, foundRolls: new Map([['i3', 9]]) });
    const offer = (level, item) => ({ item: `gun-${level}-${item}`, level, barter: [{ item }] });
    w.vendors = [
      {
        id: 'v',
        sells: [
          ...['i0', 'i1', 'i2', 'i3', 'i4'].flatMap((i) => [2, 3, 4].map((l) => offer(l, i))),
          { item: 'i4' },
        ],
      },
    ];
    const got = (keep) =>
      checkLoot(w, keep, LIMITS)
        .errors.filter((e) => e.code === 'barter-too-rare')
        .map((e) => e.msg.match(/gun-\S+/)[0]);
    const bad = ['gun-2-i0', 'gun-2-i1', 'gun-3-i1', 'gun-2-i3', 'gun-3-i3', 'gun-4-i3'];
    expect(got({})).toEqual(bad);
    expect(got({ 'barter-too-rare': { 'gun-2-i0': { i0: 'on purpose' } } })).toEqual(bad.slice(1));
  });

  it('warns on a container that loses items to a full grid, on a judged map only', () => {
    const w = world();
    const over = (share) => ({
      kind: 'safe',
      grid: [3, 3],
      tables: ['big'],
      placed: 2,
      example: 's1',
      share,
    });
    w.maps[0].overflows = [over(0.3), { ...over(0.001), kind: 'bag' }];
    w.maps.push({ ...w.maps[0], id: 'tut', volume: false, overflows: [over(0.9)] });
    const got = (keep) => checkLoot(w, keep, LIMITS).warnings.filter((x) => x.code === 'overflow');
    expect(got({}).map((x) => x.msg.split(' (')[0])).toEqual(['m safe']);
    expect(got({ overflow: { m: { safe: 'small on purpose' } } })).toEqual([]);
  });

  it('warns on an item far from its rarity median, a box with one item, a category off its band, one spot', () => {
    const w = world();
    w.maps[0].itemRolls.set('i0', 5); // 5x the median
    w.maps[0].kindItems.set(
      'crate',
      new Map([
        ['i1', 3],
        ['i2', 1],
      ]),
    );
    w.maps[0].itemMarkers.set('i3', 1);
    const keep = {
      'category-bands': { m: { Household: [0, 0.5] } },
      'rarity-targets': { m: { common: [0, 1] } },
    };
    const warned = checkLoot(w, keep, LIMITS).warnings.map((x) => x.code);
    expect(new Set(warned)).toEqual(
      new Set(['median', 'kind-share', 'category-band', 'rarity-target', 'one-spot']),
    );
  });
});
