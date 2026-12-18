import type { ReactNode } from 'react';

/** How many, on a slider with minus and plus at its ends (ui.md, Quantity slider): Split, Sell, List and Buy. */
export function QuantitySlider({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}): ReactNode {
  return (
    <div className="ui-qty-slider">
      <button
        type="button"
        aria-label="One fewer"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        aria-label="How many"
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <button
        type="button"
        aria-label="One more"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
