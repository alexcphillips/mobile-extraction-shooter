// The Dorms' north and south blocks, room by room, as data (the user approved the plan): read by
// port-barracks.mjs, which builds them, and port-dorms-plan.mjs, which draws and checks it.
//
// Sheet coordinates: meters from the block's middle, x east and z south on the map for both
// blocks. The south block is turned 180° on the map, so `blockPlan` negates it into its frame.
const X = 29.475;
const Z = 7.875;

// rooms: id → [x0, z0, x1, z1, kind, name, what's in it]
// links: [a, b, type, at] (TYPES, or 'key': a locked door); out: [room, side, at, type, new?]
// stairs: [x0, z0, x1, z1, open side]; blocks: furniture piled across a corridor [x, z]
export const BLOCKS = {
  bn: {
    title: 'Block 2 (north): the singles',
    sub: 'Single and shared rooms off two short corridors that do not line up. The courtyard is at the bottom.',
    court: 's',
    floors: [
      {
        name: 'Ground floor',
        rooms: {
          wh: [-X, -1.2, -23.5, Z, 'hall', 'West stair', 'mail, shoe bench'],
          r101: [-X, -Z, -23.5, -1.2, 'room', '2-101', 'corner single, desk, two windows'],
          r103: [-23.5, -Z, -18.5, -1.2, 'room', '2-103', 'twin beds; wall knocked through'],
          r105: [-18.5, -Z, -14, -1.2, 'room', '2-105', 'stripped single, bed frame'],
          men: [-14, -Z, -11, -1.2, 'wet', "Men's", 'stalls, showers'],
          wom: [-11, -Z, -8, -1.2, 'wet', "Women's", 'stalls, showers'],
          ca: [-23.5, -1.2, -8, 1, 'corr', '', ''],
          r102: [-23.5, 1, -19, Z, 'room', '2-102', 'night-shift worker: bed, wardrobe'],
          r104: [-19, 1, -13.5, Z, 'room', '2-104', 'family: double bed and a cot bed'],
          r106: [-13.5, 1, -8, Z, 'room', '2-106', 'squat: floor beds, bags'],
          hall: [-8, -3.4, 0, 3, 'hall', 'Main hall', 'notice board'],
          st: [-8, -Z, -4.75, -3.4, 'hall', '', ''],
          boil: [-4.75, -Z, 0, -3.4, 'store', 'Boiler', 'tank, meters'],
          lodge: [-8, 3, -4, Z, 'common', "Porter's lodge", 'hatch on the hall'],
          porch: [-4, 3, 0, Z, 'hall', 'Entrance', 'pigeonholes'],
          kit: [0, -Z, 6.5, -3, 'common', 'Shared kitchen', 'ranges, two fridges'],
          day: [0, -3, 6.5, 1, 'common', 'Day room', 'TV, couches'],
          doc: [6.5, -Z, 10.3, -3.2, 'common', "Nurse's office", 'desk, cabinets'],
          disp: [10.3, -Z, 13.5, -3.2, 'store', 'Dispensary', 'medical shelves'],
          bay: [6.5, -3.2, 13.5, 1, 'common', 'Sick bay', 'exam beds'],
          cb: [0, 1, 13.5, 3, 'corr', '', ''],
          pass: [13.5, -Z, 15.7, 3, 'corr', '', ''],
          lin: [0, 3, 4, Z, 'store', 'Linen store', 'shelves'],
          r108: [4, 3, 8.5, Z, 'room', '2-108', 'guitar, records, one bed'],
          r110: [8.5, 3, 13, Z, 'room', '2-110', 'card-school twin: table between beds'],
          r112: [13, 3, 17, Z, 'room', '2-112', 'vault into the laundry'],
          eh: [15.7, -Z, 23, 3, 'hall', 'East stair', 'bench, notice board'],
          lau: [17, 3, 23, Z, 'common', 'Laundry', 'washers, dryers'],
          wreck: [23, -Z, X, 3, 'wreck', '2-111', 'ceiling fallen in'],
          r114: [23, 3, X, Z, 'room', '2-114', 'beds shoved up as a barricade'],
        },
        stairs: [
          [-29.37, 4.72, -25.15, 7.77, 'e'],
          [-7.9, -7.775, -4.85, -3.555, 's'],
          [18.68, -7.77, 22.9, -4.72, 'w'],
        ],
        collapse: [25, -4.5, 27.4, 1.5, 's'],
        blocks: [[-18.3, -0.1]],
        out: [
          ['wh', 'w', 0.5, 'odoor', 'moved'],
          ['porch', 's', -2, 'odoor'],
          ['lau', 's', 19, 'odoor'],
          ['wreck', 'e', -1, 'odoor'],
          ['pass', 'n', 14.6, 'odoor', 'new'],
        ],
        links: [
          ['wh', 'r101', 'door', -25],
          ['wh', 'ca', 'gap', -0.1],
          ['ca', 'r103', 'door', -21.8],
          ['ca', 'r102', 'door', -20],
          ['r103', 'r105', 'breach', -5],
          ['r102', 'r104', 'port', 5.2],
          ['ca', 'r105', 'door', -16],
          ['ca', 'r104', 'door', -14.3],
          ['r104', 'r106', 'breach', 4],
          ['ca', 'men', 'door', -12.5],
          ['ca', 'r106', 'door', -10.7],
          ['ca', 'wom', 'door', -9],
          ['ca', 'hall', 'gap', -0.1],
          ['hall', 'st', 'well', -6.375],
          ['hall', 'boil', 'door', -2],
          ['boil', 'kit', 'door', -5.8],
          ['hall', 'porch', 'arch', -2],
          ['hall', 'lodge', 'hatch', -6.2],
          ['porch', 'lodge', 'door', 4.2],
          ['hall', 'cb', 'gap', 2],
          ['kit', 'day', 'hatch', 2],
          ['kit', 'day', 'door', 5.4],
          ['day', 'cb', 'arch', 3.6],
          ['kit', 'doc', 'port', -5],
          ['doc', 'bay', 'door', 7.6],
          ['disp', 'bay', 'door', 12],
          ['bay', 'cb', 'door', 9.4],
          ['bay', 'pass', 'door', 0],
          ['cb', 'pass', 'gap', 2],
          ['cb', 'lin', 'door', 1],
          ['cb', 'r108', 'door', 6.2],
          ['cb', 'r110', 'door', 11.5],
          ['pass', 'r112', 'door', 14.3],
          ['pass', 'eh', 'gap', -2.2],
          ['eh', 'lau', 'door', 21.5],
          ['r112', 'lau', 'port', 5.5],
          ['eh', 'wreck', 'door', -4],
          ['wreck', 'r114', 'door', 28],
          ['lau', 'r114', 'breach', 5.5],
        ],
      },
      {
        name: 'Upper floor',
        rooms: {
          r201: [-X, -Z, -23.5, -4.5, 'room', '2-201', 'narrow single over the bridge'],
          wl: [-X, -4.5, -23.5, Z, 'hall', 'West landing', 'skybridge comes in'],
          r203: [-23.5, -Z, -17.5, 0, 'room', '2-203', 'family: double and two singles'],
          r205: [-17.5, -Z, -11.5, 0, 'room', '2-205', 'three floor beds, a stove'],
          ca: [-23.5, 0, -11.5, 2, 'corr', '', ''],
          r202: [-23.5, 2, -18.5, Z, 'room', '2-202', 'looted twin, wardrobe down'],
          r204: [-18.5, 2, -13, Z, 'room', '2-204', 'stripped, joined to 202'],
          r206: [-13, 2, -7.5, Z, 'room', '2-206', 'double bed, desk'],
          r208: [-7.5, 2, -2, Z, 'room', '2-208', 'tidy, still lived in'],
          b1: [-11.5, -Z, -8, -3.4, 'wet', 'Bathroom', 'one person'],
          st: [-8, -Z, -4.75, -3.4, 'hall', '', ''],
          b2: [-4.75, -Z, -2, -3.4, 'wet', 'Bathroom', 'one person'],
          land: [-11.5, -3.4, -2, 2, 'hall', 'Main landing', 'couch, side table'],
          cd: [-2, -3.4, 14.5, -1.2, 'corr', '', ''],
          r207: [-2, -Z, 3.5, -3.4, 'room', '2-207', 'lookout single: desk at the window'],
          r209: [3.5, -Z, 9, -3.4, 'room', '2-209', 'packed to leave: suitcases'],
          r211: [9, -Z, 14.5, -3.4, 'room', '2-211', 'radio repairer: workbench'],
          fl: [-2, -1.2, 4.5, 3.3, 'key', "2-210 Foreman's flat", 'living room, locked'],
          fb: [-2, 3.3, 4.5, Z, 'key', '2-210 bedroom', 'best loot in the block'],
          card: [4.5, -1.2, 11, Z, 'common', 'Card room', 'poker table, TV'],
          r214: [11, -1.2, 16.5, Z, 'room', '2-214', 'twin, knocked into the card room'],
          el: [14.5, -Z, 23, -1.2, 'hall', 'East landing', 'stacked mattresses'],
          gym: [16.5, -1.2, 23, Z, 'common', 'Weights room', 'benches, rack'],
          r218: [23, -Z, X, 3, 'wreck', '2-218', 'floor fallen in'],
          r220: [23, 3, X, Z, 'room', '2-220', 'corner squat'],
        },
        stairs: [
          [-29.37, 4.72, -25.15, 7.77, 'e'],
          [-7.9, -7.775, -4.85, -3.555, 's'],
          [18.68, -7.77, 22.9, -4.72, 'w'],
        ],
        collapse: [25, -3, 27.4, 1.5, 's'],
        blocks: [[9, -2.3]],
        out: [['wl', 'w', -2.46, 'arch', 'bridge']],
        links: [
          ['r201', 'wl', 'door', -26],
          ['wl', 'ca', 'door', 1],
          ['ca', 'r203', 'door', -21.5],
          ['ca', 'r202', 'door', -19.6],
          ['r203', 'r205', 'breach', -4],
          ['r202', 'r204', 'breach', 5],
          ['ca', 'r204', 'door', -16],
          ['ca', 'r205', 'door', -14],
          ['r204', 'r206', 'port', 5],
          ['ca', 'land', 'gap', 1],
          ['land', 'r206', 'door', -9],
          ['land', 'r208', 'door', -4],
          ['land', 'st', 'well', -6.375],
          ['land', 'b1', 'door', -10],
          ['land', 'b2', 'door', -3.2],
          ['land', 'cd', 'gap', -2.2],
          ['cd', 'r207', 'door', -0.6],
          ['cd', 'fl', 'key', 1.4],
          ['fl', 'fb', 'door', 2.5],
          ['cd', 'r209', 'door', 4.6],
          ['cd', 'card', 'door', 6.4],
          ['card', 'r214', 'breach', 4],
          ['r207', 'r209', 'port', -5.5],
          ['cd', 'r211', 'door', 12],
          ['cd', 'el', 'gap', -2.65],
          ['el', 'r214', 'door', 15.1],
          ['el', 'gym', 'door', 20],
          ['el', 'r218', 'door', -3.8],
          ['r218', 'r220', 'door', 28],
          ['gym', 'r220', 'breach', 5.5],
        ],
      },
    ],
  },
  bs: {
    title: 'Block 3 (south): the flats',
    sub: 'Small flats with their own kitchens and baths, some with a courtyard door. The courtyard is at the top.',
    court: 'n',
    floors: [
      {
        name: 'Ground floor',
        rooms: {
          wh: [-X, -2.2, -23.5, Z, 'hall', 'West stair', 'mailboxes'],
          a1b: [-X, -Z, -23.5, -2.2, 'room', '3-101 bedroom', 'double bed'],
          a1l: [-23.5, -Z, -18, -2.2, 'room', '3-101 living', 'kitchen run, couch'],
          a1h: [-23.5, -2.2, -21.2, 0.8, 'corr', '', ''],
          a1w: [-21.2, -2.2, -18, 0.8, 'wet', '3-101 bath', ''],
          ce: [-23.5, 0.8, -13, 2.8, 'corr', '', ''],
          a2: [-23.5, 2.8, -18, Z, 'room', '3-102', 'one-room flat, fold-out bed'],
          a4: [-18, 2.8, -13, Z, 'room', '3-104', 'one-room flat, ransacked'],
          a3: [-18, -Z, -12, 0.8, 'room', '3-103', 'one-room flat, kitchen along the wall'],
          a3w: [-12, -Z, -10, -4.5, 'wet', '103 bath', ''],
          a5w: [-10, -Z, -8, -4.5, 'wet', '105 bath', ''],
          dark: [-12, -4.5, -8, 0.8, 'wreck', 'Dark room', 'no window, both walls knocked through'],
          a5l: [-8, -Z, -2, -2.2, 'room', '3-105 living', 'table, couch, bed alcove'],
          a5k: [-8, -2.2, -2, 0.8, 'room', '3-105 kitchen', 'back door'],
          wreck: [
            -13,
            0.8,
            -2,
            Z,
            'wreck',
            'Wrecked common room',
            'fallen floor, rubble, upturned couch',
          ],
          off: [-2, -Z, 3.5, -1.8, 'common', 'Estate office', 'desk, files, key board'],
          boil: [-2, -1.8, 3.5, 5.4, 'store', 'Boiler room', 'boilers, pipes, drums'],
          cf: [-2, 5.4, 3.5, Z, 'corr', '', ''],
          lob: [3.5, -Z, 9.6, 1.5, 'hall', 'Main lobby', 'mailboxes, vending'],
          back: [3.5, 1.5, 9.6, Z, 'hall', 'Back hall', 'bins, cartons'],
          st: [9.6, -Z, 14.1, -4.625, 'hall', '', ''],
          bike: [9.6, -4.625, 14.1, -0.6, 'store', 'Store', 'shelves, crates'],
          cg: [9.6, -0.6, 22.5, 1.4, 'corr', '', ''],
          a9l: [14.1, -Z, 19.5, -0.6, 'room', '3-109 living', 'kitchen run, table'],
          a9w: [19.5, -Z, 22.5, -4.5, 'wet', '109 bath', ''],
          a9b: [19.5, -4.5, 22.5, -0.6, 'room', '109 bed', ''],
          a10l: [9.6, 1.4, 13.5, Z, 'room', '3-110 living', 'couch, TV'],
          a10b: [13.5, 1.4, 17, Z, 'room', '110 bed', 'floor beds'],
          a12: [17, 1.4, 22.5, Z, 'room', '3-112', 'one-room flat, its wall knocked out'],
          lw: [22.5, -Z, X, 2.5, 'common', 'Laundromat', 'machines, folding tables'],
          a14: [22.5, 2.5, X, Z, 'room', '3-114', 'corner flat, squat'],
        },
        stairs: [
          [-29.37, 4.72, -25.15, 7.77, 'e'],
          [9.78, -7.775, 14, -4.725, 'w'],
        ],
        collapse: [-10.5, 2.6, -4.5, 5, 'w'],
        blocks: [],
        out: [
          ['wh', 'w', -1, 'odoor', 'moved'],
          ['a1l', 'n', -20, 'odoor'],
          ['a5l', 'n', -6, 'odoor'],
          ['lob', 'n', 6, 'odoor'],
          ['a9l', 'n', 17, 'odoor'],
          ['lw', 'n', 27, 'odoor'],
          ['lw', 'e', 1.4, 'odoor'],
          ['back', 's', 5.2, 'odoor'],
        ],
        links: [
          ['wh', 'ce', 'gap', 1.8],
          ['ce', 'a1h', 'door', -22.8],
          ['a1h', 'a1l', 'gap', -22.5],
          ['a1h', 'a1w', 'door', -0.8],
          ['a1b', 'a1l', 'door', -5],
          ['ce', 'a2', 'door', -19.5],
          ['ce', 'a4', 'door', -14],
          ['a2', 'a4', 'port', 6],
          ['ce', 'a3', 'door', -16],
          ['a3', 'a3w', 'door', -6],
          ['a3', 'dark', 'breach', -2],
          ['dark', 'a5k', 'breach', -0.7],
          ['a5l', 'a5w', 'door', -6],
          ['a5l', 'a5k', 'gap', -3.2],
          ['a5k', 'wreck', 'door', -6.2],
          ['ce', 'wreck', 'gap', 1.8],
          ['a4', 'wreck', 'breach', 6.3],
          ['wreck', 'boil', 'breach', 3.2],
          ['wreck', 'cf', 'gap', 6.6],
          ['cf', 'back', 'door', 6.6],
          ['off', 'lob', 'hatch', -5.6],
          ['off', 'lob', 'door', -2.6],
          ['a5l', 'off', 'port', -4],
          ['boil', 'lob', 'door', 0.3],
          ['lob', 'back', 'arch', 8],
          ['lob', 'st', 'well', -6.25],
          ['lob', 'bike', 'door', -2.6],
          ['lob', 'cg', 'gap', 0.4],
          ['cg', 'a10l', 'door', 11.5],
          ['a10l', 'a10b', 'door', 3],
          ['a10b', 'a12', 'port', 5],
          ['cg', 'a9l', 'door', 16],
          ['a9l', 'a9w', 'door', -6],
          ['a9l', 'a9b', 'door', -2.5],
          ['cg', 'a12', 'door', 19],
          ['cg', 'lw', 'door', 0.4],
          ['lw', 'a14', 'door', 25],
          ['a12', 'a14', 'breach', 5],
        ],
      },
      {
        name: 'Upper floor',
        rooms: {
          wl: [-X, 0, -23.5, Z, 'hall', 'West landing', 'chair by the window'],
          a1b: [-X, -Z, -23.5, 0, 'room', '3-201 bedroom', 'two beds, corner windows'],
          a1l: [-23.5, -Z, -17.5, -3, 'room', '3-201 living', 'kitchen run, couch'],
          a1h: [-23.5, -3, -20.5, 0, 'corr', '', ''],
          a1w: [-20.5, -3, -17.5, 0, 'wet', '201 bath', ''],
          ch: [-23.5, 0, -13.5, 2, 'corr', '', ''],
          a2: [-23.5, 2, -18, Z, 'room', '3-202', 'burnt-out kitchen corner'],
          a4: [-18, 2, -13.5, Z, 'room', '3-204', 'one-room flat, emptied into a pile'],
          a3l: [-17.5, -Z, -12.5, 0, 'key', '3-203', 'locked flat: living room'],
          a3b: [-12.5, -Z, -8, -2.8, 'key', '203 bedroom', 'the stash'],
          a3w: [-12.5, -2.8, -8, 0, 'key', '203 bath', ''],
          games: [-13.5, 0, -4.5, Z, 'wreck', 'Games room', 'pool table, hole in the floor'],
          ci: [-8, -2, 4, 0, 'corr', '', ''],
          a5: [-8, -Z, -3, -2, 'room', '3-205', 'pensioner: armchair, TV'],
          a7: [-3, -Z, 4, -2, 'room', '3-207', "family flat's one big room"],
          a6: [-4.5, 0, 0.5, Z, 'room', '3-206', 'one-room flat, music corner'],
          bath: [0.5, 0, 4, 3.5, 'wet', 'Bathroom', 'shared, one person'],
          land: [4, -Z, 9.6, 3.5, 'hall', 'Main landing', 'couch, boxes'],
          a8: [0.5, 3.5, 9.6, Z, 'room', '3-208', 'squat: floor beds, a stove'],
          st: [9.6, -Z, 14.1, -4.625, 'hall', '', ''],
          a9k: [9.6, -4.625, 14.1, 1.5, 'room', '3-209 kitchen', 'second way out'],
          a9l: [14.1, -Z, 19, 1.5, 'room', '3-209 living', 'bed behind a bookcase'],
          cj: [9.6, 1.5, 24, 3.5, 'corr', '', ''],
          a10: [9.6, 3.5, 16.5, Z, 'room', '3-210', 'twin beds, desk'],
          a12: [16.5, 3.5, 23, Z, 'room', '3-212', 'the way round the pile'],
          a11l: [19, -Z, 24, 1.5, 'room', '3-211 living', 'card table'],
          a11b: [24, -Z, X, -3, 'room', '3-211 bedroom', 'watches the courtyard mouth'],
          por: [24, -3, X, 3.5, 'hall', 'East landing', 'top of the outside stair'],
          a14: [23, 3.5, X, Z, 'room', '3-214', 'lookout: mattress at the window'],
        },
        stairs: [
          [-29.37, 4.72, -25.15, 7.77, 'e'],
          [9.78, -7.775, 14, -4.725, 'w'],
        ],
        collapse: [-10.5, 2.6, -6, 5, 'w'],
        blocks: [[18.6, 2.5]],
        out: [['por', 'e', 0, 'doorway']],
        links: [
          ['wl', 'ch', 'gap', 1],
          ['ch', 'a1h', 'door', -22],
          ['a1h', 'a1l', 'gap', -22],
          ['a1h', 'a1w', 'door', -1.5],
          ['a1b', 'a1l', 'door', -5.5],
          ['a1b', 'wl', 'port', -27],
          ['ch', 'a2', 'door', -20],
          ['ch', 'a4', 'door', -17],
          ['a2', 'a4', 'breach', 5],
          ['ch', 'a3l', 'key', -15],
          ['a3l', 'a3b', 'door', -5],
          ['a3l', 'a3w', 'door', -1.4],
          ['ch', 'games', 'gap', 1],
          ['games', 'ci', 'gap', -6],
          ['ci', 'a5', 'door', -4.2],
          ['ci', 'a7', 'door', 0],
          ['a5', 'a7', 'port', -5],
          ['ci', 'a6', 'door', -2],
          ['games', 'a6', 'breach', 5],
          ['ci', 'bath', 'door', 2],
          ['ci', 'land', 'gap', -1],
          ['land', 'st', 'well', -6.25],
          ['land', 'a8', 'door', 7],
          ['land', 'a9k', 'door', -1.5],
          ['a9k', 'a9l', 'gap', -0.5],
          ['a9l', 'cj', 'door', 15.5],
          ['a9l', 'a11l', 'breach', -5],
          ['land', 'cj', 'gap', 2.5],
          ['cj', 'a10', 'door', 12],
          ['a10', 'a12', 'breach', 5.7],
          ['cj', 'a12', 'door', 21.4],
          ['a11l', 'a11b', 'door', -5],
          ['a11l', 'por', 'door', -1.5],
          ['cj', 'por', 'gap', 2.5],
          ['por', 'a14', 'door', 27],
        ],
      },
    ],
  },
};

