import { describe, expect, it } from 'vitest';
import { linkId, linkOrder } from './link-id';

describe('linkOrder', () => {
  it('knows the other socket of a pair, a redial, and a page that loaded again', () => {
    expect(linkOrder(linkId('a', 1), linkId('a', 1))).toBe('same');
    expect(linkOrder(linkId('a', 9), linkId('a', 10))).toBe('newer');
    expect(linkOrder(linkId('a', 9), linkId('b', 1))).toBe('newer');
  });

  it('never lets a socket of an earlier dial, slow to arrive, take the place of a later one', () => {
    expect(linkOrder(linkId('a', 2), linkId('a', 1))).toBe('older');
  });

  it('takes sockets that name no link (scripts) as one pair', () => {
    expect(linkOrder('', '')).toBe('same');
  });
});
