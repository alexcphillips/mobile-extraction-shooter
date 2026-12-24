import { describe, expect, it } from 'vitest';
import { cleanUi } from './raid-ui';

describe("a player's word of their screens (Phase 7)", () => {
  it('keeps what is known and nothing else', () => {
    expect(cleanUi({ screen: null, picker: null })).toEqual({ screen: null, picker: null });
    expect(cleanUi({})).toEqual({ screen: null, picker: null });
    expect(
      cleanUi({
        screen: { tab: 'inventory', target: { kind: 'container', id: 'crate-3', x: 1 }, more: 1 },
        picker: 'heal',
        html: '<b>',
      }),
    ).toEqual({
      screen: { tab: 'inventory', target: { kind: 'container', id: 'crate-3' } },
      picker: 'heal',
    });
    expect(cleanUi({ screen: { tab: 'map' }, picker: 'x' })).toEqual({
      screen: { tab: 'map', target: null },
      picker: null,
    });
    expect(cleanUi({ screen: { tab: 'quests', target: { kind: 'body', id: 12 } } })?.screen).toEqual(
      { tab: 'quests', target: { kind: 'body', id: 12 } },
    );
  });

  it('refuses what is not one', () => {
    for (const bad of [
      null,
      'open',
      { screen: 'inventory' },
      { screen: { tab: 'stash', target: null } },
      { screen: { tab: 'inventory', target: { kind: 'body', id: 'x' } } },
      { screen: { tab: 'inventory', target: { kind: 'container', id: 'a'.repeat(200) } } },
      { screen: { tab: 'inventory', target: { kind: 'vault' } } },
    ])
      expect(cleanUi(bad)).toBeNull();
  });
});
