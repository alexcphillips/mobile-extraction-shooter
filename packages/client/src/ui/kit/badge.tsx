import type { ReactNode } from 'react';

/**
 * A count of new things (ui.md, Badge): a small pill in the new color, or in the gain color
 * for things ready to claim or turn in. Nothing at zero.
 */
export function CountBadge({ n, ready = false }: { n: number; ready?: boolean }): ReactNode {
  if (n <= 0) return null;
  return <span className={`ui-count${ready ? ' ready' : ''}`}>{n > 99 ? '99+' : n}</span>;
}

/** A tag: NEW in the new color, or a lock tag (LV II) in muted on a dark fill. */
export function Tag({ kind, children }: { kind: 'new' | 'lock'; children: ReactNode }): ReactNode {
  return <span className={`ui-tag ${kind}`}>{children}</span>;
}
