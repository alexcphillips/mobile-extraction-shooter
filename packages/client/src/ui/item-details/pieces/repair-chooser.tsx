import { useState, type ReactNode } from 'react';
import { Button, Empty, ListRow, Modal } from '../../kit';
import { DurabilityValue } from './durability-bar';
import { PartPicture } from './part-picture';

/*
 * The repair chooser (features/item-details/repair-kits.md → Repairs), shared by the Repair
 * buttons and a kit dragged onto a helmet whose visor is damaged too: the pieces with their
 * bars, then the kits that mend the one picked. Tapping a kit repairs; with the kit already
 * named (a drag), tapping a piece does. Tapping outside cancels.
 */

export interface ChooserPiece {
  /** Its key: the item itself, or the visor fitted to it. */
  key: 'self' | 'fitted';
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
  /** The pieces this kit mends now. */
  mends: readonly ('self' | 'fitted')[];
}

export function RepairChooser({
  pieces,
  kits,
  kitGiven,
  onRepair,
  onCancel,
}: {
  pieces: readonly ChooserPiece[];
  kits: readonly ChooserKit[];
  /** A drag named the kit: the chooser only picks the piece. */
  kitGiven: boolean;
  onRepair: (piece: 'self' | 'fitted', kit: string) => void;
  onCancel: () => void;
}): ReactNode {
  const [piece, setPiece] = useState<'self' | 'fitted' | null>(
    pieces.length === 1 ? pieces[0]!.key : null,
  );
  const usable = piece ? kits.filter((k) => k.mends.includes(piece)) : [];
  return (
    <Modal
      title="Repair"
      className="idp-chooser"
      onCancel={onCancel}
      actions={<Button onClick={onCancel}>Cancel</Button>}
    >
      <section className="idp-group">
        <h4>{kitGiven ? 'Repair which?' : 'Piece'}</h4>
        {pieces.map((p) => (
          <ListRow
            key={p.key}
            lead={<PartPicture picture={p.picture} color={p.color} />}
            name={p.name}
            meta={<DurabilityValue now={p.now} max={p.max} start={p.start} />}
            open={!kitGiven && piece === p.key}
            onClick={() => (kitGiven ? onRepair(p.key, kits[0]!.key) : setPiece(p.key))}
          />
        ))}
      </section>
      {!kitGiven && (
        <section className="idp-group">
          <h4>Kit</h4>
          {!piece ? (
            <Empty>Pick a piece to repair.</Empty>
          ) : usable.length ? (
            usable.map((k) => (
              <ListRow
                key={k.key}
                lead={<PartPicture picture={k.picture} color={k.color} />}
                name={k.name}
                meta={k.meta}
                onClick={() => onRepair(piece, k.key)}
              />
            ))
          ) : (
            <Empty>No kit within reach mends it.</Empty>
          )}
        </section>
      )}
    </Modal>
  );
}
