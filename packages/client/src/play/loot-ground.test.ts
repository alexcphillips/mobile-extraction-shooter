import type { GroundItem } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { groundIndex } from './loot';

const at = (id: number) => ({ id }) as GroundItem;

describe('groundIndex', () => {
  const g = at(2);
  const found = { g, index: 1 };

  it('follows the item when others come into or go out of range', () => {
    expect(groundIndex([at(1), g, at(3)], found)).toBe(1);
    expect(groundIndex([g, at(3)], found)).toBe(0);
    expect(groundIndex([at(1), at(4), at(5), g], found)).toBe(3);
  });

  it('is -1 once the item is taken', () => {
    expect(groundIndex([at(1), at(3)], found)).toBe(-1);
    expect(groundIndex([], found)).toBe(-1);
  });
});
