import { useEffect, type ReactNode } from 'react';
import { IconButton } from '../../kit';

/**
 * An overlay over the screen for a type's Details (a gun's stats), over a dimmed backdrop
 * like the Sell modal's; Escape or a tap outside closes it.
 */
export function DetailsOverlay({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}): ReactNode {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div
      className="ui-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="idp-details" role="dialog" aria-modal="true" aria-label={title}>
        <header className="idp-attached-head">
          <h3>{title}</h3>
          <IconButton icon="close" label={`Close ${title}`} onClick={onClose} />
        </header>
        <div className="idp-details-body">{children}</div>
      </div>
    </div>
  );
}
