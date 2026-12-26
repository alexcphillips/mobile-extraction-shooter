import { useEffect, useRef, type ReactNode } from 'react';
import { IconButton } from './button';

/** The overlays open now, the newest last: Escape closes only that one. */
const open: object[] = [];

/**
 * Something over the page on a dark scrim (ui.md, Modal): the scrim, the dialog box and how
 * it closes, for every modal, overlay and drawer. A tap on the scrim closes it; Escape closes
 * the topmost one only, before the page under it hears the key. `locked` leaves closing to
 * the box's own buttons (it confirms something destructive). `side` makes it a drawer
 * against that edge. The box's look is the caller's `className`; most callers want Modal.
 */
export function Overlay({
  label,
  onClose,
  onEscape,
  locked = false,
  side,
  className = '',
  children,
}: {
  /** The dialog's name for screen readers and the pad cursor. */
  label?: string | undefined;
  onClose: () => void;
  /** What Escape does, when it isn't closing: a step back inside the box. */
  onEscape?: (() => void) | undefined;
  locked?: boolean;
  side?: 'left' | 'right';
  className?: string;
  children: ReactNode;
}): ReactNode {
  // The latest handlers, so new functions each render don't re-add the listener.
  const escape = useRef(onEscape ?? onClose);
  escape.current = onEscape ?? onClose;
  useEffect(() => {
    const me = {};
    open.push(me);
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || open[open.length - 1] !== me) return;
      // Topmost: nothing under it hears this Escape, closed or locked.
      e.stopImmediatePropagation();
      if (!locked) escape.current();
    };
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      open.splice(open.indexOf(me), 1);
    };
  }, [locked]);
  return (
    <div
      className={`ui-scrim${side ? ` is-${side}` : ''}`}
      onClick={(e) => {
        if (!locked && e.target === e.currentTarget) onClose();
      }}
    >
      <div className={className} role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

/**
 * A modal (ui.md, Modal): a panel over a dark scrim, the title as a section head, the body,
 * the actions in the foot (main one last). Tapping the scrim or Escape cancels, unless it
 * confirms something destructive, which only its own buttons close. One that only shows
 * something has no foot and a close button in its head instead (`close`).
 */
export function Modal({
  title,
  children,
  actions,
  onCancel,
  destructive = false,
  close = false,
  bar,
  label,
  className = '',
}: {
  title: ReactNode;
  children: ReactNode;
  /** The foot's buttons; left out, there's no foot. */
  actions?: ReactNode;
  onCancel: () => void;
  destructive?: boolean;
  /** A close button at the head's right. */
  close?: boolean;
  /** Under the head, outside the scrolling body: a tab bar. */
  bar?: ReactNode;
  /** The dialog's name for screen readers (and the pad cursor), when the title isn't text. */
  label?: string;
  /** Sizes a bigger modal (settings). */
  className?: string;
}): ReactNode {
  const name = label ?? (typeof title === 'string' ? title : undefined);
  return (
    <Overlay
      label={name}
      onClose={onCancel}
      locked={destructive}
      className={`ui-modal ${className}`}
    >
      <header className="ui-panel-head">
        <h2>{title}</h2>
        {close && (
          <IconButton icon="close" label={name ? `Close ${name}` : 'Close'} onClick={onCancel} />
        )}
      </header>
      {bar}
      <div className="ui-panel-body">{children}</div>
      {actions !== undefined && <footer className="ui-panel-foot">{actions}</footer>}
    </Overlay>
  );
}
