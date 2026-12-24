import type { KnifeModel, PlainModel } from '@mes/shared';

/*
 * The models of what every player has and that isn't an item: the knife (shared
 * sim/knife.ts, in the frame of a gun: the blade along −z, meters) and the vault's picture
 * beside its grid. Kept here, not in content/items, so no list of items can show them.
 */

export const KNIFE_MODEL: KnifeModel = {
  parts: [
    {
      type: 'loft',
      name: 'pommel',
      group: 'handle',
      pos: [0, 0, 0.06],
      pitch: 90,
      sides: 8,
      rings: [
        [0, 0.024, 0.03],
        [0.004, 0.03, 0.037],
        [0.012, 0.028, 0.034],
      ],
      color: '#3a3d40',
    },
    {
      type: 'loft',
      name: 'leather grip',
      group: 'handle',
      pos: [0, 0, 0],
      pitch: 90,
      sides: 8,
      rings: [
        [-0.062, 0.021, 0.027],
        [-0.02, 0.026, 0.033],
        [0.025, 0.025, 0.031],
        [0.061, 0.023, 0.029],
      ],
      color: '#6a4128',
    },
    {
      type: 'loft',
      name: 'grip groove 1',
      group: 'handle',
      pos: [0, 0, -0.044],
      pitch: 90,
      sides: 8,
      rings: [
        [-0.0014, 0.0238, 0.0302],
        [0.0014, 0.0238, 0.0302],
      ],
      color: '#42271a',
    },
    {
      type: 'loft',
      name: 'grip groove 2',
      group: 'handle',
      pos: [0, 0, -0.015],
      pitch: 90,
      sides: 8,
      rings: [
        [-0.0014, 0.0268, 0.0338],
        [0.0014, 0.0268, 0.0338],
      ],
      color: '#42271a',
    },
    {
      type: 'loft',
      name: 'grip groove 3',
      group: 'handle',
      pos: [0, 0, 0.014],
      pitch: 90,
      sides: 8,
      rings: [
        [-0.0014, 0.0264, 0.0328],
        [0.0014, 0.0264, 0.0328],
      ],
      color: '#42271a',
    },
    {
      type: 'loft',
      name: 'grip groove 4',
      group: 'handle',
      pos: [0, 0, 0.043],
      pitch: 90,
      sides: 8,
      rings: [
        [-0.0014, 0.0249, 0.0312],
        [0.0014, 0.0249, 0.0312],
      ],
      color: '#42271a',
    },
    {
      type: 'slab',
      name: 'guard',
      group: 'guard',
      pos: [0, -0.002, -0.066],
      pitch: 90,
      size: [0.017, 0.007, 0.062],
      corners: [0.007, 0.007, 0.007, 0.007],
      segments: 2,
      color: '#3a3d40',
    },
    {
      type: 'box',
      name: 'ricasso',
      group: 'blade',
      pos: [0, -0.0005, -0.077],
      size: [0.0046, 0.029, 0.018],
      color: '#8d8f91',
    },
    {
      type: 'hull',
      name: 'blade flat',
      group: 'blade',
      pos: [0, 0, 0],
      color: '#8d8f91',
      points: [
        [-0.0025, 0.015, -0.084],
        [0.0025, 0.015, -0.084],
        [-0.0025, 0.015, -0.172],
        [0.0025, 0.015, -0.172],
        [-0.0025, -0.003, -0.084],
        [0.0025, -0.003, -0.084],
        [-0.0025, -0.001, -0.222],
        [0.0025, -0.001, -0.222],
        [0, 0.004, -0.246],
      ],
    },
    {
      type: 'hull',
      name: 'ground edge',
      group: 'blade',
      pos: [0, 0, 0],
      color: '#c3c8cc',
      points: [
        [-0.0025, -0.003, -0.084],
        [0.0025, -0.003, -0.084],
        [0, -0.0155, -0.088],
        [0, -0.0155, -0.192],
        [0, -0.0115, -0.222],
        [-0.0025, -0.001, -0.222],
        [0.0025, -0.001, -0.222],
        [0, 0.004, -0.246],
      ],
    },
    {
      type: 'box',
      name: 'fuller',
      group: 'blade',
      pos: [0, 0.0075, -0.127],
      size: [0.0064, 0.0045, 0.078],
      color: '#5d6165',
    },
  ],
  grip: [0, 0, 0],
};

export const VAULT_MODEL: PlainModel = {
  parts: [
    { type: 'box', pos: [0, 0.11, 0], size: [0.3, 0.22, 0.22], color: '#4a5157' },
    { type: 'box', pos: [0, 0.11, 0.112], size: [0.24, 0.16, 0.01], color: '#3a4045' },
    {
      type: 'cylinder',
      pos: [0.05, 0.11, 0.12],
      pitch: 90,
      radius: 0.03,
      height: 0.012,
      sides: 12,
      color: '#c8a24a',
    },
    { type: 'box', pos: [-0.07, 0.11, 0.12], size: [0.03, 0.06, 0.012], color: '#c8a24a' },
  ],
};
