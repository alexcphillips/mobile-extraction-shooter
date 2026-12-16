#!/usr/bin/env node
// The house style's check (docs/ui.md): lists raw colors, font sizes and layout media queries
// outside the token block in the client's stylesheets (src/styles/), and raw colors in its ui/ and hud/ code.
// Real exceptions go in scripts/uikit/ui-check-keep.json, each with its reason.
// Usage: node scripts/ui-check.mjs   (exits 1 on findings or stale keep entries)
import fs from 'node:fs';
import path from 'node:path';
import { applyKeep, checkCss, checkTs } from './uikit/ui-check.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const client = 'packages/client/src';
const keep = JSON.parse(
  fs.readFileSync(path.join(root, 'scripts/uikit/ui-check-keep.json'), 'utf8'),
);
for (const k of keep)
  if (!k.reason) throw new Error(`keep entry without a reason: ${JSON.stringify(k)}`);

const files = [];
for (const name of fs.readdirSync(path.join(root, client, 'styles')).sort()) {
  if (name.endsWith('.css')) files.push(`${client}/styles/${name}`);
}
// The screens' code, and the raid HUD's (UI-11).
for (const dir of ['ui', 'hud']) {
  for (const name of fs.readdirSync(path.join(root, client, dir), { recursive: true }).sort()) {
    if (/\.tsx?$/.test(name) && !/\.test\./.test(name)) files.push(`${client}/${dir}/${name}`);
  }
}

let bad = 0;
const rows = [];
for (const file of files) {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const found = file.endsWith('.css') ? checkCss(text) : checkTs(text);
  const { left, stale } = applyKeep(file, found, keep);
  for (const f of left)
    rows.push(
      `${file}:${f.line}  ${f.kind}  ${f.value}${f.selector ? `  (${f.selector.slice(0, 60)})` : ''}`,
    );
  for (const k of stale) rows.push(`${file}  stale keep entry: ${JSON.stringify(k)}`);
  bad += left.length + stale.length;
}
if (bad) {
  console.log(rows.join('\n'));
  console.log(
    `ui-check: ${bad} to fix (use a token from styles/tokens.css, or keep-list a real exception with its reason)`,
  );
  process.exit(1);
}
console.log(`ui-check: ${files.length} files clean`);
