import { describe, expect, it } from 'vitest';
import { SpotHold } from './spot-hold';

describe('SpotHold', () => {
  it('holds from the press until the button is let go', () => {
    const h = new SpotHold();
    expect(h.update('depot', true, true)).toBe(true);
    // No word back from the server is needed to go on holding.
    for (let i = 0; i < 90; i++) expect(h.update('depot', false, true)).toBe(true);
    expect(h.update('depot', false, false)).toBe(false);
    expect(h.update('depot', false, true)).toBe(false);
  });

  it('a tap counts once, even if the button is up again by the tick', () => {
    const h = new SpotHold();
    expect(h.update('depot', true, false)).toBe(true);
    expect(h.update('depot', false, false)).toBe(false);
  });

  it('needs a new press for another spot, or after stepping away', () => {
    const h = new SpotHold();
    h.update('depot', true, true);
    expect(h.update('showers', false, true)).toBe(false);
    h.update('depot', true, true);
    expect(h.update(null, false, true)).toBe(false);
    expect(h.update('depot', false, true)).toBe(false);
  });

  it('a button already down on arriving does not start a spot', () => {
    expect(new SpotHold().update('depot', false, true)).toBe(false);
  });
});
