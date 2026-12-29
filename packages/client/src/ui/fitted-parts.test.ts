import { createItem, type Item } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { loadItems } from '../content';
import { fittedParts } from './fitted-parts';

const items = loadItems();

describe('fittedParts', () => {
  it('names what tells two copies of a gun apart', () => {
    const bare = createItem(items, 'm416');
    const optic = [...items.values()].find((d) => d.type === 'attachment' && d.slot === 'optic')!;
    const fitted: Item = {
      ...bare,
      attachments: { ...bare.attachments!, optic: optic.id },
    };
    expect(fittedParts(items, bare)).toEqual([]);
    expect(fittedParts(items, fitted)).toEqual([optic.name]);
  });
});
