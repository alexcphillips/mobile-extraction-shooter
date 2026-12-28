// The map index made at build time (packages/client/map-index.mjs).
declare module 'virtual:map-index' {
  import type { Hotspot } from '@mes/shared';
  const index: {
    /** [item id, where it's found] */
    hotspots: [string, Hotspot[]][];
    /** [map id, [item id, items a raid]] for every raid a player can pick */
    rates: [string, [string, number][]][];
  };
  export default index;
}
