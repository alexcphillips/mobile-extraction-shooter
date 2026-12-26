import type { ReactNode, Ref } from 'react';

/**
 * A typed line of text (ui.md, Text field): a username, a password, a code. It never
 * capitalizes, corrects or spell-checks what's typed (names and codes aren't prose). The
 * screen gives it a width through `className`; a whole number is a NumberField.
 */
export function TextField({
  value,
  onChange,
  label,
  type = 'text',
  placeholder,
  maxLength,
  id,
  name,
  autoComplete = 'off',
  readOnly = false,
  mono = false,
  selectOnFocus = false,
  inputRef,
  className = '',
}: {
  value: string;
  /** Left out for a field that only shows its value (`readOnly`). */
  onChange?: (text: string) => void;
  /** For a field without a visible label of its own. */
  label?: string;
  type?: 'text' | 'password';
  placeholder?: string;
  maxLength?: number;
  /** For a visible `<label htmlFor>`. */
  id?: string;
  /** The form field's name, which password managers go by. */
  name?: string;
  autoComplete?: string;
  readOnly?: boolean;
  /** In the monospace face: a code to copy. */
  mono?: boolean;
  /** Tapping in selects it all, to copy or replace. */
  selectOnFocus?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
}): ReactNode {
  return (
    <input
      ref={inputRef}
      className={`ui-field${mono ? ' is-mono' : ''} ${className}`}
      type={type}
      id={id}
      name={name}
      value={value}
      placeholder={placeholder}
      maxLength={maxLength}
      readOnly={readOnly}
      aria-label={label}
      autoComplete={autoComplete}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      onFocus={selectOnFocus ? (e) => e.target.select() : undefined}
      onChange={onChange ? (e) => onChange(e.target.value) : undefined}
    />
  );
}
