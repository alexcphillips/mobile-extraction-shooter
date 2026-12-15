import type { ReactNode } from 'react';
import { Tag } from './badge';
import { Icon } from './icon';

/** An empty panel (ui.md, Empty and locked states): one muted line saying what will fill it. */
export function Empty({ children }: { children: ReactNode }): ReactNode {
  return <p className="ui-empty">{children}</p>;
}

/**
 * Something locked: shown dimmed and gray, never hidden, with a lock tag naming the
 * requirement ("Opens at level 3"). What's inside takes no taps.
 */
export function Locked({
  requirement,
  children,
}: {
  requirement: string;
  children: ReactNode;
}): ReactNode {
  return (
    <div className="ui-locked">
      <div className="ui-locked-thing" inert>
        {children}
      </div>
      <Tag kind="lock">
        <Icon name="lock" size={10} /> {requirement}
      </Tag>
    </div>
  );
}
