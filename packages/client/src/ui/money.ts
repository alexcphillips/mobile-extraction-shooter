/**
 * Money as the house style writes it (docs/ui.md, Money): `$` and grouped digits, `$12,500`,
 * wherever a player decides on a price. `compact` is for summaries too narrow for the whole
 * number: `$168.1K`, `$1.2M`, one decimal at most; under 10,000 it stays whole.
 */
const FULL = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const COMPACT = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export function formatMoney(n: number, opts: { compact?: boolean } = {}): string {
  const a = Math.abs(n);
  const digits = opts.compact && a >= 10_000 ? COMPACT.format(a) : FULL.format(Math.round(a));
  return `${n < 0 ? '−' : ''}$${digits}`;
}
