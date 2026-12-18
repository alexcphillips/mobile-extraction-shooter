import type { ReactNode } from 'react';
import { IconButton } from '../../kit';

/**
 * A panel attached beside the item panel (never over it: screens are landscape), opaque
 * and set apart by its fill and edge, for what a button opens: Usage, Source, a slot's parts.
 */
export function AttachedPanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}): ReactNode {
  return (
    <aside className="idp-attached" aria-label={title}>
      <header className="idp-attached-head">
        <h3>{title}</h3>
        <IconButton icon="close" label={`Close ${title}`} onClick={onClose} />
      </header>
      <div className="idp-attached-body">{children}</div>
    </aside>
  );
}