/** The west block's door numbers, by its upstairs rooms in port-barracks.mjs. */
export const WEST_NUMBERS = {
  sq: '1-201',
  r1: '1-202',
  r2: '1-204',
  b3: '1-203',
  b2: '1-206',
  b4: '1-208',
  n1: '1-205',
  n2: '1-207',
  endB: '1-210',
};

// The furniture, by block, floor and room. A piece is `<alias> <wall> <at>`, its back to that
// wall (n s e w) at `at` along it, or `<alias> c <x> <z> [yaw]`, standing out in the room.
const FURN = {
  bn: [
    {
      wh: 'pigeons n -27.4; bench n -27.4; board e 5.5; vend w 2.9; janitor e 3.2',
      r101: 'S n -28.6; D e -6; W s -27.8; lamp w -2',
      r103: 'S n -22.7; S n -20.1; W w -3.2; duffle c -19.4 -2.2',
      r105: 'S n -15; fallen c -16.3 -3.5 20; cartons s -14.7',
      men: 'stall n -13.35; stall n -12.3; urinal w -5; sinks w -3.3; shower e -4.3; shower e -3.3',
      wom: 'stall n -10.4; stall n -9.35; shower w -4.9; shower w -3.9; sinks e -4.2',
      ca: 'pile c -18.3 -0.1 90',
      r102: 'S s -22.8; W w 3.4; D e 6.6; board w 5.6; poster e 2.6',
      r104: 'B s -17.3; S s -14.2; W n -17.4; night s -15.9; rug c -16.2 4; paint w 3',
      r106: 'M s -12.8; M s -11.4; C e 3.2; duffle c -9 6.6; case c -10.4 6.9; poster w 6.4',
      hall: 'book c -4.4 -0.3 90; board n -3.6; plant w 1.6; mbench e -1',
      boil: 'boiler n -3.9; boiler n -2.6; shelf w -4.6; barrel c -0.5 -7.3',
      lodge: 'MD w 5; filing s -4.9; C s -7; board e 6.2',
      porch: 'pigeons e 5.2; bench e 5.2',
      kit: 'range n 2.2; F n 4.1; F n 5.1; prep c 3.2 -5.3',
      day: 'TV w -1; C c 2.4 -1 -90; vend e -0.4; CT c 1.3 -1 90',
      doc: 'MD n 8.4; filing e -7.2; medcab e -5',
      disp: 'shelf n 11.2; shelf n 12.6; medcrate c 11.8 -5.8; medcab w -6; medcab w -5',
      bay: 'exam n 9.3; exam n 10.4; exam s 7.3; cart s 11.7',
      pass: 'janitor e -5',
      lin: 'shelf e 4.2; shelf e 5.5; shelf w 5.4; shelf w 6.7; lcart c 2 6.8',
      r108: 'S s 4.7; W e 5.6; D s 6.6; poster w 5.4',
      r110: 'S s 9.2; S s 12.3; table c 10.7 5; locker s 10.7; poster e 5.4',
      r112: 'S s 13.7; C s 15.6; wchair c 13.6 4.6',
      eh: 'mbench s 18; board s 19; vend w 1.6; lcart c 21.4 -2.2; cartons c 19.4 -1.2',
      lau: 'washers n 18.6; dryers s 21.4; folding c 20.2 5.4',
      wreck: 'debris c 26 -6.2; W s 25.6',
      r114: 'S s 28.4; S s 25; W n 25.2; duffle c 26.2 7.2',
    },
    {
      r201: 'S n -28.7; D n -25.2; lamp e -6.2',
      wl: 'book w 2.6; C e 3.2; plant w 0.3',
      r203: 'B n -22.4; S w -3.4; W s -18.8; table c -19.4 -2.4; case c -18.2 -6.9; paint w -6.4',
      r205: 'M n -16.8; M n -15; M e -6; K e -3; wchair c -15.4 -4',
      ca: 'papers c -18 1',
      r202: 'S s -22.9; S s -20; WO w 3.6; night s -21.6; poster w 6.4',
      r204: 'S s -13.7; fallen c -15.4 4.4 -15; shelfdown c -16.4 6',
      r206: 'B s -11.6; night s -10.2; D e 5.5; W n -11.7; poster e 3.2',
      r208: 'S s -6.8; D s -3.4; W w 3.6; lamp e 7; rug c -4.6 5; paint e 5',
      b1: 'tub n -11; toilet n -9.4; sinks e -5.3',
      b2: 'tub n -4.2; toilet n -2.6; basin w -4.6',
      land: 'book c -7.4 0.3 90; C c -6.6 0.9 90; CT c -5.2 1; plant e 0.6',
      cd: 'pile c 9 -2.3 90',
      r207: 'D n 1.6; S w -6; locker e -4.1; poster w -4.2',
      r209: 'S n 8.3; S n 5; case c 6.5 -4; duffle c 7.2 -5; poster e -6.4',
      r211: 'work n 12.6; S w -6.7; chest e -6.6; shelf e -4.9; toolbox c 10 -4',
      fl: 'TV w 1; C c 1 1 -90; book e 1.2; CT c -0.2 1 90; F s -1.2',
      fb: 'B s -0.6; W w 4.4; D e 6.3; mcab s 3.2; locker c -0.6 4.2',
      card: 'poker c 7.6 4.4; wchair c 6.4 4.4 90; wchair c 7.6 5.6 180; wchair c 8.8 4.4 -90; TV w 2; C s 5.9; book e 0.7; darts w 5.2; DR s 9.8',
      r214: 'S s 15.8; S s 12; W e 1; table c 13.3 1.2; C e 4.3; paint e 4.4',
      el: 'vend w -5; M s 17.8; M s 21.4; board s 17.6; fallen c 16 -6.4',
      gym: 'weights c 18.2 1.6; weights c 18.2 5.6; dumb e 1.6; tread s 19.8; tread s 20.9; mcab w -0.1; bench e 3.8; poster w 5.6',
      r218: 'M n 28.6; M n 24.8; fallen c 24 1.6 80; shelfdown c 26.6 -6.4',
      r220: 'S s 28.6; W n 24.9; C s 26.2; duffle c 24 7.2',
    },
  ],
  bs: [
    {
      wh: 'pigeons n -27; bench n -27; board e 5.6; vend w 2.6; janitor e 3.6',
      a1b: 'B w -5; W n -24.56; night w -3.3; paint s -26.6',
      a1l: 'K s -19.5; C e -4.4; table c -20.8 -4.9; F e -6.8',
      a1w: 'tub s -18.6; toilet s -20.4; basin n -20.2',
      a2: 'S s -22.7; K w 4.2; table c -20.9 5.4; armchair s -19; locker s -20.4; poster e 4',
      a4: 'K n -16.2; fallen c -15.4 4.9 25; S s -16.9',
      a3: 'K w -5.2; F w -6.9; B w -2.6; table c -14.4 -4.9; W s -13.3; armchair n -12.7; paint n -16.9',
      a3w: 'tub n -10.5; toilet n -11.5; basin e -5',
      a5w: 'tub n -9.5; toilet n -8.5; basin w -5',
      dark: 'shelfdown c -9.7 -3.5; M s -10.2; duffle c -11.4 -4',
      a5l: 'C w -3.4; table c -4.6 -4.4; S n -2.7; W s -5.4',
      a5k: 'K s -3.4; F n -5.6',
      wreck: 'fallen c -10.8 6.8; M s -7.4; M s -5.8; C n -10',
      off: 'MD n 0.6; filing w -7.2; filing w -6.6; board s 1; mcab s -0.9; C s 0.6',
      boil: 'boiler n -0.8; boiler n 0.6; barrel s 2.9; barrel s 2.2; ecab w 0.9; work e 3.2; chest s 0.4',
      lob: 'book c 6.6 -2.8; C c 6.6 -2.1; vend s 6.2; pigeons s 4.7; plant w -0.8',
      back: 'bin e 3.2; bin e 4.2; cartons w 3; bin e 5.2',
      bike: 'shelf n 12.6; shelf e -2.8; lcart c 11.2 -3.9; boxes c 12.8 -1.4',
      a9l: 'K w -6; F w -4; table c 16.6 -3.6; C s 18.2; TV e -4.2; paint s 18.2',
      a9w: 'tub n 22; toilet n 20.9; basin s 21.6',
      a9b: 'S n 21.9; W s 21.4',
      a10l: 'K w 5; F w 3.1; C s 12.4; TV e 5.8; poster w 6.9',
      a10b: 'M s 14.3; M s 16.3; W n 15.9',
      a12: 'K n 21.1; S s 17.8; W w 2.8; table c 20 5.2; armchair s 21.4; poster e 6.9',
      lw: 'washers w -5.2; washers w -2.8; dryers e -6; dryers e -3.6; folding c 26 -4.6; folding c 26 -2; lcart c 24.4 1; vend s 23.4',
      a14: 'M s 24; M s 28.8; K e 4.4; C s 26.6; W n 27.6; locker c 25.2 5.4',
    },
    {
      wl: 'C e 3.6; cartons w 2.6; plant w 0.6',
      a1b: 'S n -28.8; S n -25.4; W e -2.4; D w -2.6; locker n -26.7',
      a1l: 'K e -5.6; C s -19.2; F s -20.4; table c -20.8 -5.4',
      a1w: 'tub e -1.5; toilet n -20; basin s -19.6',
      a2: 'K w 4; F w 6.4; B s -21; night s -19.6; armchair e 3.2; poster e 3',
      a4: 'W e 3.4; fallen c -15.4 4.6 -20; S s -14.2; caseo c -16.2 6.8',
      a3l: 'K w -5.4; F w -3.2; TV e -3.2; C c -15.4 -3.2 90; rug c -15 -5.8; armchair n -13.4',
      a3b: 'B n -9; W s -10.4; mcab e -4.3; locker n -11.6',
      a3w: 'tub n -8.7; toilet n -10; basin n -11.2',
      games:
        'pool c -8.6 6.8; C s -12.4; arcade w 4.4; arcade w 5.4; foos c -7.4 1.75; vend c -11.7 0.9 -90',
      a5: 'S n -7.4; K s -6.5; TV w -4.2; armchair c -4.9 -4.8 -90; W n -4.1; poster w -6.4',
      a7: 'B n 2.9; S n -2.3; K s 2.5; F s -1.2; table c 0.5 -4.8; W w -3.2; paint e -5.4',
      a6: 'S s -0.1; TV e 2.8; C c -2.2 3.4 90; speaker w 2.6; caseo c -3.8 7.2',
      bath: 'tub s 3.3; toilet s 1.2; basin e 1.4',
      land: 'book c 6.8 -3.2; C c 6.8 -2.4; cartons w 1.2; plant w 2.8; CT c 6.8 -1.4; paint w -4.6',
      a8: 'M s 1.3; M s 2.9; fallen c 4.6 6.2; K e 5.8; M s 8; duffle c 1.2 4.4',
      a9k: 'K n 11.2; F n 13.2; folding s 11.6',
      a9l: 'book c 16.5 -3.2; S n 14.9; C c 16.5 -2.4; TV s 17.6; W n 17.9',
      cj: 'pile c 18.6 2.5 90',
      a10: 'S s 10.4; S s 14.9; D s 13; W n 14.8; locker s 11.5; paint n 10.6',
      a12: 'K n 18.4; S s 22.3; C s 18.6; F e 4.6',
      a11l: 'poker c 21.4 -2.2; wchair c 20.2 -2.2 90; wchair c 22.6 -2.2 -90; K s 21.4; book w -1; C n 21.4',
      a11b: 'B e -5.6; W s 25.8; night e -4.2; lamp n 24.5',
      por: 'book c 26.8 0.6 90; C n 26.2; cartons n 28.4',
      a14: 'M s 28.7; C w 6.5; W w 4.6; caseo c 26 6.9',
    },
  ],
};

