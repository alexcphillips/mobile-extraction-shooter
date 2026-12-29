import type { VendorDef } from '@mes/shared';
import type { ReactNode } from 'react';

/** A vendor's color, or the amber the screens use. */
export function vendorColor(vendor: VendorDef): string {
  return vendor.color ?? 'var(--accent)';
}

/** A vendor's mark: its initial on a hexagon in its color. */
export function Emblem({ vendor, small }: { vendor: VendorDef; small?: boolean }): ReactNode {
  return (
    <span
      className={`trader-emblem${small ? ' small' : ''}`}
      style={{ ['--vendor' as string]: vendorColor(vendor) }}
      aria-hidden
    >
      <span>{vendor.name[0]}</span>
    </span>
  );
}
