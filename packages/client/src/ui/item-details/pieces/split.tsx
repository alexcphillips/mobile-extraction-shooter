import { useState, type ReactNode } from 'react';
import { Button, QuantitySlider } from '../../kit';

/**
 * Splitting a stack, in the button grid's place: QTY with the new stack's count out of
 * the stack's, the slider (half, rounded down, to start), then Cancel and Split.
 */
export function SplitSection({
  stack,
  onCancel,
  onSplit,
}: {
  stack: number;
  onCancel: () => void;
  onSplit: (count: number) => void;
}): ReactNode {
  const [n, setN] = useState(() => Math.max(1, Math.floor(stack / 2)));
  const count = Math.min(n, stack - 1);
  return (
    <div className="idp-split">
      <div className="idp-split-qty">
        <span className="idp-split-label">QTY</span>
        <b>
          {count} / {stack}
        </b>
      </div>
      <QuantitySlider value={count} min={1} max={stack - 1} onChange={setN} />
      <div className="idp-split-actions">
        <Button onClick={onCancel}>Cancel</Button>
        <Button kind="main" onClick={() => onSplit(count)}>
          Split
        </Button>
      </div>
    </div>
  );
}
