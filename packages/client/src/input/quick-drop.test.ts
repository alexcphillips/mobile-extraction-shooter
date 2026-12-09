import { describe, expect, it } from 'vitest';
import { quickDropPress } from './quick-drop';

const none = new Set<string>();
const press = (o: object = {}) => ({
  pointerType: 'mouse',
  button: 0,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...o,
});

describe('quick drop press', () => {
  it('is Cmd+click on a Mac and Ctrl+click elsewhere by default', () => {
    expect(quickDropPress(['Mod'], press({ metaKey: true }), none, true)).toBe(true);
    expect(quickDropPress(['Mod'], press({ ctrlKey: true }), none, true)).toBe(false);
    expect(quickDropPress(['Mod'], press({ ctrlKey: true }), none, false)).toBe(true);
    expect(quickDropPress(['Mod'], press(), none, true)).toBe(false);
  });

  it('takes an ordinary key held, or a mouse button alone', () => {
    expect(quickDropPress(['KeyZ'], press(), new Set(['KeyZ']), true)).toBe(true);
    expect(quickDropPress(['KeyZ'], press(), none, true)).toBe(false);
    expect(quickDropPress(['Mouse1'], press({ button: 1 }), none, true)).toBe(true);
  });

  it('is never a plain left click, a touch, or anything when unbound', () => {
    expect(quickDropPress(['Mouse0'], press(), none, true)).toBe(false);
    const touch = press({ pointerType: 'touch', metaKey: true });
    expect(quickDropPress(['Mod'], touch, none, true)).toBe(false);
    expect(quickDropPress([], press({ metaKey: true }), none, true)).toBe(false);
  });
});
