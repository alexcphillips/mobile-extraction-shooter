import { useEffect, type ReactNode } from 'react';

/**
 * A modal (ui.md, Modal): a panel over a dark scrim, the title as a section head, the body,
 * the actions in the foot (main one last). Tapping the scrim or Escape cancels, unless it
 * confirms something destructive, which only its own buttons close.
 */
export function Modal({
  title,
  children,
  actions,
  onCancel,
  destructive = false,
}: {
  title: ReactNode;
  children: ReactNode;
  actions: ReactNode;
  onCancel: () => void;
  destructive?: boolean;
}): ReactNode {
  useEffect(() => {
    if (destructive) return;
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [destructive, onCancel]);
  return (
    <div
      className="ui-scrim"
      onClick={(e) => {
        if (!destructive && e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="ui-modal" role="dialog" aria-modal="true">
        <header className="ui-panel-head">
          <h2>{title}</h2>
        </header>
        <div className="ui-panel-body">{children}</div>
        <footer className="ui-panel-foot">{actions}</footer>
      </div>
    </div>
  );
}
