import { describe, expect, it } from 'vitest';

/**
 * What runs every tick or frame must not allocate (CLAUDE.md: phone performance). Some
 * allocation is easy to write without seeing it; this catches the kinds that were most of a
 * raid's garbage once, in the sim and in the raid's drawing.
 */
const files = import.meta.glob<string>(
  [
    '../../shared/src/**/*.ts',
    './render/**/*.ts',
    './play/**/*.ts',
    './audio/**/*.ts',
    '!**/*.test.ts',
  ],
  { eager: true, query: '?raw', import: 'default' },
);
const sources = Object.entries(files);

describe('hot paths allocate nothing they needn’t', () => {
  it('uses hypot from @mes/shared, not Math.hypot', () => {
    // Math.hypot boxes every result in V8: a fresh heap number per call.
    const found = sources.flatMap(([f, s]) =>
      s
        .split('\n')
        .flatMap((line, i) =>
          /Math\.hypot\(/.test(line) && !/^\s*(\/\/|\*)/.test(line) ? [`${f}:${i + 1}`] : [],
        ),
    );
    expect(found).toEqual([]);
  });

  it('draws a transparent two-sided material in one pass', () => {
    // three draws one as two passes, back then front, flagging it for a new program each
    // time: a program worked out again twice a frame. Set forceSinglePass.
    const found = sources.flatMap(([f, s]) => {
      const out: string[] = [];
      for (const m of s.matchAll(/Material\(\{/g)) {
        let depth = 0;
        let end = m.index + m[0].length - 1;
        for (; end < s.length; end++) {
          if (s[end] === '{') depth++;
          else if (s[end] === '}' && --depth === 0) break;
        }
        const body = s.slice(m.index, end);
        if (
          /transparent: true/.test(body) &&
          /DoubleSide/.test(body) &&
          !/forceSinglePass: true/.test(body)
        )
          out.push(`${f}:${s.slice(0, m.index).split('\n').length}`);
      }
      return out;
    });
    expect(found).toEqual([]);
  });
});
