import { afterEach, expect, test, vi } from 'vitest';
import { createItem } from '@mes/shared';
import { loadItems } from '../content';

/** Every renderer made, each with a context the test can take away. */
const made: { lost: boolean }[] = [];
vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    lost = false;
    domElement = { toDataURL: () => (this.lost ? 'blank' : `drawn by ${made.length}`) };
    constructor() {
      made.push(this);
    }
    getContext = () => ({ isContextLost: () => this.lost });
    setPixelRatio = () => {};
    setSize = () => {};
    setClearColor = () => {};
    render = () => {};
    dispose = () => {};
  },
}));

afterEach(() => vi.unstubAllGlobals());

test('a dropped WebGL context never leaves a blank picture: a new one draws it', async () => {
  vi.stubGlobal('document', { createElement: () => ({}) });
  const { itemPortrait } = await import('./item-portrait');
  const items = loadItems();
  const [a, b] = [...items.keys()];
  expect(itemPortrait(items, createItem(items, a!))).toBe('drawn by 1');
  made[0]!.lost = true;
  expect(itemPortrait(items, createItem(items, b!))).toBe('drawn by 2');
  // What was drawn before is kept.
  expect(itemPortrait(items, createItem(items, a!))).toBe('drawn by 1');
});
