/**
 * A seed for something only drawn (a visor's cracks), for an item made outside a raid: by a
 * vendor, the stash or the board. Kept out of sim/, where nothing may be random but the
 * raid's own rng (createItem takes that instead).
 */
export function looksSeed(): number {
  return Math.floor(Math.random() * 1e9);
}
