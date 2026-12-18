import { describe, expect, it } from 'vitest';
import { TILE_BADGE_GAP, countWidth, moneyParts, overflowEdges, tileText } from './parts';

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
  const corners = (t: ReturnType<typeof tileText>, h: number, cell: number, count: string) => {
    // The name's last line ends above the bottom row (the count and the found check), or the
    // name stops short beside them, keeping clear of both.
    const countRow = count ? t.countSize + 1 : 0;
    const row = t.stacked ? countRow + t.badge : Math.max(countRow, t.badge);
    if (1 + t.lines * (t.size + 1) <= h * cell - 2 - row) return true;
    const counted = countWidth(count, t.countSize);
    const corner = t.stacked
      ? Math.max(counted, t.badge)
      : counted + (t.badge ? t.badge + TILE_BADGE_GAP : 0);
    return t.clear > corner;
  };
  // The count and the check side by side stay inside the tile's width.
  const across = (t: ReturnType<typeof tileText>, w: number, cell: number, count: string) =>
    t.stacked ||
    !t.badge ||
    2 + t.badge + TILE_BADGE_GAP + countWidth(count, t.countSize) + 3 <= w * cell - 2;

  it('never lets the name run into the count or the found check, at any cell size', () => {
    for (let cell = 24; cell <= 44; cell++)
      for (let w = 1; w <= 5; w++)
        for (let h = 1; h <= 4; h++)
          for (const count of ['', '60', '30/30', '1,250'])
            for (const big of [false, true])
              for (const found of [false, true]) {
                const t = tileText({ w, h, cell, count, big, found });
                expect(corners(t, h, cell, count)).toBe(true);
                expect(across(t, w, cell, count)).toBe(true);
                expect(t.lines).toBeGreaterThanOrEqual(1);
                expect(t.badge > 0).toBe(found);
              }
  });

  it('keeps two lines on a one-wide phone tile that is found in raid', () => {
    expect(tileText({ w: 1, h: 1, cell: 30, count: '60', found: true })).toMatchObject({
      lines: 2,
      badge: 9,
      stacked: false,
    });
  });

  it('stacks the check above a big stack on a one-wide tile', () => {
    expect(tileText({ w: 1, h: 1, cell: 44, count: '1,250', found: true }).stacked).toBe(true);
    expect(tileText({ w: 2, h: 1, cell: 44, count: '1,250', found: true }).stacked).toBe(false);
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
