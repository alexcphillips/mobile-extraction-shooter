import type { ReactNode } from 'react';

/**
 * One of a few views, picked on joined buttons (ui.md, Segmented picker): a map's floors,
 * region or layout. The one showing is in accent. `stack` sets them one over the other, for
 * floors (the screen lists the top floor first). The screen places it through `className`.
 * Filters that narrow a list are a chip row instead.
 */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  stack = false,
  className = '',
}: {
  options: readonly { id: T; label: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
  /** What is being picked, for screen readers. */
  label: string;
  stack?: boolean;
  className?: string;
}): ReactNode {
  return (
    <div
      className={`ui-seg${stack ? ' is-stack' : ''} ${className}`}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          className={`ui-seg-item${o.id === value ? ' on' : ''}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
