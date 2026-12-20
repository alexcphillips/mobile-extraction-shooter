// Harbor draft C: a dock basin cutting in from the south coast, short of the middle, with land
// round its head; a shelf (+8) across the north and down the west, a rock bluff (+16) in the
// north-west, and a hillside falling from the bluff to the west coast, cut by a stream gully.
// Crossings: the jammed bridge, round the dock head, the lock
// gate. Its places are sites, picked by the ground rather than spaced on a ring: six majors of
// unequal size (a cliff top, a shelf yard at the road in, a yard sunk into the shelf, a berth on
// the open sea, a quay against the dock, a flat at the hillside's foot by the beach) and four
// minors on the routes between, plus a seventh major inside that ring (a container depot on
// the shelf) so the places don't only circle the middle; placeholder blocks for the places. Ground first, places after: a site sits on the ground that's
// there (siteFit), and only a site that names its earthworks moves it. A railway runs from the dock head yard round a bend, through a tunnel under
// the shelf and into the sunk yard.
// Data for scripts/mapkit/terrain-plan.mjs; built by scripts/gen-harbor.mjs c, drawn by
// scripts/harbor-plan-sheet.mjs c.
import { terrainPlan } from '../mapkit/terrain-plan.mjs';

const BASIN = [[360, 452], [360, 270], [420, 270], [420, 452]];
const BLUFF = [
  [18, 52], [70, 24], [150, 14], [200, 30], [212, 70], [192, 108], [150, 134], [100, 140],
  [60, 122], [30, 92],
];
export default terrainPlan({
  id: 'harbor',
  name: 'Harbor C: dock basin (draft)',
  title: 'Site plan C: the dock basin, sites picked by the ground',
  size: { w: 600, d: 470 },
  levels: { sea: -3, quay: 2, shelf: 8, bluff: 16 },
  spacing: { major: 100, minor: 40 },
  land: [
    [18, 52], [70, 24], [150, 14], [240, 22], [330, 10], [420, 18], [540, 12], [588, 40],
    [592, 120], [580, 170], [575, 180], [575, 410], [545, 436], [420, 446],
    [360, 446], [150, 446], [134, 450], [88, 464], [52, 454],
    [30, 424], [46, 394], [22, 352],
    [10, 280], [22, 200], [8, 130],
  ],
  sea: [[7, 21]],
  basins: [BASIN],
  plateaus: [
    {
      name: 'shelf',
      level: 8,
      bank: 0.16,
      poly: [
        [130, 28], [585, 30], [588, 130], [555, 176], [505, 206], [450, 232], [425, 214],
        [410, 180], [385, 158], [350, 150], [318, 152], [292, 165], [272, 200], [262, 250],
        [258, 300], [238, 322], [200, 318], [160, 300], [128, 262], [118, 200], [112, 140],
      ],
    },
    { name: 'bluff', level: 16, bank: 3, poly: BLUFF },
  ],
  slopes: [
    { from: 'bluff', area: [[-100, -100], [180, -100], [180, 600], [-100, 600]], reach: 210, hTop: 12, hBottom: 2 },
  ],
  // the shelf's top rolls, so it isn't a table
  rolls: [
    { x: 420, z: 66, r: 50, h: 2.5 },
    { x: 250, z: 110, r: 35, h: -1.5 },
    { x: 545, z: 220, r: 30, h: 1.5 },
  ],
  quays: [BASIN, [[575, 180], [575, 410], [545, 436], [420, 446]], [[360, 446], [150, 446]]],
  grades: [
    // the railway's bed, level at +3: cut through the shelf and built up over the quay, from
    // the dock head yard round the bend to the tunnel's west portal, and from its east portal
    // into the sunk yard; square-ended, so each stops dead at its portal
    { id: 'rail-bed-west', pts: [[362, 238, 3], [362.0, 180.0, 3], [363.02, 172.24, 3], [366.02, 165.0, 3], [370.79, 158.79, 3], [377.0, 154.02, 3], [384.24, 151.02, 3], [390, 150, 3], [392, 150, 3]], w: 8, mode: 'both', bank: 0.5, square: true },
    { id: 'rail-bed-east', pts: [[456, 150, 3], [542, 150, 3]], w: 8, mode: 'both', bank: 0.5, square: true },
    // a stream gully down the hillside, from under the bluff to a cove on the west coast
    { id: 'gully', pts: [[104, 168, 8.5], [92, 196, 7], [96, 226, 5.5], [76, 258, 4], [70, 290, 2.5], [46, 318, 1], [20, 344, -2]], w: 8, mode: 'cut', bank: 0.18 },
    // the sunk yard's road out to the east quay, cut through the shelf's edge
    { id: 'yard-cut', pts: [[525, 150, 3], [530, 200, 2.5], [520, 245, 2]], w: 12, mode: 'cut', bank: 0.5 },
  ],
  rails: [
    { id: 'railway', pts: [[542, 150], [392.0, 150.0], [384.24, 151.02], [377.0, 154.02], [370.79, 158.79], [366.02, 165.0], [363.02, 172.24], [362.0, 180.0], [362, 238]] },
  ],
  // the rail tunnel under the shelf, between the two cuttings: a stalled freight wagon in its
  // dark middle and a service room off its north wall (the loot hook: the wagon's cargo and
  // the room, reached only through the tunnel)
  // the railway: from a buffer stop in the dock head yard north, round the bend (six 15-degree
  // track-curve pieces), east through the tunnel and into the sunk yard to a buffer stop there
  tracks: [{ id: 'railway', at: [362, 234], heading: -90, y: 3, run: [['s', 9], ['c', 6], ['s', 24]], buffers: true }],
  tunnels: [{ id: 'rail-tunnel', x0: 392, x1: 456, z: 150, floor: 3, track: true, room: { x0: 432, x1: 440, depth: 6 }, wagon: { prefab: 'boxcar-ajar', x: 424 } }],
  ramps: [
    { id: 'bluff-road', a: [172, 112], b: [205.9, 169.5], w: 8 },
    { id: 'bluff-path', a: [66, 112], b: [74, 170], w: 4 },
    { id: 'bluff-south', a: [124, 130], b: [118, 172], w: 4 },
    { id: 'bluff-east', a: [200, 72], b: [226, 30], w: 4 },
    { id: 'yard-west', a: [440, 120], b: [500, 130], w: 7 },
  ],
  roads: [
    { id: 'harbor-road', w: 9, pts: [[306, 0], [310, 58], [332, 112], [340, 172], [344, 226], [352, 252], [370, 258]] },
    { id: 'shelf-road', w: 8, pts: [[310, 58], [262, 64], [222, 84], [212, 128], [222, 170], [204, 232], [186, 290], [192, 344], [172, 374], [154, 424]] },
    { id: 'bluff-road', w: 7, pts: [[215, 185], [205.9, 169.5], [172, 112], [158, 92], [120, 84]] },
    { id: 'dock-loop', w: 8, r: 6, pts: [[346, 430], [346, 258], [434, 258], [434, 430]] },
    { id: 'west-quay', w: 8, pts: [[182, 359], [200, 368], [346, 368]] },
    { id: 'north-east', w: 7, pts: [[332, 112], [380, 96], [440, 120], [500, 130]] },
    { id: 'east-quay', w: 8, pts: [[434, 300], [480, 290], [520, 262], [528, 215], [525, 160]] },
    { id: 'cross-road', w: 7, pts: [[222, 170], [270, 200], [320, 232], [346, 270]] },
  ],
  bridges: [{ id: 'jammed-bridge', a: [346, 384], b: [434, 384], w: 12, jam: true }],
  locks: [{ id: 'lock-gate', a: [346, 430], b: [434, 430], w: 3 }],
  sites: [
    { n: 'M1', name: 'Coast guard station', kind: 'major', rect: [66, 46, 146, 100], level: 16, ground: 'Cliff top, four ramps up, rock faces between', landmark: { what: 'Radar mast', x: 124, z: 72, h: 34 } },
    { n: 'M2', name: 'Substation', kind: 'major', rect: [292, 38, 372, 92], level: 8, ground: 'Level shelf the harbor road crosses, the north woods behind', landmark: { what: 'Pylon', x: 296, z: 80, h: 26 } },
    { n: 'M3', name: 'Rail depot', kind: 'major', rect: [496, 104, 566, 164], level: 3, earthworks: 'a rail yard dug into the shelf to meet the line out of the tunnel', ground: 'Cut 5 m into the shelf: walls on three sides, looked down on', landmark: { what: 'Gantry crane over the yard', x: 510, z: 138, h: 24 } },
    { n: 'M4', name: 'Ship and berth', kind: 'major', rect: [506, 290, 568, 404], level: 2, ground: 'A long quay on the open sea, the ship moored off it', landmark: { what: 'Berth crane', x: 560, z: 300, h: 30 } },
    { n: 'M5', name: 'Customs', kind: 'major', rect: [258, 376, 344, 440], level: 2, ground: 'Quay against the dock wall and the coast', landmark: { what: 'Clock tower', x: 276, z: 422, h: 28 } },
    { n: 'M6', name: 'Dorms', kind: 'major', rect: [70, 374, 148, 424], level: 2, ground: 'Level ground at the hillside\'s foot, the beach and the gully\'s cove beside it', landmark: { what: 'Water tower', x: 130, z: 384, h: 22 } },
    { n: 'M7', name: 'Container depot', kind: 'major', rect: [146, 200, 256, 274], level: 8, ground: 'Level shelf inside the ring of places, the shelf road through its gate; the west\'s industrial stop', landmark: { what: 'Reach stacker or yard gantry', x: 212, z: 268, h: 18 } },
    { n: 'm1', name: 'Rail end', kind: 'minor', rect: [356, 210, 400, 242], level: 3, earthworks: 'the railway\'s bed, a meter over the quay', ground: 'The railway\'s end, its buffer stop, on a bed a meter over the quay' },
    { n: 'm2', name: 'Cable landing station', kind: 'minor', rect: [34, 292, 50, 306], ground: 'On the hillside above the gully\'s cove, where the sea cable comes ashore' },
    { n: 'm3', name: 'Lock keeper', kind: 'minor', rect: [438, 414, 458, 434], level: 2, ground: 'At the lock gate' },
    { n: 'm5', name: 'Rail tunnel', kind: 'minor', rect: [392, 136, 456, 164], ground: 'Under the shelf: a stalled freight wagon and a service room off the tunnel, in the dark; reached only along the rail' },
  ],
  // placeholder blocks for the places' buildings, rough sizes (a story about 3.5 m): ids
  // become placeholder-<id> in the map, named so a later pass finds and replaces each one;
  // `tag` is the map label (40 characters at most), `name` the sheet's line
  buildings: [
    { id: 'coast-guard-ops', tag: 'CG operations 28x16, 2 fl', n: 'M1', kind: 'draw', rect: [72, 52, 100, 68], h: 7.5, name: 'Coast guard operations: 28x16, 2 floors (radar and radio room, watch office)' },
    { id: 'coast-guard-crew', tag: 'CG crew block 26x12, 2 fl', n: 'M1', kind: 'draw', rect: [110, 52, 136, 64], h: 7, name: 'Coast guard crew block: 26x12, 2 floors (mess, bunks, first aid)' },
    { id: 'coast-guard-garage', tag: 'CG boat store + armory 22x16', n: 'M1', kind: 'draw', rect: [74, 76, 96, 92], h: 6, name: 'Coast guard boat and vehicle store: 22x16 (armory cage)' },
    { id: 'substation-hall', tag: 'Substation hall 30x18', n: 'M2', kind: 'mid', rect: [338, 42, 368, 60], h: 8, name: 'Substation hall: 30x18, open (electrical)' },
    { id: 'substation-yard', tag: 'Transformer yard 28x22', n: 'M2', kind: 'mid', rect: [340, 66, 368, 88], h: 2.5, name: 'Transformer yard: 28x22, fenced (industrial)' },
    { id: 'depot-engine-shed', tag: 'Engine shed 42x20', n: 'M3', kind: 'draw', rect: [506, 108, 548, 128], h: 11, name: 'Engine shed: 42x20, one tall hall, inspection pit' },
    { id: 'depot-parts-store', tag: 'Parts store 12x14 (cage)', n: 'M3', kind: 'draw', rect: [550, 108, 562, 122], h: 5, name: 'Parts store: 12x14, locked cage (industrial jackpot)' },
    { id: 'ship', tag: 'Ship 18x88 (key door, boss)', n: 'M4', kind: 'mid', rect: [578, 320, 596, 408], top: 14, name: 'Ship: 18x88, walkable (best key door, boss)' },
    { id: 'berth-containers-a', tag: 'Containers', n: 'M4', kind: 'small', rect: [512, 296, 536, 304], h: 5.2, name: 'Container stack' },
    { id: 'berth-containers-b', tag: 'Containers', n: 'M4', kind: 'small', rect: [512, 322, 530, 330], h: 2.6, name: 'Container stack' },
    { id: 'berth-office', tag: 'Berth office 10x8', n: 'M4', kind: 'small', rect: [540, 392, 550, 400], h: 4, name: 'Berth office: 10x8' },
    { id: 'customs-house', tag: 'Customs house 36x20, 3 fl', n: 'M5', kind: 'draw', rect: [264, 382, 300, 402], h: 10.5, name: 'Customs house: 36x20, 3 floors (director\'s office)' },
    { id: 'customs-shed', tag: 'Inspection shed 34x22 (cage)', n: 'M5', kind: 'draw', rect: [304, 410, 338, 432], h: 8, name: 'Inspection and bonded shed: 34x22 (seizure cage), bridge to the house' },
    { id: 'dorm-a', tag: 'Dorm A 34x14, 3 fl', n: 'M6', kind: 'mid', rect: [76, 380, 110, 394], h: 10.5, name: 'Dorm A: 34x14, 3 floors' },
    { id: 'dorm-b', tag: 'Dorm B 28x14, 2 fl', n: 'M6', kind: 'mid', rect: [116, 402, 144, 416], h: 7, name: 'Dorm B: 28x14, 2 floors' },
    { id: 'cable-station', tag: 'Cable station 12x10', n: 'm2', kind: 'small', rect: [36, 294, 48, 304], h: 4, name: 'Cable landing station: 12x10 (server racks)' },
    { id: 'lock-keeper', tag: 'Lock keeper 8x6', n: 'm3', kind: 'small', rect: [442, 416, 450, 422], h: 4, name: 'Lock keeper hut: 8x6' },
    { id: 'depot-warehouse', tag: 'Cross-dock warehouse 26x60', n: 'M7', kind: 'mid', rect: [150, 206, 176, 266], h: 9, name: 'Cross-dock warehouse: 26x60, one hall, loading docks both sides, mezzanine office' },
    { id: 'depot-office', tag: 'Depot office 12x8', n: 'M7', kind: 'small', rect: [180, 206, 192, 214], h: 4, name: 'Depot office and gate: 12x8' },
    { id: 'depot-stacks-1', tag: 'Containers', n: 'M7', kind: 'small', rect: [222, 210, 250, 218], h: 5.2, name: 'Container stack, two high' },
    { id: 'depot-stacks-2', tag: 'Containers', n: 'M7', kind: 'small', rect: [222, 226, 246, 234], h: 2.6, name: 'Container stack, one high' },
    { id: 'depot-stacks-3', tag: 'Containers', n: 'M7', kind: 'small', rect: [226, 242, 252, 250], h: 5.2, name: 'Container stack, two high' },
    { id: 'depot-stacks-4', tag: 'Containers', n: 'M7', kind: 'small', rect: [222, 258, 244, 266], h: 2.6, name: 'Container stack, one high' },
  ],
  // the woods kit's showcase (EN-1, EN-3): each piece once in rows, then a small grove, on the shelf for review
  props: [
    { prefab: 'tree-pine-1', x: 240, z: 122 },
    { prefab: 'tree-pine-2', x: 252, z: 122 },
    { prefab: 'tree-pine-3', x: 264, z: 122 },
    { prefab: 'tree-spruce-1', x: 276, z: 122 },
    { prefab: 'tree-spruce-2', x: 288, z: 122 },
    { prefab: 'tree-birch-1', x: 240, z: 138 },
    { prefab: 'tree-birch-2', x: 252, z: 138 },
    { prefab: 'tree-oak-1', x: 264, z: 138 },
    { prefab: 'tree-dead-1', x: 276, z: 138 },
    { prefab: 'tree-dead-2', x: 288, z: 138 },
    { prefab: 'tree-sapling-pine', x: 240, z: 154 },
    { prefab: 'tree-sapling-broadleaf', x: 252, z: 154 },
    { prefab: 'rock-boulder-1', x: 264, z: 154 },
    { prefab: 'bush-juniper-1', x: 276, z: 154 },
    { prefab: 'bush-juniper-2', x: 288, z: 154 },
    // batch 2: undergrowth, rocks, fallen wood
    { prefab: 'fern-bed-1', x: 240, z: 168 },
    { prefab: 'bramble-thicket-1', x: 252, z: 168 },
    { prefab: 'shrub-low-1', x: 264, z: 168 },
    { prefab: 'rock-boulder-small', x: 272, z: 168 },
    { prefab: 'rock-boulder-large', x: 282, z: 168 },
    { prefab: 'rock-outcrop-slab', x: 242, z: 178 },
    { prefab: 'rock-outcrop-block', x: 256, z: 178 },
    { prefab: 'log-fallen-1', x: 272, z: 178 },
    { prefab: 'root-plate-1', x: 286, z: 178 },
    { prefab: 'stump-sawn-1', x: 226, z: 168 },
    { prefab: 'stump-broken-1', x: 232, z: 168 },
    { prefab: 'branch-pile-1', x: 228, z: 178 },
    // designed clumps, one of each (EN-3), on the flat shelf west of the shelf road
    { prefab: 'clump-pine-rock', x: 164, z: 160, yaw: 0 },
    { prefab: 'clump-pine-open', x: 180, z: 160, yaw: 40 },
    { prefab: 'clump-spruce-dense', x: 164, z: 146, yaw: 0 },
    { prefab: 'clump-birch-ferns', x: 164, z: 174, yaw: 90 },
    { prefab: 'clump-thicket-log', x: 180, z: 174, yaw: 0 },
    { prefab: 'clump-edge', x: 196, z: 174, yaw: 200 },
    { prefab: 'clump-deadfall', x: 164, z: 188, yaw: 30 },
    { prefab: 'clump-oak-meadow', x: 180, z: 188, yaw: 0 },
    { prefab: 'clump-rocks', x: 196, z: 188, yaw: 150 },
    // a small grove: the same pieces at mixed sizes and turns
    { prefab: 'tree-pine-1', x: 305, z: 120, yaw: 0, scale: 1.15 },
    { prefab: 'tree-pine-2', x: 313, z: 128, yaw: 120, scale: 0.85 },
    { prefab: 'tree-pine-3', x: 300, z: 131, yaw: 240, scale: 1.0 },
    { prefab: 'tree-pine-1', x: 310, z: 139, yaw: 60, scale: 0.8 },
    { prefab: 'tree-spruce-1', x: 318, z: 117, yaw: 30, scale: 0.9 },
    { prefab: 'tree-spruce-2', x: 296, z: 142, yaw: 200, scale: 1.2 },
    { prefab: 'tree-birch-1', x: 320, z: 135, yaw: 90, scale: 1.1 },
    { prefab: 'tree-dead-1', x: 304, z: 148, yaw: 10, scale: 0.9 },
    { prefab: 'tree-sapling-pine', x: 314, z: 146, yaw: 0, scale: 1.3 },
    { prefab: 'tree-sapling-pine', x: 299, z: 123, yaw: 80, scale: 0.8 },
    { prefab: 'bush-juniper-1', x: 308, z: 133, yaw: 0, scale: 1.2 },
    { prefab: 'rock-boulder-1', x: 316, z: 150, yaw: 140, scale: 1.4 },
    { prefab: 'rock-boulder-1', x: 302, z: 138, yaw: 40, scale: 0.7 },
  ],
  // ground painted by hand under the woods (EN-2): irregular patches, never a box; the
  // generator blends their edges into the grass round them
  groundPatches: [
    // pine needles under the pine and spruce clumps
    { kind: 'needles', pts: [[152, 140], [160, 134], [171, 137], [178, 150], [191, 152], [194, 164], [186, 169], [172, 166], [160, 168], [151, 158]] },
    // leaf litter under the birch stand and the meadow oak, forest earth round the deadfall
    { kind: 'litter', pts: [[155, 168], [170, 167], [176, 179], [189, 182], [188, 195], [176, 196], [168, 182], [156, 182]] },
    { kind: 'forest', pts: [[156, 183], [167, 182], [172, 192], [165, 197], [155, 193]] },
    // needles under the small grove by the showcase
    { kind: 'needles', pts: [[293, 116], [306, 113], [323, 118], [325, 134], [320, 150], [306, 154], [295, 146], [291, 130]] },
  ],
  // footpaths: worn earth, no road built. One from the shelf road through the clumps, over the
  // shelf's edge and down the hillside to the gully.
  trails: [{ id: 'gully-path', w: 1.8, pts: [[214, 184], [198, 181], [186, 176], [172, 178], [158, 186], [140, 198], [122, 212], [104, 228]] }],
  spawn: { id: 'shelf-west', x: 230, z: 296, yaw: 90 },
  extract: { id: 'north-gate', name: 'North gate', points: [[300, 2], [314, 2], [314, 14], [300, 14]] },
  labels: [],
  tags: [[60, 140, 'BLUFF +16'], [400, 60, 'SHELF +8'], [150, 160, 'SHELF +8'], [440, 360, 'QUAY +2'], [230, 365, 'QUAY +2'], [40, 330, 'HILLSIDE'], [470, 462, 'SEA'], [366, 320, 'BASIN']],
  crossings: [
    'The jammed bridge between the quays, cars in both lanes.',
    'Round the dock head, by the rail cutting.',
    'The lock gate at the mouth: narrow and exposed.',
  ],
});
