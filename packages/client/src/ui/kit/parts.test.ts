import { describe, expect, it } from 'vitest';
import { moneyParts, overflowEdges, tileText } from './parts';

describe('moneyParts', () => {
  it('splits the sign and the digits from the $', () => {
    expect(moneyParts(12500)).toEqual({ sign: '', digits: '12,500' });
    expect(moneyParts(-2500)).toEqual({ sign: '−', digits: '2,500' });
    expect(moneyParts(168_120, true)).toEqual({ sign: '', digits: '168.1K' });
  });
});

describe('overflowEdges', () => {
  it('fits: no edge', () => {
    expect(overflowEdges(0, 300, 300)).toEqual({ start: false, end: false });
  });
  it('at the start: only the end hides more', () => {
    expect(overflowEdges(0, 300, 500)).toEqual({ start: false, end: true });
  });
  it('in the middle: both', () => {
    expect(overflowEdges(100, 300, 500)).toEqual({ start: true, end: true });
  });
  it('at the end, with subpixel rounding: only the start', () => {
    expect(overflowEdges(199.6, 300, 500)).toEqual({ start: true, end: false });
  });
});

describe('tileText', () => {
  const corners = (t: ReturnType<typeof tileText>, h: number, cell: number, count: boolean) =>
    // The name's last line ends above the count's top, or the name stops short beside it.
    t.clear > 0 || 1 + t.lines * (t.size + 1) <= h * cell - 2 - (count ? t.countSize + 1 : 0);

  it('never lets the name run into the count, at any cell size', () => {
    for (let cell = 24; cell <= 44; cell++)
      for (let w = 1; w <= 5; w++)
        for (let h = 1; h <= 4; h++)
          for (const count of ['', '60', '30/30', '1,250'])
            for (const big of [false, true]) {
              const t = tileText({ w, h, cell, count, big });
              expect(corners(t, h, cell, !!count)).toBe(true);
              expect(t.lines).toBeGreaterThanOrEqual(1);
            }
  });

  it('gives a one-wide tile two tight lines on a phone (cells from 30)', () => {
    expect(tileText({ w: 1, h: 1, cell: 30, count: '60' })).toMatchObject({ size: 8, lines: 2 });
    expect(tileText({ w: 1, h: 1, cell: 26, count: '60' })).toMatchObject({ size: 8, lines: 1 });
  });

  it('keeps the tag size and two lines on a PC one-wide tile', () => {
    expect(tileText({ w: 1, h: 1, cell: 44, count: '60' })).toMatchObject({ size: 10, lines: 2 });
  });

  it('enlarges a gun count only where the tile has room', () => {
    expect(tileText({ w: 4, h: 2, cell: 44, count: '30/30', big: true }).countSize).toBe(12);
    expect(tileText({ w: 2, h: 1, cell: 30, count: '17/17', big: true }).countSize).toBe(10);
  });

  it('cuts the name short beside the count when no line clears it', () => {
    const t = tileText({ w: 2, h: 1, cell: 24, count: '17/17' });
    expect(t.lines).toBe(1);
    expect(t.clear).toBeGreaterThan(0);
  });
});