// Each alias: its prefab and footprint at yaw 0 [x0, x1, back, front, top]. `low`: walked over
// or hung high, so it blocks nothing. `open`: what may stand in front of a window is under 1 m.
const PIECE = {
  S: ['bed-single', -0.48, 0.48, -1.03, 1.05, 0.92],
  B: ['bed-double', -0.88, 0.88, -1.12, 1.05, 1.05],
  M: ['mattress-bed', -0.5, 0.5, -1, 1, 0.3],
  W: ['wardrobe', -0.95, 0.95, -0.3, 0.36, 2.2],
  WO: ['wardrobe', -0.95, 0.95, -0.3, 0.36, 2.2],
  night: ['nightstand', -0.25, 0.25, -0.21, 0.21, 0.78],
  D: ['desk', -0.8, 0.8, -0.38, 1.2, 0.89], // and its chair
  MD: ['metal-desk', -0.75, 0.75, -0.38, 1.2, 0.76],
  table: ['table-and-chairs', -0.7, 0.7, -0.4, 0.4, 0.75],
  K: ['kitchen-run', -1.22, 1.22, -0.31, 0.33, 2.2],
  range: ['kitchen-range', -1.25, 1.25, -0.4, 0.48, 2.5],
  prep: ['prep-table', -1.1, 1.1, -0.4, 0.4, 1.2],
  F: ['fridge-v2', -0.15, 0.71, -0.64, 0.19, 2],
  C: ['couch', -0.75, 0.75, -0.4, 0.4, 0.84],
  armchair: ['armchair', -0.43, 0.43, -0.41, 0.35, 0.94],
  fallen: ['couch-fallen', -0.8, 0.8, -0.6, 0.6, 0.78],
  CT: ['coffee-table', -0.55, 0.55, -0.3, 0.3, 0.41],
  TV: ['tv-unit', -0.95, 0.95, -0.23, 0.25, 1.32],
  book: ['bookcase-tall', -1.54, 1.54, -0.23, 0.23, 2.56],
  rug: ['floor-rug', -1.5, 1.5, -1, 1, 0, 'low'],
  lamp: ['floor-lamp', -0.24, 0.24, -0.24, 0.24, 1.78],
  plant: ['potted-plant', -0.5, 0.5, -0.5, 0.5, 1.5],
  chair: ['office-chair', -0.32, 0.32, -0.31, 0.33, 1.15],
  wchair: ['wooden-chair', -0.21, 0.21, -0.21, 0.21, 0.86],
  locker: ['footlocker', -0.48, 0.48, -0.27, 0.29, 0.47],
  duffle: ['duffle-bag', -0.42, 0.42, -0.2, 0.2, 0.34],
  case: ['suitcase', -0.3, 0.33, -0.21, 0.21, 0.9],
  caseo: ['suitcase', -0.3, 0.33, -0.21, 0.21, 0.9],
  mcab: ['metal-cabinet', -0.66, 0.66, -0.31, 0.34, 1.53],
  filing: ['filing-cabinet', -0.24, 0.24, -0.31, 0.33, 0.72],
  medcab: ['medicine-cabinet', -0.31, 0.3, 0, 0.23, 1.92, 'low'],
  medcrate: ['medical-crate', -0.24, 1.04, -0.02, 0.82, 0.65],
  exam: ['exam-bed', -0.4, 0.4, -0.95, 0.95, 0.81],
  cart: ['crash-cart', -0.41, 0.52, -0.3, 0.3, 1.2],
  shelf: ['metal-shelving', -0.6, 0.6, -0.25, 0.25, 1.9],
  shelfdown: ['shelving-fallen', -0.9, 0.9, -0.6, 1.23, 0.5],
  boiler: ['hot-water-boiler', -0.53, 0.53, -0.53, 0.53, 3.3],
  barrel: ['steel-barrel', -0.3, 0.3, -0.3, 0.3, 0.9],
  ecab: ['electrical-cabinet', -0.51, 0.51, -0.24, 0.26, 1.9],
  work: ['workbench', -1.22, 1.22, -0.49, 0.46, 1.9],
  chest: ['tool-chest', -0.39, 0.42, -0.23, 0.24, 1.04],
  toolbox: ['toolbox', -0.28, 0.28, -0.13, 0.13, 0.31],
  tub: ['bathtub', -0.4, 0.4, -0.85, 0.86, 0.73],
  toilet: ['toilet', -0.22, 0.22, -0.37, 0.24, 0.8],
  basin: ['wash-basin', -0.28, 0.28, 0, 0.43, 1.75],
  sinks: ['bathroom-sink-counter', -1.23, 1.23, -0.28, 0.28, 2.05],
  urinal: ['urinal', -0.18, 0.4, -0.22, 0.28, 1.5],
  shower: ['shower-cubicle', -0.45, 0.45, -0.45, 0.45, 2.1],
  // the stall and the toilet in it, as one: the stall's walls start at the wall behind
  stall: ['toilet-stall', -0.5, 0.5, -0.78, 1.27, 2],
  washers: ['washer-row', -1.1, 1.1, -0.37, 0.59, 1],
  dryers: ['dryer-bank', -1.08, 1.08, -0.4, 0.69, 2.1],
  folding: ['folding-table', -0.92, 0.92, -0.38, 0.38, 0.74],
  lcart: ['laundry-cart', -0.48, 0.48, -0.33, 0.33, 0.96],
  janitor: ['janitor-cart', -0.55, 0.55, -0.28, 0.28, 1.55],
  bin: ['wheelie-bin', -0.4, 0.4, -0.43, 0.43, 1.15],
  cartons: ['stock-cartons', -0.6, 0.6, -0.5, 0.5, 1.34],
  boxes: ['wood-pallet-boxes', -0.6, 0.6, -0.51, 0.51, 1.05],
  vend: ['vending-machine', -0.5, 0.5, -0.38, 0.43, 1.9],
  pigeons: ['mail-pigeonholes', -0.83, 0.83, -0.17, 0.17, 2.04, 'low'],
  board: ['notice-board', -0.75, 0.75, -0.01, 0.04, 2.25, 'low'],
  bench: ['locker-bench', -0.95, 0.95, -0.21, 0.21, 0.46],
  mbench: ['mall-bench', -1.15, 1.15, -0.29, 0.29, 0.7],
  debris: ['ceiling-debris', -2.2, 2.4, -1.25, 1.6, 0.75],
  poker: ['poker-table', -0.9, 0.9, -0.9, 0.9, 0.85],
  pool: ['pool-table', -1.35, 1.35, -0.75, 0.75, 0.9],
  foos: ['foosball-table', -0.6, 0.6, -0.68, 0.68, 0.91],
  arcade: ['arcade-cabinet', -0.41, 0.41, -0.37, 0.46, 1.88],
  darts: ['dartboard', -0.4, 0.4, -0.17, 0.29, 2.1, 'low'],
  DR: ['drinks-cabinet', -0.94, 0.94, -0.27, 0.28, 1.5],
  weights: ['weight-bench', -1.08, 1.08, -0.82, 0.65, 1.15],
  dumb: ['dumbbell-rack', -1.2, 1.2, -0.25, 0.3, 1.1],
  tread: ['treadmill', -0.4, 0.4, -0.9, 0.9, 1.4],
  speaker: ['speaker-stack', -0.57, 0.57, -0.47, 0.83, 3],
  papers: ['paper-pile', -0.3, 0.32, -0.25, 0.31, 0, 'low'],
  poster: ['wall-poster', -0.6, 0.6, 0, 0.03, 2.8, 'low'],
  paint: ['framed-painting', -0.85, 0.85, 0, 0.08, 2.35, 'low'],
  pile: ['dorm-pile', -0.89, 0.87, -0.58, 0.7, 2.2],
};

