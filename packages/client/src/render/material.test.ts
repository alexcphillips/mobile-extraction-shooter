import { describe, expect, it } from 'vitest';
import { characterShadeGlsl } from './material';

describe('character light', () => {
  // pow(0, y) is undefined in GLSL, and a GPU may draw it as anything; the scripts' software
  // renderer gives 0, so no screenshot would catch it. Every base must be kept above zero.
  it('keeps every pow base above zero', () => {
    const glsl = characterShadeGlsl();
    const pows = glsl.match(/pow\(\s*[^,]*/g) ?? [];
    expect(pows.length).toBeGreaterThan(0);
    for (const p of pows) expect(p).toMatch(/^pow\(\s*max\(/);
    // each guard is a max against a small positive floor
    expect(glsl.match(/1e-4 \)/g)?.length).toBeGreaterThanOrEqual(pows.length);
  });
});
