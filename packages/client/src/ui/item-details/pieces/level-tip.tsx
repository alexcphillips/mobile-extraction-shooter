import { ARM_THROUGH, LEVELS, throughArmor } from '@mes/shared';
import type { ReactNode } from 'react';
import { levelColor } from '../../levels';

/*
 * The level tips: a round's penetration (ammo.md → Penetration help tip) and an armor's
 * protection (armor.md → Protection level), worked out from the armor rules (throughArmor,
 * from ARMOR), never written by hand, with level numbers in their level's color and a
 * shield for each level under them: shattered where all of a round's damage gets through,
 * broken and cracked for the shares between, whole where it's stopped.
 */

function Lv({ level }: { level: number }): ReactNode {
  return (
    <b className="idp-lv" style={{ color: levelColor(level) }}>
      {level}
    </b>
  );
}

const pct = (f: number): string => `${Math.round(f * 100)}%`;

type ShieldState = 'shattered' | 'broken' | 'cracked' | 'whole';

function stateOf(share: number): ShieldState {
  if (share >= 1) return 'shattered';
  if (share <= 0) return 'whole';
  return share > 0.5 ? 'broken' : 'cracked';
}

const CRACKS: Record<ShieldState, string> = {
  whole: '',
  cracked: 'M12 5l-1 5 2 3',
  broken: 'M12 4l-2 6 3 3-2 6M8 9l3 1',
  shattered: 'M12 3l-3 6 4 3-3 7M6 8l4 2M17 9l-4 3M14 17l-2-3',
};

function Shield({ level, share, of }: { level: number; share: number; of: string }): ReactNode {
  const state = stateOf(share);
  return (
    <span
      className={`idp-shield is-${state}`}
      title={`Level ${level} ${of}: ${pct(share)} through`}
    >
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path
          d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"
          fill={state === 'shattered' ? 'none' : levelColor(level)}
          stroke={levelColor(level)}
          strokeWidth="1.5"
          opacity={state === 'shattered' ? 0.6 : 1}
        />
        {CRACKS[state] && (
          <path
            d={CRACKS[state]}
            fill="none"
            stroke="var(--bg)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        )}
      </svg>
      <small>{level}</small>
    </span>
  );
}

export function PenetrationTip({ level }: { level: number }): ReactNode {
  const own = throughArmor(level, level);
  const below = level > 1 ? throughArmor(level, level - 1) : null;
  const lower = level > 2 ? throughArmor(level, level - 2) : null;
  return (
    <>
      <p>
        Penetration level <Lv level={level} />. Through level <Lv level={level} /> armor, {pct(own)}{' '}
        of its damage gets through
        {below !== null && (
          <>
            ; through level <Lv level={level - 1} />, {pct(below)}
          </>
        )}
        {lower !== null && (
          <>
            ; through level <Lv level={level - 2} /> and lower, {pct(lower)}
          </>
        )}
        .
        {level < LEVELS && (
          <>
            {' '}
            Level <Lv level={level + 1} /> armor and above stops it.
          </>
        )}{' '}
        {level < ARM_THROUGH.level
          ? 'It stops in an arm.'
          : `It goes through an arm into the body behind with ${pct(ARM_THROUGH.share)} of its damage.`}
      </p>
      <span className="idp-shields" aria-label="Through each armor level">
        {Array.from({ length: LEVELS }, (_, i) => (
          <Shield key={i} level={i + 1} share={throughArmor(level, i + 1)} of="armor" />
        ))}
      </span>
    </>
  );
}

/** Levels as words: "3", "3 and 4", "1 to 3". */
function span(levels: readonly number[]): ReactNode {
  const first = levels[0]!;
  const last = levels[levels.length - 1]!;
  if (levels.length === 1) return <Lv level={first} />;
  return (
    <>
      <Lv level={first} /> {levels.length === 2 ? 'and' : 'to'} <Lv level={last} />
    </>
  );
}

/**
 * An armor's protection tip, mirroring the penetration tip from the other side: the round
 * levels it stops, those it partly stops with the share each gets through, and those that
 * go straight through, with a shield for each round level.
 */
export function ProtectionTip({ level }: { level: number }): ReactNode {
  const all = Array.from({ length: LEVELS }, (_, i) => i + 1);
  const stops = all.filter((r) => throughArmor(r, level) <= 0);
  const partly = all.filter((r) => throughArmor(r, level) > 0 && throughArmor(r, level) < 1);
  const through = all.filter((r) => throughArmor(r, level) >= 1);
  return (
    <>
      <p>
        Protection level <Lv level={level} />.
        {stops.length > 0 && <> It stops level {span(stops)} rounds.</>}
        {partly.map((r) => (
          <span key={r}>
            {' '}
            A level <Lv level={r} /> round gets {pct(throughArmor(r, level))} of its damage through.
          </span>
        ))}
        {through.length > 0 && <> Level {span(through)} rounds go straight through.</>}
      </p>
      <span className="idp-shields" aria-label="Against each round level">
        {all.map((r) => (
          <Shield key={r} level={r} share={throughArmor(r, level)} of="rounds" />
        ))}
      </span>
    </>
  );
}
