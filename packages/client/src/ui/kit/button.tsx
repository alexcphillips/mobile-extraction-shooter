import type { ReactNode } from 'react';
import { CountBadge } from './badge';
import { Icon, type IconName } from './icon';

/**
 * A button (ui.md, Button). `secondary` by default; `main` is the screen's one main action
 * (accent, angled corner); `danger` confirms something destructive. Disabled is 40% and
 * takes no taps; `busy` swaps the label for a spinner and keeps the button's size.
 */
export function Button({
  kind = 'secondary',
  busy = false,
  disabled = false,
  onClick,
  children,
  title,
  submit = false,
  asking = false,
  onBlur,
}: {
  kind?: 'secondary' | 'main' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
  title?: string | undefined;
  /** Submits its form (a field's Add), rather than a plain button. */
  submit?: boolean;
  /** Showing its question, in the gain color: ConfirmButton's second tap. */
  asking?: boolean;
  onBlur?: () => void;
}): ReactNode {
  return (
    <button
      type={submit ? 'submit' : 'button'}
      className={`ui-btn ${kind}${busy ? ' is-busy' : ''}${asking ? ' is-asking' : ''}`}
      onBlur={onBlur}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick}
      title={title}
    >
      <span className="ui-btn-label">{children}</span>
      {busy && <span className="ui-spinner" aria-hidden="true" />}
    </button>
  );
}

/** A square icon button; on touch its hit area is 40px whatever the icon's size. `on`: the current one, in accent. */
export function IconButton({
  icon,
  label,
  on = false,
  disabled = false,
  badge = 0,
  onClick,
}: {
  icon: IconName;
  /** What it does, for screen readers and the tooltip. */
  label: string;
  on?: boolean;
  disabled?: boolean;
  /** A count in its corner (CountBadge): what waits behind it. */
  badge?: number;
  onClick?: () => void;
}): ReactNode {
  return (
    <button
      type="button"
      className={`ui-icon-btn${on ? ' on' : ''}`}
      aria-label={label}
      aria-current={on || undefined}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon name={icon} size={18} />
      <CountBadge n={badge} />
    </button>
  );
}
