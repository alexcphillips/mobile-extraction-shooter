import type { ReactNode } from 'react';
import { ListRow } from '../../kit';

/** The guns that fire a round, each opening its own panel (ammo.md → Firearms). */
export function GunList({
  guns,
  onOpen,
  empty = 'No gun fires it yet.',
}: {
  guns: readonly { id: string; name: string }[];
  onOpen: (id: string) => void;
  empty?: string;
}): ReactNode {
  if (!guns.length) return <p>{empty}</p>;
  return (
    <div className="idp-gun-list">
      {guns.map((g) => (
        <ListRow key={g.id} name={g.name} onClick={() => onOpen(g.id)} />
      ))}
    </div>
  );
}