const FACE = 0.1; // half a wall
const GAP = 0.02; // a piece's back off the wall

/** A floor's furniture, in sheet coordinates: { room, pf, x, z, yaw, rect, top, low }. */
export function placed(id, f) {
  const out = [];
  const rooms = BLOCKS[id].floors[f].rooms;
  for (const [room, line] of Object.entries(FURN[id][f])) {
    if (!rooms[room]) throw new Error(`furniture: no room ${id} ${f} ${room}`);
    const [x0, z0, x1, z1] = rooms[room];
    for (const item of line.split(';')) {
      const [alias, wall, ...rest] = item.trim().split(/\s+/);
      const p = PIECE[alias];
      if (!p) throw new Error(`furniture: no piece '${alias}'`);
      const [pf, a, b, back, front, top, low] = p;
      const [u, v, turn = 0] = rest.map(Number);
      const reach = FACE + GAP - back;
      const at = {
        n: [u, z0 + reach, 0],
        s: [u, z1 - reach, 180],
        w: [x0 + reach, u, 90],
        e: [x1 - reach, u, -90],
        c: [u, v, turn],
      }[wall];
      const [x, z, yaw] = at;
      const t = (yaw * Math.PI) / 180;
      const pts = [a, b].flatMap((px) =>
        [back, front].map((pz) => [
          x + px * Math.cos(t) + pz * Math.sin(t),
          z - px * Math.sin(t) + pz * Math.cos(t),
        ]),
      );
      const xs = pts.map((q) => q[0]);
      const zs = pts.map((q) => q[1]);
      const rect = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
      out.push({ room, alias, pf, x, z, yaw, rect, top, low: low === 'low' });
      // a toilet in each stall, its back to the wall
      if (alias === 'stall') {
        const off = -0.78 - -0.37;
        out.push({ room, alias: 'toilet', pf: 'toilet', x: x + off * Math.sin(t), z: z + off * Math.cos(t), yaw, rect, top: 0.8, low: true }); // prettier-ignore
      }
    }
  }
  return out;
}

