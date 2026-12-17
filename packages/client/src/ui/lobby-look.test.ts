import type { Character, WeaponState } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { lobbyLook, standing } from './lobby-look';

const gun = (item: string): WeaponState => ({ item }) as unknown as WeaponState;

/** Only the slots the hand reads; the rest of the gear doesn't matter here. */
function gear(g: Partial<Character['gear']>): Character['gear'] {
  return {
    primary1: null,
    primary2: null,
    sidearm: null,
    knife: { item: 'knife' },
    hand: 'knife',
    ...g,
  } as unknown as Character['gear'];
}

const handOf = (g: Partial<Character['gear']>) => lobbyLook(standing(gear(g))).gear.hand;

describe('lobbyLook', () => {
  it('holds a gun just equipped even when the saved hand is the knife', () => {
    expect(handOf({ primary1: gun('m416') })).toBe('primary1');
    expect(handOf({ primary2: gun('m416') })).toBe('primary2');
    expect(handOf({ sidearm: gun('pistol') })).toBe('sidearm');
  });

  it('keeps the gun in hand when that slot holds one', () => {
    expect(handOf({ primary1: gun('a'), sidearm: gun('b'), hand: 'sidearm' })).toBe('sidearm');
  });

  it('moves off an emptied slot to the first gun carried', () => {
    expect(handOf({ primary2: gun('a'), hand: 'primary1' })).toBe('primary2');
  });

  it('holds the knife only with no gun', () => {
    expect(handOf({ hand: 'primary1' })).toBe('knife');
  });
});
