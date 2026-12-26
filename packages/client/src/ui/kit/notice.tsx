import type { ReactNode } from 'react';

/**
 * One line the page says to the player (ui.md, Notice and toast). `info`: what just
 * happened or why something didn't, in accent; `hint`: a rule or a tip, muted and small;
 * `warn`: what stops the action beside it, in danger. The screen places it through
 * `className` (a margin, a reserved height); the text's color and size are the kit's.
 */
export function Notice({
  kind = 'info',
  alert = false,
  className = '',
  children,
}: {
  kind?: 'info' | 'hint' | 'warn';
  /** Read out when it changes (a form's error). */
  alert?: boolean;
  className?: string;
  children: ReactNode;
}): ReactNode {
  return (
    <p className={`ui-note ui-note-${kind} ${className}`} role={alert ? 'alert' : undefined}>
      {children}
    </p>
  );
}

/**
 * A message over the page that needs no answer (ui.md, Notice and toast): bottom center,
 * and a tap sends it away. The page decides how long it stays.
 */
export function Toast({
  onDismiss,
  children,
}: {
  onDismiss: () => void;
  children: ReactNode;
}): ReactNode {
  return (
    <button type="button" className="ui-toast" role="status" onClick={onDismiss}>
      {children}
    </button>
  );
}
