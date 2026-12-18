import type { ReactNode } from 'react';

/** Labels and values, for an attached panel's lines (the quests in Usage). */
export function FactList({ lines }: { lines: readonly [string, ReactNode][] }): ReactNode {
  return (
    <dl className="idp-facts">
      {lines.map(([label, value], i) => (
        <div key={`${label}:${i}`}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
