import type { ReactNode } from 'react';
import { Button } from './button';

/**
 * Turns a paged list (ui.md, Pager): Previous, "Page 2 of 9", Next, kept together. `page`
 * counts from 0. It shows nothing while there's only one page.
 */
export function Pager({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}): ReactNode {
  if (pages <= 1) return null;
  const at = Math.max(0, Math.min(page, pages - 1));
  return (
    <nav className="ui-pager" aria-label="Pages">
      <Button disabled={at === 0} onClick={() => onChange(at - 1)}>
        Previous
      </Button>
      <span className="ui-pager-at" aria-live="polite">
        Page {at + 1} of {pages}
      </span>
      <Button disabled={at >= pages - 1} onClick={() => onChange(at + 1)}>
        Next
      </Button>
    </nav>
  );
}
