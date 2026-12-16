import { describe, expect, it } from 'vitest';

/**
 * An effect returns its cleanup or nothing. Written as `useEffect(() => call(), deps)` it
 * returns whatever the call does, and React calls that as the cleanup when the component goes:
 * Chrome's scrollIntoView began returning a promise, and every Accept in the friends lists
 * blanked the page with "l is not a function". So effects take a block body.
 */
const files = import.meta.glob<string>(['./**/*.ts', './**/*.tsx', '!**/*.test.ts'], {
  eager: true,
  query: '?raw',
  import: 'default',
});

describe('effects', () => {
  it('give every useEffect and useLayoutEffect a block body', () => {
    const found = Object.entries(files).flatMap(([f, s]) =>
      s.split('\n').flatMap((line, i) =>
        // a block body, or the cleanup itself (`() => () => …`), is fine
        /use(Layout)?Effect\(\s*(async\s*)?\(\)\s*=>\s*[^{\s]/.test(line) &&
        !/Effect\(\s*\(\)\s*=>\s*\(\)\s*=>/.test(line)
          ? [`${f}:${i + 1}`]
          : [],
      ),
    );
    expect(found).toEqual([]);
  });
});
