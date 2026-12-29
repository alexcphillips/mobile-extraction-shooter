import { NO_UI, RECORDING_VERSION, type RecOp, type Recording } from '@mes/shared';
import { describe, expect, it } from 'vitest';
import { screenAt, screensOf } from './screens';

const rec = (ops: RecOp[]): Recording => ({
  v: RECORDING_VERSION,
  build: 'b',
  map: 'flat',
  start: { how: 'begin', seed: 1, seconds: 600 },
  ops,
});

describe('the screens open in a recording', () => {
  it('are read off what was searched, where the recording says no screens', () => {
    const s = screensOf(
      rec([
        ['i', 0, { looting: null }],
        0,
        ['i', 0, { looting: 'c:crate' }],
        0,
        ['i', 0, { moveX: 1 }],
        0,
        ['i', 0, { looting: 'b:12' }],
        0,
        ['i', 0, { _: ['looting'] }],
        0,
      ]),
    );
    const at = (tick: number): unknown => screenAt(s, 0, tick).screen?.target ?? null;
    expect([1, 2, 3, 4, 5].map(at)).toEqual([
      null,
      { kind: 'container', id: 'crate' },
      { kind: 'container', id: 'crate' },
      { kind: 'body', id: 12 },
      null,
    ]);
    expect(screenAt(s, 1, 3)).toEqual(NO_UI);
  });

  it('are what the player said, where it does', () => {
    const map = { screen: { tab: 'map', target: null }, picker: null } as const;
    const s = screensOf(rec([['i', 0, { looting: 'c:crate' }], 0, ['u', 0, map], 0]));
    expect(screenAt(s, 0, 1)).toEqual(NO_UI);
    expect(screenAt(s, 0, 2)).toEqual(map);
  });
});
