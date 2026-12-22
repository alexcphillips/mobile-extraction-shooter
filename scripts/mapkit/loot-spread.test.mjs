// The spawn claim warnings (loot-spread.mjs): a head start on a major place, and a spawn
// with no place of its own. Made-up spawns and places, so each warning is shown to fire, and
// to stay quiet, by hand: Calder's southeast once reached no place first, the museum 11 m
// behind the east spawn, and its north the hotel 89 m before anyone.
import { describe, expect, it } from 'vitest';
import { claimWarnings, LEAD, placeClaims, TIE } from './loot-spread.mjs';

const places = [
  { id: 'hotel', share: 0.2 },
  { id: 'museum', share: 0.05 },
];
const spawn = (id, hotel, museum) => ({ id, to: { hotel, museum } });

describe('spawn claims', () => {
  it('warns of a head start on a major place, not on a minor one', () => {
    const w = claimWarnings([spawn('north', 90, 100), spawn('west', 90 + LEAD + 1, 40)], places);
    expect(w).toEqual([expect.stringMatching(/^head start: north reaches hotel 51 m/)]);
    expect(claimWarnings([spawn('north', 90, 100), spawn('west', 90 + LEAD, 40)], places)).toEqual(
      [],
    );
  });

  it('warns of a spawn first to no place, and names its closest call', () => {
    const w = claimWarnings(
      [spawn('north', 100, 300), spawn('east', 120, 72), spawn('southeast', 130, 83)],
      places,
    );
    expect(w).toEqual([
      'no place of its own: southeast reaches no place first; closest call museum, 11 m behind east',
    ]);
  });

  it('two spawns within TIE m of a place share it', () => {
    const sp = [spawn('east', 120, 72), spawn('southeast', 130, 72 + TIE)];
    const museum = placeClaims(sp, places).find((c) => c.id === 'museum');
    expect(museum.first.map((s) => s.id)).toEqual(['east', 'southeast']);
    expect(claimWarnings(sp, places)).toEqual([]);
  });

  it('a place a spawn cannot walk to is left out of its walks', () => {
    const sp = [spawn('north', 100, Infinity), spawn('east', 120, 72)];
    const museum = placeClaims(sp, places).find((c) => c.id === 'museum');
    expect(museum.order.map((s) => s.id)).toEqual(['east']);
  });
});
