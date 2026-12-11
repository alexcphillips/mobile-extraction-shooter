import type { ReactNode } from 'react';
import type { Doing as DoingKind, RaidRow } from '../../../server/src/board-types';
import { OUTCOMES } from './api';

const DOING: Record<DoingKind, string> = {
  menu: 'In the menu',
  raid: 'In a raid',
  lost: 'Offline, raid never ended',
  offline: 'Offline',
};

export function Doing({ doing }: { doing: DoingKind }): ReactNode {
  return <span className={`doing doing-${doing}`}>{DOING[doing]}</span>;
}

export function Outcome({ raid }: { raid: Pick<RaidRow, 'outcome'> }): ReactNode {
  return (
    <span className={`outcome outcome-${raid.outcome ?? 'open'}`}>
      {raid.outcome ? (OUTCOMES[raid.outcome] ?? raid.outcome) : 'Not ended'}
    </span>
  );
}

export function Stat({
  name,
  value,
  title,
}: {
  name: string;
  value: ReactNode;
  title?: string;
}): ReactNode {
  return (
    <div className="stat" title={title}>
      <span>{name}</span>
      <b>{value}</b>
    </div>
  );
}
