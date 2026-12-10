import { expect, test } from 'vitest';
import { mixCars } from './cars.mjs';
import { loadPrefabs } from './sim.mjs';

const car = (id, extra = {}) => ({ type: 'prefab', prefab: 'car', id, pos: [0, 0, 0], ...extra });

test('mixes the cars, leaving kept ones, named bodies and paints as asked', () => {
  const row = Array.from({ length: 14 }, (_, i) => car(`c${i}`));
  const taxi = car('taxi-1');
  const tow = car('tow', { colors: { paint: '#111111' } });
  const nodes = [taxi, tow, { type: 'group', nodes: row }, { type: 'prefab', prefab: 'box-van' }];
  mixCars(nodes, { keep: /taxi/, as: { tow: 'car-pickup' } });
  expect(taxi).toEqual(car('taxi-1'));
  expect(tow).toMatchObject({ prefab: 'car-pickup', colors: { paint: '#111111' } });
  expect(new Set(row.map((n) => n.prefab)).size).toBe(4);
  for (let i = 1; i < row.length; i++)
    expect(`${row[i].prefab} ${row[i].colors.paint}`).not.toBe(
      `${row[i - 1].prefab} ${row[i - 1].colors.paint}`,
    );
  for (const n of row) expect(loadPrefabs().has(n.prefab)).toBe(true);
});
