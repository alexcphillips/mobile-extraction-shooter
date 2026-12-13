import { describe, expect, it } from 'vitest';
import type { PlayerInput } from '../sim/state';
import { mergeInputs } from './inputs';

const input = (over: Partial<PlayerInput> = {}): PlayerInput => ({
  moveX: 0,
  moveY: 0,
  yaw: 0,
  pitch: 0,
  sprint: false,
  crouch: false,
  jump: false,
  fire: false,
  aim: false,
  reload: false,
  ...over,
});

describe('mergeInputs', () => {
  it('keeps the latest stick and look, any press, and every inventory action', () => {
    const a = {
      type: 'rotate',
      at: { owner: { kind: 'self' }, grid: 'pockets', index: 0, item: 'x' },
    } as const;
    const merged = mergeInputs(
      [
        input({ moveY: 1, jump: true, inventory: [a] }),
        input({ moveY: 0.5, yaw: 2, draw: 'sidearm', inventory: [a] }),
      ],
      null,
    )!;
    expect(merged).toMatchObject({ moveY: 0.5, yaw: 2, jump: true, draw: 'sidearm' });
    expect(merged.inventory).toHaveLength(2);
  });

  it('keeps a search pressed in any input of a batch', () => {
    const merged = mergeInputs([input({ search: 'desk' }), input()], null)!;
    expect(merged.search).toBe('desk');
  });

  it('repeats the last input without its presses when nothing new came', () => {
    const last = input({ moveY: 1, fire: true, jump: true, door: 3, search: 'desk' });
    expect(mergeInputs([], last)).toMatchObject({
      moveY: 1,
      fire: true,
      jump: false,
      door: null,
      search: null,
    });
    expect(mergeInputs([], null)).toBeNull();
  });

  it("doesn't throw twice when nothing new came, but keeps holding the use button", () => {
    const last = input({ throw: true, investigate: true });
    // investigate is held at quest spots: it carries on till an input lets it go.
    expect(mergeInputs([], last)).toMatchObject({ throw: false, investigate: true });
  });

  it('keeps a throw or investigate pressed before the latest input', () => {
    const merged = mergeInputs(
      [input({ throw: true, investigate: true, door: 0 }), input()],
      null,
    )!;
    expect(merged).toMatchObject({ throw: true, investigate: true, door: 0 });
  });
});
