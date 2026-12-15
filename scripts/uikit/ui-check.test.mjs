import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyKeep, checkCss, checkTs } from './ui-check.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const STYLES = 'packages/client/src/styles';
const sheets = fs
  .readdirSync(path.join(root, STYLES))
  .filter((f) => f.endsWith('.css'))
  .map((f) => `${STYLES}/${f}`);
const STASH = `${STYLES}/stash.css`;
const keep = JSON.parse(
  fs.readFileSync(path.join(root, 'scripts/uikit/ui-check-keep.json'), 'utf8'),
);

const css = (body) =>
  `/* ui-check: tokens */\n:root {\n  --accent: #e3a33a;\n  --fs-body: 13px;\n}\n/* ui-check: end tokens */\n${body}`;
const kinds = (text) => checkCss(text).map((f) => `${f.kind} ${f.value}`);

describe('ui-check', () => {
  it('passes the real stylesheets with their keep list', () => {
    expect(sheets.length).toBeGreaterThan(10);
    for (const file of sheets) {
      const found = checkCss(fs.readFileSync(path.join(root, file), 'utf8'));
      const { left, stale } = applyKeep(file, found, keep);
      expect({ file, left, stale }).toEqual({ file, left: [], stale: [] });
    }
  });

  it('fails on a hex planted in a screen rule of a real stylesheet', () => {
    const text = fs.readFileSync(path.join(root, STASH), 'utf8');
    const planted = text.replace(/(\.stash-sort \{\n)/, '$1  color: #ff00ff;\n');
    expect(planted).not.toBe(text);
    const { left } = applyKeep(STASH, checkCss(planted), keep);
    expect(left.map((f) => `${f.value} ${f.selector}`)).toEqual(['#ff00ff .stash-sort']);
  });

  it('allows raw values in the token block and the off regions only', () => {
    expect(kinds(css('.a {\n  color: var(--accent);\n}\n'))).toEqual([]);
    expect(kinds(css('.a {\n  color: #e3a33a;\n}\n'))).toEqual(['color #e3a33a']);
    expect(
      kinds(
        css(
          '/* ui-check: off (hud) */\n.a {\n  color: #123;\n}\n/* ui-check: on */\n.b {\n  color: #456;\n}\n',
        ),
      ),
    ).toEqual(['color #456']);
  });

  it('lists opaque rgb, hsl and named colors, but not black or white shades', () => {
    const t = css(
      '.a {\n  background: rgb(10 20 30);\n  border-color: hsl(10 50% 50%);\n  color: red;\n' +
        '  box-shadow: 0 1px 2px #000;\n  outline: 1px solid rgb(0 0 0 / 0.5);\n  color: #fff;\n}\n',
    );
    expect(kinds(t)).toEqual([
      'color rgb(10 20 30)',
      'color hsl(10 50% 50%)',
      'color red',
      'color #fff',
    ]);
  });

  it('allows black and white on the continuation lines of a mask or shadow, not of a fill', () => {
    const t = css(
      '.a {\n  mask-image: linear-gradient(\n    to right,\n    #000 10px,\n    transparent\n  );\n' +
        '  background: linear-gradient(\n    #000,\n    #fff\n  );\n}\n',
    );
    expect(kinds(t)).toEqual(['color #000', 'color #fff']);
  });

  it('lists font sizes in px, in font-size and in the font shorthand', () => {
    const t = css(
      '.a {\n  font-size: 14px;\n  font:\n    15px/1.3 system-ui,\n    sans-serif;\n}\n.b {\n  font: 700 12px system-ui;\n  font-size: var(--fs-body);\n}\n',
    );
    expect(kinds(t)).toEqual(['font-size 14px', 'font-size 15px', 'font-size 12px']);
  });

  it('allows only the named breakpoints', () => {
    const t = css('@media (max-height: 500px) {\n}\n@media (max-width: 700px) {\n}\n');
    expect(kinds(t)).toEqual(['media (max-width: 700px)']);
  });

  it('tells which rule a color is in, through media blocks and selector lists', () => {
    const t = css('@media (hover: hover) {\n  .a,\n  .b:hover {\n    color: #abc;\n  }\n}\n');
    expect(checkCss(t)[0].selector).toBe('.a, .b:hover');
  });

  it('keeps listed exceptions and reports keep entries that match nothing', () => {
    const found = checkCss(css('.region-land {\n  fill: #11171a;\n}\n.x {\n  color: #222;\n}\n'));
    const { left, stale } = applyKeep('f.css', found, [
      { file: 'f.css', selector: '.region-*', kind: 'color', reason: 'art' },
      { file: 'f.css', selector: '.gone', reason: 'old' },
    ]);
    expect(left.map((f) => f.value)).toEqual(['#222']);
    expect(stale.map((k) => k.selector)).toEqual(['.gone']);
  });

  it('lists color literals in ui code', () => {
    const t =
      'const a = \'#e3a33a\';\n// \'#123456\' in a comment\nconst b = <rect fill="rgb(1 2 3)" stroke="rgb(0 0 0 / 0.5)" />;\n';
    expect(checkTs(t).map((f) => f.value)).toEqual(['#e3a33a', 'rgb(1 2 3)']);
  });
});
