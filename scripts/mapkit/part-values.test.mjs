import { describe, expect, it } from 'vitest';
import { contentDir } from './loot-math.mjs';
import { PRICED_SLOTS, partLevel, partStrength, partValue } from './part-values.mjs';

const items = contentDir('items');
const parts = items.filter((d) => d.type === 'attachment');
const priced = parts.filter((d) => PRICED_SLOTS.includes(d.slot));
const vendor = contentDir('vendors').find((v) => v.id === 'attachments-vendor');
const level = new Map(vendor.sells.map((o) => [o.item, o.level ?? 1]));
const fits = (d, gun) =>
  gun.slots?.includes(d.slot === 'rail' ? 'rightRail' : d.slot) &&
  ((!d.platforms && !d.weapons && !d.classes) ||
    d.platforms?.includes(gun.platform) ||
    d.weapons?.includes(gun.id) ||
    d.classes?.includes(gun.class));

describe('what attachments are worth', () => {
  it('more of a stat is worth more, and a cost takes some of it back', () => {
    const s = (mods) => partStrength({ mods });
    expect(s({ recoilUp: -4 })).toBeGreaterThan(2 * s({ recoilUp: -2 }));
    expect(s({ recoilUp: -4, handling: -3 })).toBeLessThan(s({ recoilUp: -4 }));
    expect(s({ handling: 6, recoilUp: 2 })).toBeLessThan(s({ handling: 6 }));
  });

  it('every part costs what its strength says (scripts/part-values.mjs --write)', () => {
    const off = priced
      .filter((d) => d.value !== partValue(d))
      .map((d) => `${d.id} ${d.value}, not ${partValue(d)}`);
    expect(off).toEqual([]);
  });

  it('a part is sold from the level its price says, but for the basics at level 1', () => {
    const off = priced
      .filter(
        (d) => level.has(d.id) && level.get(d.id) > 1 && level.get(d.id) !== partLevel(d.value),
      )
      .map((d) => `${d.id} is level ${level.get(d.id)}, not ${partLevel(d.value)}`);
    expect(off).toEqual([]);
  });

  it('level 1 sells a gun at most one part a slot, and two sights (the user’s call)', () => {
    const basics = parts.filter((d) => level.get(d.id) === 1);
    expect(basics.length).toBeGreaterThan(0);
    for (const gun of items.filter((d) => d.type === 'weapon'))
      for (const slot of new Set(basics.map((d) => d.slot))) {
        const on = basics.filter((d) => d.slot === slot && fits(d, gun)).map((d) => d.id);
        expect(on.length, `${gun.id} ${slot}: ${on}`).toBeLessThanOrEqual(slot === 'optic' ? 2 : 1);
      }
  });

  it('no part takes off much recoil and adds handling too, but a kit filling two slots', () => {
    const free = priced
      .filter((d) => !d.model.foregrip)
      .filter((d) => (d.mods?.recoilUp ?? 0) <= -3 && (d.mods?.handling ?? 0) > 0);
    expect(free.map((d) => d.id)).toEqual([]);
  });
});
