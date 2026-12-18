import type { ReactNode } from 'react';
import { Button, Empty, ListRow } from '../../kit';
import { PartPicture } from './part-picture';

/*
 * A helmet mount's attached panel (armor.md → Helmet mounts), as a gun slot's: the fitted
 * visor or goggles with its short details and Unequip, the ones within reach that fit,
 * and a market link.
 */

export interface MountPart {
  id: string;
  name: string;
  /** Its short details: "Lv.3 · 40/40", "Narrows the view". */
  facts: string;
  picture: string | null;
  color: string;
}

export function MountPanel({
  fitted,
  choices,
  onUnequip,
  repair,
  onMarket,
  market,
}: {
  fitted: MountPart | null;
  choices: readonly (MountPart & { where: string; run: () => void })[];
  onUnequip?: (() => void) | undefined;
  /** Repairs the fitted visor (repair-kits.md → Repairs); `why` grays it out. */
  repair?: { why: string | null; run: () => void } | undefined;
  onMarket?: (() => void) | undefined;
  /** What the market row names: "Night vision", "Visors and night vision". */
  market: string;
}): ReactNode {
  return (
    <>
      {fitted && (
        <section className="idp-slot-fitted">
          <PartPicture picture={fitted.picture} color={fitted.color} />
          <b>{fitted.name}</b>
          <span className="idp-part-changes">{fitted.facts}</span>
          {onUnequip && <Button onClick={onUnequip}>Unequip</Button>}
          {repair && (
            <Button disabled={!!repair.why} title={repair.why ?? undefined} onClick={repair.run}>
              {repair.why ? `Repair · ${repair.why}` : 'Repair'}
            </Button>
          )}
        </section>
      )}
      <section className="idp-group">
        <h4>Fits here</h4>
        {choices.length ? (
          choices.map((c) => (
            <ListRow
              key={c.id}
              lead={<PartPicture picture={c.picture} color={c.color} />}
              name={c.name}
              meta={`${c.where} · ${c.facts}`}
              onClick={c.run}
            />
          ))
        ) : (
          <Empty>Nothing within reach fits.</Empty>
        )}
      </section>
      {onMarket && (
        <section className="idp-group">
          <h4>Market</h4>
          <ListRow name={market} meta="Everything that fits" onClick={onMarket} />
        </section>
      )}
    </>
  );
}
