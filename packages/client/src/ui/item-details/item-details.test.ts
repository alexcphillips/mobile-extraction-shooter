import { createItem, whyNoFit, type AttachmentDef } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { loadItems, loadQuests } from '../../content';
import { buttonShows, gridButtons } from './buttons';
import type { PanelButton, PanelContext } from './section';
import { sectionFor } from './types';
import { effects, fitsText } from './types/attachment';
import { medEffects } from './types/med';
import { efficiencyTip, repairEffects, repairParts } from './types/repair';

/*
 * The item panel's rules (features/item-details.md → How it's built): only pieces carry
 * markup and styles, so a type file that adds its own fails here; and the button rules.
 */

/** Every type file's source, by path. */
const typeFiles = import.meta.glob<string>(['./types/*.ts', './types/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** A type file's own markup: a class name, inline styles, or a raw DOM element. */
const OWN_MARKUP =
  /\bclassName\s*=|\bstyle\s*=\s*\{|<(div|span|p|section|ul|li|dl|dt|dd|h\d|button|img|i|b)\b/;

describe('item panel type files', () => {
  const files = Object.keys(typeFiles).filter((f) => !f.includes('.test.'));

  it('has type files to check', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s only picks and feeds pieces', (file) => {
    const lines = typeFiles[file]!.split('\n');
    const own = lines
      .map((line, i) => [i + 1, line] as const)
      .filter(([, line]) => OWN_MARKUP.test(line))
      .map(([n, line]) => `${file}:${n}: ${line.trim()}`);
    expect(own, 'build it as a piece in pieces/ instead').toEqual([]);
  });

  it('catches a class name, a style and a raw element', () => {
    expect(OWN_MARKUP.test('<Thing className="x" />')).toBe(true);
    expect(OWN_MARKUP.test('<Thing style={{ color: "red" }} />')).toBe(true);
    expect(OWN_MARKUP.test('return <div>')).toBe(true);
    expect(OWN_MARKUP.test('<FactList lines={lines} />')).toBe(false);
  });
});

/** Every file in the panel's folder, so a removed one can't come back unnoticed. */
const panelFiles = Object.keys(import.meta.glob(['./*.ts', './*.tsx']));

describe('every item type has its own section', () => {
  const items = loadItems();
  const quests = [...loadQuests().values()];

  it('keeps no legacy rows file', () => {
    expect(panelFiles.filter((f) => /legacy/i.test(f))).toEqual([]);
  });

  it.each([...items.keys()])('%s gets a type section with buttons', (id) => {
    const def = items.get(id)!;
    const ctx: PanelContext = {
      items,
      item: createItem(items, id),
      def,
      quests,
      inRaid: false,
      own: undefined,
      player: undefined,
      view: null,
      open: () => {},
      close: () => {},
      show: () => {},
    };
    expect(() => sectionFor(ctx)).not.toThrow();
  });
});

describe('buttonShows', () => {
  const b = (o: Partial<PanelButton>): PanelButton => ({ id: 'x', label: 'X', icon: 'list', ...o });

  it('hides out-of-raid buttons in a raid, and shows them out of one', () => {
    expect(buttonShows(b({ outOfRaid: true }), true)).toBe('hidden');
    expect(buttonShows(b({ outOfRaid: true }), false)).toBe('shown');
  });

  it('hides in-raid buttons (Drop) out of a raid', () => {
    expect(buttonShows(b({ inRaid: true }), false)).toBe('hidden');
    expect(buttonShows(b({ inRaid: true }), true)).toBe('shown');
  });

  it('grays a button that says why it cannot act', () => {
    expect(buttonShows(b({ why: 'No room beside it' }), false)).toBe('grayed');
    expect(buttonShows(b({ why: 'Empty it first', outOfRaid: true }), true)).toBe('hidden');
  });
});

describe('gridButtons', () => {
  const sell: PanelButton = { id: 'sell', label: 'Sell', icon: 'market', outOfRaid: true };
  const usage: PanelButton = { id: 'usage', label: 'Usage', icon: 'usage' };
  const drop: PanelButton = { id: 'drop', label: 'Drop', icon: 'drop', inRaid: true };

  it('keeps an empty cell inside the grid, so the layout holds', () => {
    expect(gridButtons([usage, null, drop], true)).toEqual([usage, null, drop]);
  });

  it('trims empty cells left at the end', () => {
    expect(gridButtons([sell, usage, null, drop], false)).toEqual([sell, usage]);
  });

  it('drops hidden buttons', () => {
    expect(gridButtons([sell, usage, drop], true)).toEqual([usage, drop]);
  });
});

describe('attachment panel (ID-11)', () => {
  const items = loadItems();
  const part = (id: string) => items.get(id) as AttachmentDef;

  it('says what a part fits broadly, naming only a few guns', () => {
    expect(fitsText(items, part('vertical-support-grip'))).toBe('Any gun with a foregrip slot');
    expect(fitsText(items, part('mag-mp7-40'))).toBe('MP7');
    expect(fitsText(items, part('field-suppressor'))).toBe(
      'Any gun with a muzzle slot but shotguns',
    );
    for (const d of items.values())
      if (d.type === 'attachment')
        expect((fitsText(items, d).match(/,/g) ?? []).length, d.id).toBeLessThanOrEqual(3);
  });

  it('says a gun without an optic slot has none, and never lists it under Fits', () => {
    const holo = part('holographic-sight');
    expect(whyNoFit(items, { item: 'uzi' }, holo)).toBe('The Uzi has no optic slot');
    expect(whyNoFit(items, { item: 'uzi-pro' }, holo)).toBeNull();
    expect(fitsText(items, holo)).toMatch(/^Any gun with an optic slot/);
  });

  it('lists good changes first, each with 1 to 5 bars', () => {
    const rows = effects(items, part('field-suppressor'));
    const tones = rows.map((r) => r.tone);
    expect(tones).toEqual([...tones].sort((a, b) => (a === b ? 0 : a === 'gain' ? -1 : 1)));
    expect(rows.find((r) => r.label === 'Loudness')).toMatchObject({ tone: 'gain', bars: 5 });
    for (const r of rows) expect(r.bars).toBeGreaterThanOrEqual(1);
  });

  it('counts a magazine part’s extra rounds over the gun’s own', () => {
    expect(effects(items, part('mag-mp7-40')).find((r) => r.label === 'Rounds')?.value).toBe('+10');
  });
});

describe('med panel (ID-12)', () => {
  const items = loadItems();
  const meds = [...items.values()].filter(
    (d): d is Parameters<typeof medEffects>[0] => d.type === 'med',
  );

  it('starts with the activation time and never promises a stop to bleeding it lacks', () => {
    expect(meds.length).toBeGreaterThan(0);
    for (const m of meds) {
      const rows = medEffects(m);
      expect(rows[0]!.label, m.id).toBe('Activation time');
      const stops = rows.some((r) => r.label === 'Stops bleeding');
      expect(stops, m.id).toBe(m.effect === 'bandage' || m.bleedCost !== undefined);
    }
  });
});

describe('repair kit panel (ID-14)', () => {
  const kits = [...loadItems().values()].filter(
    (d): d is Parameters<typeof repairEffects>[0] => d.type === 'repair',
  );

  it('names the parts of its own kind, and its efficiency tip adds up to the whole repair', () => {
    expect(new Set(kits.map((k) => k.repairs))).toEqual(new Set(['body', 'helmet']));
    for (const k of kits) {
      expect(
        repairEffects(k).map((r) => r.label),
        k.id,
      ).toEqual(['Activation time', 'Recovers durability']);
      expect(repairParts(k).value, k.id).toBe(
        k.repairs === 'body' ? 'Chest armor' : 'Helmets and visors',
      );
    }
    expect(efficiencyTip(0.9)).toContain('90% of each repair stays; the other 10%');
    expect(efficiencyTip(1)).toContain('nothing comes off the max');
  });
});
