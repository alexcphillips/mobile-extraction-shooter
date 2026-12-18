import type { ReactNode } from 'react';

/** A cell's side and the gap between cells, in px: big enough to read the shape at a glance. */
const CELL = 12;
const GAP = 2;
/** Between sections, as the inventory draws them apart. */
const APART = 4;

export interface LayoutSection {
  at: readonly [number, number];
  size: readonly [number, number];
}

/**
 * A bag's or rig's grid, empty, at its real section shapes and places
 * (features/item-details/bags-and-rigs.md → Rows): Slots' help tip.
 */
export function LayoutPreview({
  grid: [gw, gh],
  sections,
}: {
  grid: readonly [number, number];
  sections: readonly LayoutSection[] | undefined;
}): ReactNode {
  const parts = sections ?? [{ at: [0, 0] as const, size: [gw, gh] as const }];
  const step = CELL + GAP;
  // Sections drawn apart: each column or row edge where one ends and another starts gets a gap.
  const breaksX = new Set(parts.flatMap((p) => [p.at[0], p.at[0] + p.size[0]]));
  const breaksY = new Set(parts.flatMap((p) => [p.at[1], p.at[1] + p.size[1]]));
  const offX = (x: number): number =>
    x * step + [...breaksX].filter((b) => b > 0 && b <= x).length * APART;
  const offY = (y: number): number =>
    y * step + [...breaksY].filter((b) => b > 0 && b <= y).length * APART;
  const w = offX(gw) + GAP;
  const h = offY(gh) + GAP;
  return (
    <svg
      className="idp-layout"
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`${parts.length} ${parts.length === 1 ? 'section' : 'sections'}`}
    >
      {parts.flatMap((p, i) =>
        Array.from({ length: p.size[0] * p.size[1] }, (_, c) => {
          const x = p.at[0] + (c % p.size[0]);
          const y = p.at[1] + Math.floor(c / p.size[0]);
          return (
            <rect
              key={`${i}-${c}`}
              x={GAP + offX(x)}
              y={GAP + offY(y)}
              width={CELL}
              height={CELL}
            />
          );
        }),
      )}
    </svg>
  );
}

/** Every cell a grid holds: across its sections, or the whole box without any. */
export function cellsOf(
  grid: readonly [number, number],
  sections: readonly LayoutSection[] | undefined,
): number {
  return sections ? sections.reduce((n, s) => n + s.size[0] * s.size[1], 0) : grid[0] * grid[1];
}
