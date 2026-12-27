import { describe, expect, it } from 'vitest';
import { secondTap } from './no-zoom';

describe('secondTap', () => {
  const last = { t: 1000, x: 100, y: 100 };

  it('leaves a first tap and a slow second tap to the browser', () => {
    expect(secondTap(null, { t: 0, x: 0, y: 0 }, { t: 50, x: 0, y: 0 })).toBe('leave');
    expect(secondTap(last, { t: 1400, x: 100, y: 100 }, { t: 1450, x: 100, y: 100 })).toBe('leave');
  });

  it('leaves a fast tap somewhere else, as from one tab to the next', () => {
    expect(secondTap(last, { t: 1100, x: 300, y: 100 }, { t: 1150, x: 300, y: 100 })).toBe('leave');
  });

  it('clicks a fast second tap on the same spot', () => {
    expect(secondTap(last, { t: 1100, x: 104, y: 98 }, { t: 1150, x: 105, y: 99 })).toBe('click');
  });

  it('only cancels a drag that ends by the last tap, or a touch with no start of its own', () => {
    expect(secondTap(last, { t: 1100, x: 200, y: 100 }, { t: 1200, x: 110, y: 100 })).toBe('cancel');
    expect(secondTap(last, null, { t: 1150, x: 100, y: 100 })).toBe('cancel');
  });
});
