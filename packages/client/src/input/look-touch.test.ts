import { expect, it } from 'vitest';
import { AUTO_STEADY_MS, FIRE_STEADY_SLOP, lookTouch, moveLookTouch } from './look-touch';

it('turns with every move of an ordinary look touch', () => {
  const t = lookTouch(100, 100);
  moveLookTouch(t, 103, 98, 0);
  expect([t.dx, t.dy]).toEqual([3, -2]);
  moveLookTouch(t, 104, 98, 0);
  expect([t.dx, t.dy]).toEqual([1, 0]);
});

it("holds the view still through a steady touch's roll, however many moves it takes", () => {
  const t = lookTouch(100, 100, Infinity);
  for (const x of [105, 95, 110, 100 + FIRE_STEADY_SLOP]) {
    moveLookTouch(t, x, 100, 0);
    expect([t.dx, t.dy]).toEqual([0, 0]);
  }
});

it('turns once a steady touch slides past the slop, without a jump', () => {
  const t = lookTouch(100, 100, Infinity);
  const past = 100 + FIRE_STEADY_SLOP + 1;
  moveLookTouch(t, past, 100, 0);
  expect([t.dx, t.dy]).toEqual([0, 0]);
  moveLookTouch(t, past + 4, 101, 0);
  expect([t.dx, t.dy]).toEqual([4, 1]);
  // Back near where it landed it still turns.
  moveLookTouch(t, 101, 101, 0);
  expect(t.dx).toBe(101 - past - 4);
});

it("frees an automatic's touch once the press outlasts a tap, without a jump", () => {
  const t = lookTouch(100, 100, 1000 + AUTO_STEADY_MS);
  moveLookTouch(t, 108, 100, 1000 + AUTO_STEADY_MS - 1);
  expect([t.dx, t.dy]).toEqual([0, 0]);
  moveLookTouch(t, 110, 100, 1000 + AUTO_STEADY_MS);
  expect([t.dx, t.dy]).toEqual([0, 0]);
  moveLookTouch(t, 111, 103, 1000 + AUTO_STEADY_MS + 16);
  expect([t.dx, t.dy]).toEqual([1, 3]);
});