const hits = (p, q, by = 0) =>
  p[0] < q[2] - by && p[2] > q[0] + by && p[1] < q[3] - by && p[3] > q[1] + by;

/** What's wrong with a floor's furniture: in a wall, a doorway, a stair, a hole or a piece. */
export function checkFurniture(id, f, TYPES, shared) {
  const fl = BLOCKS[id].floors[f];
  const bad = [];
  const all = placed(id, f);
  const name = (p) => `${id} ${f ? 'upper' : 'ground'} ${p.room} ${p.alias} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`; // prettier-ignore
  // each opening's clear ground, a leaf's width deep on both sides
  const ways = [];
  const way = (axis, c, at, type, label) => {
    const h = TYPES[type].w / 2 + 0.1;
    const d = ['port', 'hatch'].includes(type) ? 0.6 : 1.05;
    ways.push({ label, r: axis === 'x' ? [at - h, c - d, at + h, c + d] : [c - d, at - h, c + d, at + h] }); // prettier-ignore
  };
  for (const [a, b, type, at] of fl.links) {
    const s = shared(fl.rooms[a], fl.rooms[b]);
    if (s) way(s.axis, s.c, at, type, `${a}–${b}`);
  }
  for (const [k, side, at, type] of fl.out) {
    const [x0, z0, x1, z1] = fl.rooms[k];
    const [axis, c] = { n: ['x', z0], s: ['x', z1], w: ['z', x0], e: ['z', x1] }[side];
    way(axis, c, at, type, `${k} outside`);
  }
  const front = { e: [0, 0, 1.2, 0], w: [-1.2, 0, 0, 0], s: [0, 0, 0, 1.2], n: [0, -1.2, 0, 0] };
  all.forEach((p, i) => {
    const [x0, z0, x1, z1] = fl.rooms[p.room];
    const r = p.rect;
    if (r[0] < x0 + 0.09 || r[1] < z0 + 0.09 || r[2] > x1 - 0.09 || r[3] > z1 - 0.09)
      if (p.alias !== 'pile') bad.push(`${name(p)} in a wall`);
    // what hangs on a wall keeps off its openings
    if (['poster', 'paint', 'board', 'pigeons', 'medcab', 'darts'].includes(p.alias))
      for (const w of ways) if (hits(r, w.r, 0.1)) bad.push(`${name(p)} hung at ${w.label}`);
    if (p.low) return;
    for (const w of ways) if (hits(r, w.r, 0.03)) bad.push(`${name(p)} in the way at ${w.label}`);
    for (const st of fl.stairs) {
      const g = front[st[4]];
      if (hits(r, [st[0] + g[0], st[1] + g[1], st[2] + g[2], st[3] + g[3]], 0.03)) bad.push(`${name(p)} at a stair`); // prettier-ignore
    }
    if (fl.collapse && hits(r, fl.collapse, 0.03)) bad.push(`${name(p)} at the collapse`);
    for (const q of all.slice(i + 1))
      if (!q.low && hits(r, q.rect, 0.02)) bad.push(`${name(p)} and ${q.alias} overlap`);
  });
  return bad;
}

