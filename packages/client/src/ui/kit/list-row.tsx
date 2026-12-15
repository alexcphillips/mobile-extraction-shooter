import type { ReactNode } from 'react';

/**
 * A list row (ui.md, List row) for market, quest and result lists: name left, meta in muted
 * under it, the value right-aligned in tabular figures. With onClick the whole row is the
 * tap target.
 */
export function ListRow({
  name,
  meta,
  value,
  onClick,
}: {
  name: ReactNode;
  meta?: ReactNode;
  value?: ReactNode;
  onClick?: () => void;
}): ReactNode {
  const inside = (
    <>
      <span className="ui-row-text">
        <span className="ui-row-name">{name}</span>
        {meta !== undefined && <span className="ui-row-meta">{meta}</span>}
      </span>
      {value !== undefined && <span className="ui-row-value">{value}</span>}
    </>
  );
  return onClick ? (
    <button type="button" className="ui-row" onClick={onClick}>
      {inside}
    </button>
  ) : (
    <div className="ui-row">{inside}</div>
  );
}
