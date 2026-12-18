import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../kit';

/*
 * The effect rows (armor.md → Armor effects): benefits in the gain color with an icon,
 * number penalties with a bar stack in the danger color rising from the bottom, and
 * yes-or-no penalties in the danger color with an icon. A type works out the rows.
 */

/** How many bars a stack has. */
export const EFFECT_BARS = 5;

export interface EffectRow {
  label: string;
  value?: string | undefined;
  /** gain: a benefit; danger: a cost; plain: a fact (a med's activation time). */
  tone: 'gain' | 'danger' | 'plain';
  /** The icon, where the tone's own doesn't say it. */
  icon?: IconName | undefined;
  /** A number penalty: how many of EFFECT_BARS are lit. */
  bars?: number | undefined;
}

export function EffectRows({
  title,
  rows,
}: {
  title: string;
  rows: readonly EffectRow[];
}): ReactNode {
  if (!rows.length) return null;
  return (
    <section className="idp-effects" aria-label={title}>
      <h4>{title}</h4>
      {rows.map((r) => (
        <div key={r.label} className={`idp-effect is-${r.tone}`}>
          {r.bars !== undefined ? (
            <span className="idp-effect-bars" aria-label={`${r.bars} of ${EFFECT_BARS}`}>
              {Array.from({ length: EFFECT_BARS }, (_, i) => (
                <i key={i} className={i < r.bars! ? 'is-lit' : ''} />
              ))}
            </span>
          ) : (
            <Icon name={r.icon ?? (r.tone === 'gain' ? 'gain' : 'blocked')} size={14} />
          )}
          <span className="idp-effect-label">{r.label}</span>
          {r.value && <span className="idp-effect-value">{r.value}</span>}
        </div>
      ))}
    </section>
  );
}
