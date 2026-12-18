import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';

/*
 * The inventory's item panel as a window (the user's call): narrow, and moved by its title
 * row as a bag's window is. Until it's moved it sits at the top left of the gear side;
 * once moved it stays where it was put, for every item, while the app runs.
 */

/** Where the panel was last put, shared by every panel (the one shown in another's place too). */
let placed: { x: number; y: number } | null = null;

/** Never dragged further off the screen than this keeps showing, in px. */
const KEEP = 40;

export interface Dock {
  style: CSSProperties | undefined;
  /** Past the screen's middle: what opens beside it goes on its left. */
  right: boolean;
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: (e: PointerEvent<HTMLElement>) => void;
}

export function useDock(): Dock {
  const [at, setAt] = useState(placed);
  const grab = useRef<{ id: number; dx: number; dy: number; w: number } | null>(null);
  const move = (x: number, y: number, w: number): void => {
    placed = {
      x: Math.min(Math.max(0, x), Math.max(0, window.innerWidth - w)),
      y: Math.min(Math.max(0, y), Math.max(0, window.innerHeight - KEEP)),
    };
    setAt(placed);
  };
  return {
    style: at
      ? {
          position: 'fixed',
          left: at.x,
          top: at.y,
          maxHeight: `calc(100dvh - ${at.y}px - 8px)`,
        }
      : undefined,
    right: !!at && at.x > window.innerWidth / 2 - 160,
    onPointerDown: (e) => {
      const head = (e.target as HTMLElement).closest('.idp-top-head');
      if (!head || (e.target as HTMLElement).closest('button')) return;
      const r = e.currentTarget.getBoundingClientRect();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      grab.current = { id: e.pointerId, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width };
      move(r.left, r.top, r.width);
    },
    onPointerMove: (e) => {
      const g = grab.current;
      if (g?.id === e.pointerId) move(e.clientX - g.dx, e.clientY - g.dy, g.w);
    },
    onPointerUp: (e) => {
      if (grab.current?.id === e.pointerId) grab.current = null;
    },
  };
}
