import { useEffect, useRef, type ReactNode } from 'react';

/**
 * A list row (ui.md, List row) for market, quest and result lists: an optional picture
 * first, then the name with its meta in muted under it, the value right-aligned in tabular
 * figures. With onClick the whole row is the tap target; `open` marks the row whose details
 * show under it. `dim` shows a row that's closed or can't be used.
 */
export function ListRow({
  lead,
  name,
  meta,
  value,
  onClick,
  open,
  dim = false,
}: {
  lead?: ReactNode;
  name: ReactNode;
  meta?: ReactNode;
  value?: ReactNode;
  onClick?: (() => void) | undefined;
  open?: boolean;
  dim?: boolean;
}): ReactNode {
  const inside = (
    <>
      {lead}
      <span className="ui-row-text">
        <span className="ui-row-name">{name}</span>
        {meta !== undefined && <span className="ui-row-meta">{meta}</span>}
      </span>
      {value !== undefined && <span className="ui-row-value">{value}</span>}
    </>
  );
  const cls = `ui-row${open ? ' is-open' : ''}${dim ? ' is-dim' : ''}`;
  return onClick ? (
    <button type="button" className={cls} aria-expanded={open} onClick={onClick}>
      {inside}
    </button>
  ) : (
    <div className={cls}>{inside}</div>
  );
}

/**
 * What an open row can do, under it (ui.md, List row): its actions on the right, a muted
 * note or a secondary action on the left. Scrolls itself into view as it opens.
 */
export function RowOpen({ children }: { children: ReactNode }): ReactNode {
  const el = useRef<HTMLDivElement>(null);
  // A block body: an effect returns its cleanup or nothing, and Chrome's scrollIntoView now
  // returns a promise, which React would call as the cleanup when the row closes.
  useEffect(() => {
    el.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div ref={el} className="ui-row-open">
      {children}
    </div>
  );
}
