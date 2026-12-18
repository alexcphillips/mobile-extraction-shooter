import type { ReactNode } from 'react';

/** The grid's least size: six cells wide, four tall (features/item-details.md → The shell). */
const LEAST: readonly [number, number] = [6, 4];

/** A cell's side and the gap between cells, in px: small, as a key to the size, not a picture. */
const CELL = 4;
const GAP = 1;

/**
 * How big an item is, as a small drawing: a gray grid at least six by four on a dark
 * backing, growing only for a bigger item, with the cells the item covers in light gray
 * from the top left.
 */
export function SizeGrid({ size: [w, h] }: { size: readonly [number, number] }): ReactNode {
  const cols = Math.max(LEAST[0], w);
  const rows = Math.max(LEAST[1], h);
  const step = CELL + GAP;
  return (
    <svg
      className="idp-size"
      width={cols * step + GAP}
      height={rows * step + GAP}
      viewBox={`0 0 ${cols * step + GAP} ${rows * step + GAP}`}
      role="img"
      aria-label={`${w} × ${h} cells`}
    >
      {/* Its own dark backing, so every gap is the same color under light and dark cells
          alike: on the band's tint a light cell's edge looked bigger than a dark one's. */}
      <rect className="idp-size-back" width={cols * step + GAP} height={rows * step + GAP} />
      {Array.from({ length: cols * rows }, (_, i) => {
        const x = i % cols;
        const y = Math.floor(i / cols);
        return (
          <rect
            key={i}
            x={GAP + x * step}
            y={GAP + y * step}
            width={CELL}
            height={CELL}
            className={x < w && y < h ? 'is-lit' : undefined}
          />
        );
      })}
    </svg>
  );
}
