import { useEffect, useRef, useState, type ReactNode } from 'react';
import { overflowEdges } from './parts';

export interface Chip {
  id: string;
  label: string;
}

/**
 * A chip row of filters (ui.md, Chip row), in sentence case. One that overflows scrolls
 * sideways and fades at each edge with more past it, so it shows that it scrolls.
 */
export function ChipRow({
  chips,
  on,
  onPick,
  label,
}: {
  chips: readonly Chip[];
  /** The chip or chips that are on. */
  on: string | ReadonlySet<string>;
  onPick: (id: string) => void;
  /** What the chips filter, for screen readers. */
  label: string;
}): ReactNode {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const update = (): void => {
      const e = overflowEdges(el.scrollLeft, el.clientWidth, el.scrollWidth);
      setEdges((was) => (was.start === e.start && was.end === e.end ? was : e));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const seen = new ResizeObserver(update);
    seen.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      seen.disconnect();
    };
  }, [chips.length]);
  const isOn = (id: string): boolean => (typeof on === 'string' ? on === id : on.has(id));
  return (
    <div
      ref={row}
      className="ui-chips"
      role="group"
      aria-label={label}
      data-more-start={edges.start || undefined}
      data-more-end={edges.end || undefined}
    >
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className={`ui-chip${isOn(c.id) ? ' on' : ''}`}
          aria-pressed={isOn(c.id)}
          onClick={() => onPick(c.id)}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
