import type { ReactNode } from 'react';

/** A part's picture in a slot panel's rows: the item on its rarity, at a glance. */
export function PartPicture({
  picture,
  color,
}: {
  picture: string | null;
  color: string;
}): ReactNode {
  return (
    <span className="idp-part-pic" style={{ background: `${color}33`, borderColor: color }}>
      {picture && <img src={picture} alt="" draggable={false} />}
    </span>
  );
}
