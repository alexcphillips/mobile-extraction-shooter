import type { ReactNode } from 'react';

/** Every item's flavor text, until items have their own. */
export const PLACEHOLDER_FLAVOR = 'Placeholder';

/** The flavor text at the foot of the panel. */
export function Flavor({ text }: { text: string }): ReactNode {
  return <p className="idp-flavor">{text}</p>;
}
