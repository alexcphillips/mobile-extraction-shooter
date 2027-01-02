// The map index made at build time (packages/client/map-index.mjs).
declare module 'virtual:map-index' {
  import type { CompiledMap, Hotspot } from '@mes/shared';
  /** A map from above, for the deploy screen. */
  export interface MapOverviewDef {
    name: string;
    /** PMC squads in a raid on it, or null. */
    squads: number | null;
    floors?: CompiledMap['floors'];
    zones: CompiledMap['zones'];
    /** What's built, with a margin: what the view is framed on. */
    frame: { x: number; z: number; w: number; h: number };
    /** The terrain's extent, which the pictures cover. */
    ground: { x: number; z: number; w: number; h: number };
    /** Each floor's picture (one from above without floors), from the site's base. */
    pictures: string[];
  }
  const index: {
    /** [item id, where it's found] */
    hotspots: [string, Hotspot[]][];
    /** [map id, [item id, items a raid]] for every raid a player can pick */
    rates: [string, [string, number][]][];
    /** [map id, its overview] for every map the deploy screen can show */
    overviews: [string, MapOverviewDef][];
  };
  export default index;
}
