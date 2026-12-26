import { LAYOUT_SLOTS, equippedLayout, type Settings } from '@mes/shared';
import { useRef, useState, type ReactNode } from 'react';
import { decodeLayout, encodeLayout } from '../hud/layout-code';
import { settings } from '../settings';
import { Button, TextField } from './kit';
import { Choice } from './settings-choice';

const isDefault = (s: Settings, slot: number): boolean => {
  const l = s.layouts[slot]!;
  return Object.keys(l.placements).length === 0 && l.hidden.length === 0;
};

/**
 * The button layouts in settings (UX-4, 2026-11-08): pick which of the saved layouts is
 * equipped, edit it, and share it as a code to copy and paste (no server).
 */
export function LayoutSettings(props: { s: Settings; onEdit: () => void }): ReactNode {
  const { s } = props;
  const slot = s.equippedLayout;
  const code = encodeLayout(equippedLayout(s));
  const codeField = useRef<HTMLInputElement>(null);
  const [pasted, setPasted] = useState('');
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const equip = (i: number): void => {
    setConfirming(false);
    setMessage(null);
    settings.update((d) => {
      d.equippedLayout = i;
    });
  };

  const copy = (): void => {
    codeField.current?.select();
    // The clipboard needs a secure page; elsewhere the code is selected to copy by hand.
    const byHand = (): void => setMessage({ text: 'Copy the selected code.' });
    if (!navigator.clipboard) return byHand();
    navigator.clipboard.writeText(code).then(() => setMessage({ text: 'Code copied.' }), byHand);
  };

  const load = (sure: boolean): void => {
    const layout = decodeLayout(pasted);
    if ('error' in layout) {
      setMessage({ text: layout.error, bad: true });
      return;
    }
    // Replacing a layout you've made asks first; there's no getting it back.
    if (!sure && !isDefault(s, slot)) {
      setConfirming(true);
      return;
    }
    settings.update((d) => {
      d.layouts[slot] = layout;
    });
    setConfirming(false);
    setPasted('');
    setMessage({ text: `Loaded into Layout ${slot + 1}.` });
  };

  return (
    <>
      <Choice
        label="Button layout"
        value={String(slot)}
        options={Array.from(
          { length: LAYOUT_SLOTS },
          (_, i) => [String(i), `Layout ${i + 1}`] as const,
        )}
        hint="Each layout keeps its own button places, sizes and hidden buttons. The one picked is used in raids."
        onChange={(id) => equip(Number(id))}
      />
      <div className="settings-buttons">
        <Button onClick={props.onEdit}>Edit layout {slot + 1}</Button>
      </div>
      <div className="layout-share">
        <label>
          <span>Share code</span>
          <TextField inputRef={codeField} readOnly mono selectOnFocus value={code} />
        </label>
        <Button onClick={copy}>Copy</Button>
      </div>
      <div className="layout-share">
        <label>
          <span>Paste a code</span>
          <TextField
            mono
            value={pasted}
            placeholder="MES1-…"
            onChange={(text) => {
              setPasted(text);
              setConfirming(false);
              setMessage(null);
            }}
          />
        </label>
        {confirming ? (
          <>
            <Button onClick={() => setConfirming(false)}>Cancel</Button>
            <Button kind="danger" onClick={() => load(true)}>
              Replace layout {slot + 1}
            </Button>
          </>
        ) : (
          <Button disabled={!pasted.trim()} onClick={() => load(false)}>
            Load
          </Button>
        )}
      </div>
      {message && <p className={message.bad ? 'hint bad' : 'hint'}>{message.text}</p>}
    </>
  );
}
