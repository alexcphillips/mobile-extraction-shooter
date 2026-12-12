import { useState, type ReactNode } from 'react';

/*
 * A bar a day for the board's pages: series stacked, or side by side to compare (money in
 * and out). Colors come from the series' classes in admin.css.
 */

export interface Series {
  name: string;
  /** A class giving the bar and its key their color: `bar-a`, `bar-b`, … */
  cls: string;
}

const HEIGHT = 150;

/** A round top for the axis: 1, 2 or 5 times a power of ten, at least `least`. */
function roundTop(most: number, least: number): number {
  const m = Math.max(least, most);
  const step = 10 ** Math.floor(Math.log10(m));
  return [1, 2, 5, 10].map((k) => k * step).find((v) => v >= m)!;
}

export function DayBars({
  days,
  series,
  side = false,
  format = (n) => n.toLocaleString('en'),
  utc = true,
}: {
  days: readonly { at: number; values: readonly number[] }[];
  series: readonly Series[];
  /** Side by side rather than stacked. */
  side?: boolean;
  format?: (n: number) => string;
  /** The days are UTC midnights (the insight pages'), not this machine's. */
  utc?: boolean;
}): ReactNode {
  const [over, setOver] = useState<number | null>(null);
  const most = Math.max(
    ...days.map((d) => (side ? Math.max(...d.values) : d.values.reduce((a, b) => a + b, 0))),
  );
  const top = roundTop(most, 4);
  const date = (at: number): string =>
    new Date(at).toLocaleDateString('en', {
      month: 'short',
      day: 'numeric',
      ...(utc && { timeZone: 'UTC' }),
    });
  const says = (d: (typeof days)[number]): string =>
    `${date(d.at)}: ${series.map((s, i) => `${format(d.values[i] ?? 0)} ${s.name.toLowerCase()}`).join(', ')}`;
  const tip = over === null ? null : days[over]!;
  const every = Math.ceil(days.length / 8);
  return (
    <figure className="chart">
      <div className="legend">
        {series.map((s) => (
          <span key={s.name} className={`key key-${s.cls}`}>
            {s.name}
          </span>
        ))}
        <span className="chart-tip" aria-live="polite">
          {tip && says(tip)}
        </span>
      </div>
      <div
        className="plot plot-wide"
        style={{ height: HEIGHT }}
        onPointerLeave={() => setOver(null)}
      >
        {[0, top / 2, top].map((n) => (
          <span key={n} className="rule" style={{ bottom: (n / top) * HEIGHT }}>
            {format(n)}
          </span>
        ))}
        {days.map((d, i) => (
          <button
            key={d.at}
            className={`day${over === i ? ' over' : ''}${side ? ' day-side' : ''}`}
            aria-label={says(d)}
            onPointerEnter={() => setOver(i)}
            onFocus={() => setOver(i)}
          >
            {(side ? series : [...series].reverse()).map((s) => {
              const v = d.values[series.indexOf(s)] ?? 0;
              return (
                v > 0 && (
                  <i
                    key={s.cls}
                    className={`bar bar-${s.cls}`}
                    style={{ height: Math.max(2, (v / top) * HEIGHT - (side ? 0 : 2)) }}
                  />
                )
              );
            })}
          </button>
        ))}
      </div>
      <div className="days days-wide">
        {days.map((d, i) => (
          <span key={d.at}>{(days.length - 1 - i) % every ? '' : date(d.at)}</span>
        ))}
      </div>
    </figure>
  );
}

/** Horizontal bars, each a share of the first (or of `of`). */
export function ShareBars({
  rows,
  of,
}: {
  rows: readonly { name: ReactNode; n: number }[];
  of?: number;
}): ReactNode {
  const whole = of ?? rows[0]?.n ?? 0;
  return (
    <ul className="share-bars">
      {rows.map((r, i) => (
        <li key={i}>
          <span>{r.name}</span>
          <span className="share">
            <i style={{ width: `${whole ? (r.n / whole) * 100 : 0}%` }} />
          </span>
          <span className="num">
            {r.n.toLocaleString('en')}
            <small className="muted"> {whole ? `${Math.round((r.n / whole) * 100)}%` : ''}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}
