import { useState, type ReactNode } from 'react';

/**
 * A typed whole number (a price, how many): the digits as typed while it has focus, so it can
 * be emptied and retyped without a 0 left in front ("0450"); what it holds once left. Tapping
 * in selects it, so typing replaces it. Empty counts as 0 while typing; above `max` is `max`.
 * The page clamps to its own minimum, which shows once the field is left.
 */
export function NumberField({
  value,
  max,
  onChange,
  className,
  label,
}: {
  value: number;
  max?: number;
  onChange: (n: number) => void;
  className?: string;
  /** For a field without a visible label of its own. */
  label?: string;
}): ReactNode {
  /** The digits being typed, or null when not being edited (it shows `value`). */
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input
      className={`ui-field is-number ${className ?? ''}`}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      enterKeyHint="done"
      autoComplete="off"
      aria-label={label}
      value={typed ?? String(value)}
      onFocus={(e) => {
        setTyped(String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => {
        let digits = e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
        if (max !== undefined && digits !== '' && Number(digits) > max) digits = String(max);
        setTyped(digits);
        onChange(digits === '' ? 0 : Number(digits));
      }}
      onBlur={() => setTyped(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
}
