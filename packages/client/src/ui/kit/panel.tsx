import type { ReactNode } from 'react';

/**
 * A panel (ui.md, Panel): a head with its section label left and meta right, a body that
 * scrolls, and an optional foot for its actions (the main one last, on the right). `bar` is
 * a tab bar over the body, in the head's place when there's no title.
 */
export function Panel({
  title,
  meta,
  bar,
  foot,
  children,
  className = '',
}: {
  title?: ReactNode;
  /** Muted; wrap values in <b> to show them in the text color. */
  meta?: ReactNode;
  bar?: ReactNode;
  foot?: ReactNode;
  children: ReactNode;
  className?: string;
}): ReactNode {
  return (
    <section className={`ui-panel ${className}`}>
      {title !== undefined && (
        <header className="ui-panel-head">
          <h2>{title}</h2>
          {meta !== undefined && <span className="ui-panel-meta">{meta}</span>}
        </header>
      )}
      {bar}
      <div className="ui-panel-body">{children}</div>
      {foot !== undefined && <footer className="ui-panel-foot">{foot}</footer>}
    </section>
  );
}
