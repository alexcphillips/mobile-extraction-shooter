// The flicker check sees through glass (the user's note, 2026-12-18: a pawn case's felt floor
// met its front panes and tore at the glass's edge): a face against a pane's broad face
// flickers whichever way the two face, but a pane's thin edge butting into its frame doesn't.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, '../prefab-flicker.mjs');
const dir = mkdtempSync(join(tmpdir(), 'flicker-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** A case: felt to `feltTo` on z, a pane whose back is at z 0.28, a post its edge meets. */
const glassCase = (id, feltTo) => ({
  formatVersion: 3,
  id,
  nodes: [
    { type: 'box', pos: [0, 0, 0], size: [2, 0.55, 0.6], color: '#5a4636' },
    {
      type: 'box',
      pos: [0, 0.55, (feltTo - 0.28) / 2],
      size: [1.9, 0.02, 0.28 + feltTo],
      color: '#4b4a52',
      collide: false,
    },
    { type: 'glass', pos: [0, 0.55, 0.285], size: [1, 0.45], thickness: 0.01, color: '#a9c4cc' },
    // the pane's edge (x 0.5) against a post's side: a fit, not a flicker
    { type: 'box', pos: [0.5125, 0.55, 0.285], size: [0.025, 0.45, 0.03], color: '#8a7c62' },
  ],
});

const run = (prefab) => {
  writeFileSync(join(dir, `${prefab.id}.json`), JSON.stringify(prefab));
  const r = spawnSync(process.execPath, [SCRIPT, prefab.id], {
    env: { ...process.env, PREFAB_DIR: dir },
    encoding: 'utf8',
  });
  return { code: r.status, out: r.stdout };
};

describe('prefab flicker through glass', () => {
  it('finds a face against a pane, facing it', () => {
    const { code, out } = run(glassCase('felt-to-the-glass', 0.28));
    expect(code).toBe(1);
    expect(out).toMatch(/box × glass|glass × box/);
  });

  it('passes the felt pulled back from the pane, and the pane fitted to its post', () => {
    const { code, out } = run(glassCase('felt-pulled-back', 0.27));
    expect(out).toMatch(/none/);
    expect(code).toBe(0);
  });
});
