import type { ReactNode } from 'react';
import { ChipRow, Notice } from './kit';

/** One setting picked from a few, in the settings modal: its name, the kit's chip row, a hint. */
export function Choice<T extends string>(props: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  hint?: ReactNode;
  onChange: (value: T) => void;
}): ReactNode {
  return (
    <fieldset>
      <legend>{props.label}</legend>
      <ChipRow
        label={props.label}
        chips={props.options.map(([id, label]) => ({ id, label }))}
        on={props.value}
        onPick={(id) => props.onChange(id as T)}
      />
      {props.hint && (
        <Notice kind="hint" className="hint">
          {props.hint}
        </Notice>
      )}
    </fieldset>
  );
}
