import { useEffect, useRef, type RefObject } from 'react';

/**
 * Closes a dropdown (a sort menu) while it's open: a press anywhere outside `box` (touch, a
 * mouse or the pad cursor, which sends pointer events too) or Escape. The press still does
 * what it would have, as a native menu's does. Escape is caught first so it closes only the
 * menu, not the page or stash under it.
 */
export function useDismiss(
  box: RefObject<HTMLElement | null>,
  open: boolean,
  close: () => void,
): void {
  // The latest close, so a new function each render doesn't re-add the listeners.
  const onClose = useRef(close);
  onClose.current = close;
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent): void => {
      if (!box.current?.contains(e.target as Node)) onClose.current();
    };
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose.current();
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [open, box]);
}
