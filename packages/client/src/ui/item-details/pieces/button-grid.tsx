import type { ReactNode } from 'react';
import { Icon } from '../../kit';
import { buttonShows, gridButtons } from '../buttons';
import type { PanelButton } from '../section';

/**
 * The type's buttons, two columns of thin buttons with icons across the panel, sticky at
 * its top once scrolled. Out-of-raid buttons hide in a raid; one that can't act is grayed
 * and says why, under its label, where one that can says a note (what a Swap takes off).
 * They fill in from the left with no gaps, whichever a type has.
 */
export function ButtonGrid({
  buttons,
  inRaid,
}: {
  buttons: readonly (PanelButton | null)[];
  inRaid: boolean;
}): ReactNode {
  const shown = gridButtons(buttons, inRaid);
  if (!shown.length) return null;
  return (
    <div className="idp-buttons">
      {shown.map((b) => (
        <button
          key={b.id}
          type="button"
          className="idp-button"
          disabled={buttonShows(b, inRaid) === 'grayed'}
          title={b.why}
          onClick={b.onPress}
        >
          <Icon name={b.icon} size={16} />
          <span className="idp-button-label">{b.label}</span>
          {(b.why ?? b.note) && <span className="idp-button-why">{b.why ?? b.note}</span>}
        </button>
      ))}
    </div>
  );
}
