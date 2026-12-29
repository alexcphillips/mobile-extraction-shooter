import type { ItemDb, ItemDef } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { matcher } from './pieces';

const items = new Map(
  [
    { id: 'sight', name: 'Hedgerow 4× sight', type: 'attachment' },
    { id: 'round', name: '7.62×39 mm BP', shortName: '7.62 BP', type: 'ammo' },
    { id: 'clock', name: 'Alarm clock', type: 'loot', category: 'Household' },
    { id: 'chip', name: 'Memory chip', type: 'loot', category: 'Electronics' },
  ].map((d) => [d.id, d as unknown as ItemDef]),
) as unknown as ItemDb;

const found = (...args: Parameters<typeof matcher>): string[] =>
  [...items.keys()].filter(matcher(...args));

describe('the market search and category filter', () => {
  it('finds every word in any order, with x typed for ×', () => {
    expect(found(items, 'bp 7.62x39')).toEqual(['round']);
    expect(found(items, ' 4X ')).toEqual(['sight']);
  });

  it('narrows by category, and loot by its own category', () => {
    expect(found(items, '', 'parts')).toEqual(['sight']);
    expect(found(items, '', 'loot')).toEqual(['clock', 'chip']);
    expect(found(items, '', 'loot', 'Electronics')).toEqual(['chip']);
    expect(found(items, 'clock', 'loot', 'Electronics')).toEqual([]);
  });

  it('shows everything unfiltered, and never an item that is gone from content', () => {
    expect(found(items, '')).toHaveLength(items.size);
    expect(matcher(items, '')('retired')).toBe(false);
  });
});
