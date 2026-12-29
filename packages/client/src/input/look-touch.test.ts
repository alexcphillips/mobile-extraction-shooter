import { expect, it } from 'vitest';
import { FIRE_STEADY_SLOP, lookTouch, moveLookTouch } from './look-touch';

it('turns with every move of an ordinary look touch', () => {
  const t = lookTouch(100, 100);
  moveLookTouch(t, 103, 98);
  expect([t.dx, t.dy]).toEqual([3, -2]);
  moveLookTouch(t, 104, 98);
  expect([t.dx, t.dy]).toEqual([1, 0]);
});

it("holds the view still through a steady touch's roll, however many moves it takes", () => {
  const t = lookTouch(100, 100, true);
  for (const x of [105, 95, 110, 100 + FIRE_STEADY_SLOP]) {
    moveLookTouch(t, x, 100);
    expect([t.dx, t.dy]).toEqual([0, 0]);
  }
});

it('turns once a steady touch slides past the slop, without a jump', () => {
  const t = lookTouch(100, 100, true);
  const past = 100 + FIRE_STEADY_SLOP + 1;
  moveLookTouch(t, past, 100);
  expect([t.dx, t.dy]).toEqual([0, 0]);
  moveLookTouch(t, past + 4, 101);
  expect([t.dx, t.dy]).toEqual([4, 1]);
  // Back near where it landed it still turns.
  moveLookTouch(t, 101, 101);
  expect(t.dx).toBe(101 - past - 4);
});
