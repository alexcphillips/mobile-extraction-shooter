import { useState, type ReactNode } from 'react';

/*
 * A type's stat lines (ammo.md → Stat lines): label left, value right. A line with a tip
 * has a help button; tapping it opens the tip under its line (one at a time), so a tip is
 * never clipped by the panel and reads the same on a phone and a PC.
 */

export interface StatLine {
  label: string;
  value: ReactNode;
  tip?: ReactNode;
}

export function StatLines({ lines }: { lines: readonly StatLine[] }): ReactNode {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <dl className="idp-lines">
      {lines.map((l) => (
        <div key={l.label} className={`idp-line${open === l.label ? ' is-open' : ''}`}>
          <dt>
            {l.label}
            {l.tip !== undefined && (
              <button
                type="button"
                className="idp-help"
                aria-expanded={open === l.label}
                aria-label={`About ${l.label.toLowerCase()}`}
                onClick={() => setOpen(open === l.label ? null : l.label)}
              >
                ?
              </button>
            )}
          </dt>
          <dd>{l.value}</dd>
          {l.tip !== undefined && open === l.label && <div className="idp-tip">{l.tip}</div>}
        </div>
      ))}
    </dl>
  );
}
