import { describe, expect, it } from 'vitest';
import { formatMoney } from './money';

describe('formatMoney', () => {
  it('writes $ and grouped digits', () => {
    expect(formatMoney(0)).toBe('$0');
    expect(formatMoney(12500)).toBe('$12,500');
    expect(formatMoney(1234567)).toBe('$1,234,567');
    expect(formatMoney(99.6)).toBe('$100');
    expect(formatMoney(-2500)).toBe('−$2,500');
  });

  it('shortens only when asked, to one decimal, and never under 10,000', () => {
    expect(formatMoney(9500, { compact: true })).toBe('$9,500');
    expect(formatMoney(168_120, { compact: true })).toBe('$168.1K');
    expect(formatMoney(200_000, { compact: true })).toBe('$200K');
    expect(formatMoney(1_234_567, { compact: true })).toBe('$1.2M');
    expect(formatMoney(-50_000, { compact: true })).toBe('−$50K');
  });
});
