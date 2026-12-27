import { turnInReady, type HangarModuleDef, type Profile, type ProfileResponse } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { loadHangar } from '../content';
import { hangarLine } from './hangar-text';

describe('the Hangar page (H3)', () => {
  it('loads the modules in order', () => {
    const modules = [...loadHangar().values()];
    expect(modules[0]!.id).toBe('power-grid');
    const orders = modules.map((m) => m.order ?? 0);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
  });

  it('counts the modules built', () => {
    const profile = { hangar: { 'power-grid': 1 }, stash: [] } as unknown as Profile;
    const me = { profile, now: 0 } as ProfileResponse;
    expect(hangarLine([...loadHangar().values()], me)).toBe('1 of 3 modules built');
  });

  it("leads with the stash's items a next level takes, each once", () => {
    const modules = [
      {
        id: 'a',
        name: 'A',
        levels: [{ cost: [{ item: 'bolts', count: 2 }] }, { cost: [{ item: 'tape', count: 1 }] }],
      },
      {
        id: 'b',
        name: 'B',
        levels: [
          {
            cost: [
              { item: 'bolts', count: 1 },
              { item: 'wire', count: 1 },
            ],
          },
        ],
      },
    ] as unknown as HangarModuleDef[];
    const held = (item: string) => ({ x: 0, y: 0, item: { item, count: 1 } });
    const profile = {
      hangar: {},
      stash: [{ w: 4, h: 4, items: [held('bolts'), held('tape'), held('wire')] }],
    } as unknown as Profile;
    const me = { profile, now: 0 } as ProfileResponse;
    // Tape is a later level's, so it doesn't count; bolts count once for both modules.
    expect(turnInReady(profile, modules).sort()).toEqual(['bolts', 'wire']);
    expect(hangarLine(modules, me)).toBe('2 items to turn in');
    // What's all turned in no longer counts, nor a module at its top level.
    profile.turnedIn = { b: { wire: 1 } };
    profile.hangar = { a: 2 };
    expect(turnInReady(profile, modules)).toEqual(['bolts']);
    expect(turnInReady(profile, [modules[0]!])).toEqual([]);
    expect(hangarLine(modules, me)).toBe('1 item to turn in');
  });
});