// Rooms with no window on these sides (sheet directions): a stair or a store of the grounds
// stands there. `WIN` puts a room's windows at set places instead.
const NO_WIN = {
  bn: [
    {
      wh: 'nsw',
      eh: 'n',
      lin: 's',
      boil: 'n',
      kit: 'n',
      porch: 's',
      pass: 'n',
      disp: 'n',
      lau: 's',
    },
    { wl: 'sw', el: 'n' },
  ],
  bs: [
    { wh: 'sw', a3w: 'n', a5w: 'n', a9l: 'n', lw: 'e', a1b: 'w', a14: 'e' },
    { wl: 'sw', por: 'e' },
  ],
};
const WIN = {
  bn: [{ r104: { s: [-15.3] } }, { r206: { s: [-9.6] }, r211: { n: [10.4] }, gym: { s: [18] } }],
  bs: [
    { wreck: { s: [-9.5] } },
    { a2: { s: [-19.15] }, a3b: { n: [-11] }, a5: { n: [-6.2] }, a9l: { n: [15.4] } },
  ],
};

/** The locked doors' keys, by block and floor. */
const KEYS = {
  bn: [undefined, 'dorms-room-210-key'],
  bs: [undefined, 'dorms-room-203-key'],
};

/** Where each flat's key may lie, loose: [spot, x, y, z] on a desk or a table, sheet coordinates. */
const KEY_AT = {
  bn: [
    ['lodge', -7.4, 0.8, 5.5],
    ['nurse', 8, 0.8, -7.3],
    ['cards', 8, 3.6 + 0.88, 4.1],
  ],
  bs: [
    ['office', 0.2, 0.8, -7.3],
    ['laundromat', 26.5, 0.77, -4.6],
    ['cards', 21.7, 3.6 + 0.88, -1.9],
  ],
};

