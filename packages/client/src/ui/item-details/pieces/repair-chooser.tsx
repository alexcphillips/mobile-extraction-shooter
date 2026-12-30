import type { ReactNode } from 'react';
import { Button, Empty, ListRow, Modal } from '../../kit';
import { DurabilityValue } from './durability-bar';
import { PartPicture } from './part-picture';

/*
 * The repair chooser (features/item-details/repair-kits.md → Repairs), opened by a Repair
 * button when several kits could mend the piece: the piece with its bar, then the kits.
 * Tapping a kit repairs; tapping outside cancels.
 */

export interface ChooserPiece {
  name: string;
  picture: string | null;
  color: string;
  now: number;
  max: number;
  start: number;
}

export interface ChooserKit {
  key: string;
  name: string;
  /** "Your pockets · 42 points left". */
  meta: string;
  picture: string | null;
  color: string;
}

export function RepairChooser({
  piece,
  kits,
  onRepair,
  onCancel,
}: {
  piece: ChooserPiece;
  kits: readonly ChooserKit[];
  onRepair: (kit: string) => void;
  onCancel: () => void;
}): ReactNode {
  return (
    <Modal
      title="Repair"
      className="idp-chooser"
      onCancel={onCancel}
      actions={<Button onClick={onCancel}>Cancel</Button>}
    >
      <section className="idp-group">
        <h4>Piece</h4>
        <ListRow
          lead={<PartPicture picture={piece.picture} color={piece.color} />}
          name={piece.name}
          meta={<DurabilityValue now={piece.now} max={piece.max} start={piece.start} />}
        />
      </section>
      <section className="idp-group">
        <h4>Kit</h4>
        {kits.length ? (
          kits.map((k) => (
            <ListRow
              key={k.key}
              lead={<PartPicture picture={k.picture} color={k.color} />}
              name={k.name}
              meta={k.meta}
              onClick={() => onRepair(k.key)}
            />
          ))
        ) : (
          <Empty>No kit within reach mends it.</Empty>
        )}
      </section>
    </Modal>
  );
}
