import type { ReactNode } from 'react';
import { MAG_LEVEL_TEXT } from '../../../hud/mag-check';
import { Button, Icon } from '../../kit';
import { LevelTag } from './gun-details';

/*
 * A gun's ammo row (guns.md → The ammo row), under the buttons: loaded, the round's
 * picture with its level tag, the count against capacity (out of raid) or the magazine
 * check's level (in one, as the HUD never counts), and Unload beside them; empty, an
 * empty round and the caliber it loads.
 */
export function AmmoRow({
  round,
  rounds,
  capacity,
  band,
  caliber,
  onUnload,
}: {
  /** The next round's name, level and picture; null with nothing loaded. */
  round: { name: string; level: number; picture: string | null } | null;
  rounds: number;
  capacity: number;
  /** In a raid: the magazine check's level (magLevel) shown in place of the count. */
  band?: number | undefined;
  caliber: string;
  onUnload?: (() => void) | undefined;
}): ReactNode {
  if (!round || rounds <= 0)
    return (
      <section className="idp-ammo is-empty" aria-label="Ammo">
        <span className="idp-ammo-pic" aria-hidden="true">
          <Icon name="bullet" size={22} />
        </span>
        <span className="idp-ammo-text">Loads {caliber} ammo.</span>
      </section>
    );
  return (
    <section className="idp-ammo" aria-label="Ammo">
      <span className="idp-ammo-pic">
        {round.picture && <img src={round.picture} alt="" draggable={false} />}
      </span>
      <LevelTag level={round.level} />
      <span className="idp-ammo-text">
        <b>{band === undefined ? `${rounds}/${capacity}` : MAG_LEVEL_TEXT[band]}</b>
        <span>{round.name}</span>
      </span>
      {onUnload && <Button onClick={onUnload}>Unload</Button>}
    </section>
  );
}