/** Pieces the loot pass fills by name: the locked flats' and the dispensary's. */
const LOOT_IDS = {
  'bn-0-disp-medcrate': 'bn-g-dispensary-crate',
  ...Object.fromEntries(
    ['bn-1-fb', 'bs-1-a3b'].flatMap((room) =>
      [
        ['W', 'wardrobe'],
        ['mcab', 'cabinet'],
        ['locker', 'locker'],
      ].map(([alias, name]) => [`${room}-${alias}`, `${room.slice(0, 2)}-u-flat-${name}`]),
    ),
  ),
};

const ROOM_KIND = { wet: 'bath', hall: 'hall', corr: 'corridor' };
const OPPOSITE = { n: 's', s: 'n', e: 'w', w: 'e' };

/**
 * A block's plan as port-barracks.mjs reads one, in the block's own frame (the south block's
 * is the sheet turned 180°).
 */
export function blockPlan(id) {
  const b = BLOCKS[id];
  const turned = id === 'bs';
  const k = turned ? -1 : 1;
  const rect = ([x0, z0, x1, z1]) => (turned ? [-x1, -z1, -x0, -z0] : [x0, z0, x1, z1]);
  const side = (s) => (turned ? OPPOSITE[s] : s);
  const yaw = (y) => (turned ? ((y + 360) % 360) - 180 : y);
  const dirOf = { n: '+z', s: '-z', e: '-x', w: '+x' }; // a stair open to s climbs north
  const flip = { '+x': '-x', '-x': '+x', '+z': '-z', '-z': '+z' };
  const turnDir = (d) => (turned ? flip[d] : d);
  const stairs = b.floors[0].stairs.map(([x0, z0, x1, z1, open], i) => {
    const foot = { n: [(x0 + x1) / 2, z0], s: [(x0 + x1) / 2, z1], e: [x1, (z0 + z1) / 2], w: [x0, (z0 + z1) / 2] }[open]; // prettier-ignore
    return { k: String(i + 1), foot: foot.map((v) => v * k), dir: turnDir(dirOf[open]), u: true };
  });
  // a collapse drawn 's' or 'w' climbs that way
  const [cx0, cz0, cx1, cz1, way] = b.floors[0].collapse;
  const climb = turnDir({ s: '+z', n: '-z', e: '+x', w: '-x' }[way]);
  return {
    stairs,
    collapses: [{ k: '1', r: rect([cx0, cz0, cx1, cz1]), dir: climb }],
    ...(id === 'bs' ? { outsideStair: true } : {}),
    keys: KEYS[id],
    keySpots: KEY_AT[id].map(([spot, x, y, z]) => [spot, x * k, y, z * k]),
    numbers: b.floors.map((fl) =>
      Object.fromEntries(
        Object.entries(fl.rooms).flatMap(([key, r]) => {
          const num =
            key === 'a1h' ? `3-${fl === b.floors[0] ? 101 : 201}` : r[5].match(/^\d-\d{3}/)?.[0];
          return num ? [[key, num]] : [];
        }),
      ),
    ),
    floors: b.floors.map((fl, f) => ({
      rooms: Object.fromEntries(
        Object.entries(fl.rooms).map(([key, r]) => [
          key,
          [
            ...rect(r),
            key === 'st' ? 'stairs' : (ROOM_KIND[r[4]] ?? 'room'),
            {
              noWin: [...(NO_WIN[id][f][key] ?? '')].map(side),
              win: Object.fromEntries(
                Object.entries(WIN[id][f][key] ?? {}).map(([s, at]) => [
                  side(s),
                  at.map((v) => v * k),
                ]),
              ),
            },
          ],
        ]),
      ),
      out: fl.out
        .filter(([, , , , tag]) => tag !== 'bridge')
        .map(([key, s, at, type]) => [key, side(s), at * k, type]),
      links: fl.links.map(([p, q, type, at]) => [p, q, type, at * k]),
      furn: placed(id, f).map((p) => [
        p.pf,
        p.x * k,
        p.z * k,
        yaw(p.yaw),
        LOOT_IDS[`${id}-${f}-${p.room}-${p.alias}`],
      ]),
    })),
  };
}
