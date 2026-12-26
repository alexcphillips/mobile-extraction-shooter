import { useEffect, useState, type ReactNode } from 'react';
import { Button } from './button';

/** How long the question stays up before the button goes back to its label, ms. */
const ASK_MS = 4000;

/**
 * A button that asks before it acts (ui.md, Confirm button): the first tap swaps its label
 * for the question in the gain color, the second runs the action, with the button busy
 * until it resolves. The question goes away after a few seconds, when the button loses
 * focus, or when what it asks changes (a new count or price), so a stale question is never
 * answered by mistake. For spending, selling and handing things over; something
 * destructive asks in a Modal.
 */
export function ConfirmButton({
  kind = 'secondary',
  label,
  confirm,
  disabled = false,
  onConfirm,
}: {
  kind?: 'secondary' | 'main';
  label: string;
  /** The question, ending in "?": "Sell 3 for $1,200?". */
  confirm: string;
  disabled?: boolean;
  onConfirm: () => void | Promise<void>;
}): ReactNode {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setAsking(false);
  }, [confirm, disabled]);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), ASK_MS);
    return () => clearTimeout(t);
  }, [asking]);
  return (
    <Button
      kind={kind}
      asking={asking}
      busy={busy}
      disabled={disabled}
      onBlur={() => setAsking(false)}
      onClick={() => {
        if (!asking) return setAsking(true);
        setAsking(false);
        const done = onConfirm();
        if (!done) return;
        setBusy(true);
        void done.finally(() => setBusy(false));
      }}
    >
      {asking ? confirm : label}
    </Button>
  );
}
