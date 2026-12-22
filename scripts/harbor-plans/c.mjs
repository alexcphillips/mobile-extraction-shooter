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
    { n: 'M6', name: 'Dorms', kind: 'major', rect: [64, 372, 148, 434], level: 2, ground: 'Level ground at the hillside\'s foot, the beach and the gully\'s cove beside it', landmark: { what: 'Water tower', x: 130, z: 384, h: 22 } },
    { n: 'M7', name: 'Container depot', kind: 'major', rect: [146, 200, 256, 274], level: 8, ground: 'Level shelf inside the ring of places, the shelf road through its gate; the west\'s industrial stop', landmark: { what: 'Reach stacker or yard gantry', x: 212, z: 268, h: 18 } },
    { n: 'm1', name: 'Rail end', kind: 'minor', rect: [356, 210, 400, 242], level: 3, earthworks: 'the railway\'s bed, a meter over the quay', ground: 'The railway\'s end, its buffer stop, on a bed a meter over the quay' },
    { n: 'm2', name: 'Cable landing station', kind: 'minor', rect: [34, 292, 50, 306], ground: 'On the hillside above the gully\'s cove, where the sea cable comes ashore' },
    { n: 'm3', name: 'Lock keeper', kind: 'minor', rect: [438, 414, 458, 434], level: 2, ground: 'At the lock gate' },
    { n: 'm5', name: 'Rail tunnel', kind: 'minor', rect: [392, 136, 456, 164], ground: 'Under the shelf: a stalled freight wagon and a service room off the tunnel, in the dark; reached only along the rail' },
  ],
  // placeholder blocks for the places' buildings, rough sizes (a story about 3.5 m): ids
  // become placeholder-<id> in the map, named so a later pass finds and replaces each one;
  // `tag` is the map label (40 characters at most), `name` the sheet's line
  // The Dorms' two blocks (scripts/harbor-dorms-plan.mjs): where each plan's corner (0, 0) stands, and its turn.
  // Placed by the user in the editor: both turned 180°, the fronts facing each other across the yard between
  dorms: [{ block: '2', at: [97.5, 428.5], yaw: 180 }, { block: '1', at: [100.5, 391], yaw: 180 }],
  // the Dorms' furniture kit (scripts/dorm-kit.mjs), one of each on the pad east of block 1 for review
  props: [
    { prefab: 'dorm-bed-single', x: 110, z: 398 }, { prefab: 'dorm-bed-double', x: 112.6, z: 398 },
    { prefab: 'dorm-wardrobe', x: 115.6, z: 397.5 }, { prefab: 'dorm-bookcase', x: 117.4, z: 397.4 },
    { prefab: 'dorm-bookcase-bare', x: 118.6, z: 397.4 }, { prefab: 'dorm-nightstand', x: 119.9, z: 397.6 },
    { prefab: 'dorm-bed-single-2', x: 107.4, z: 398 },
    { prefab: 'dorm-table', x: 110.5, z: 404 }, { prefab: 'dorm-chair', x: 110.4, z: 403.45 }, { prefab: 'dorm-chair', x: 110.65, z: 404.6, yaw: 168 },
    { prefab: 'dorm-desk', x: 113.2, z: 404 }, { prefab: 'dorm-chair', x: 113.0, z: 404.65, yaw: 180 },
    { prefab: 'dorm-counter', x: 116.0, z: 404 }, { prefab: 'dorm-counter-sink', x: 117.2, z: 404 },
    { prefab: 'dorm-front-desk', x: 120.0, z: 404 },
    { prefab: 'dorm-couch', x: 108.5, z: 411.4 }, { prefab: 'dorm-coffee-table', x: 108.5, z: 412.7 },
    { prefab: 'dorm-armchair', x: 110.8, z: 411.6, yaw: -20 }, { prefab: 'dorm-tv', x: 112.6, z: 411.6 },
    { prefab: 'dorm-pool-table', x: 115.4, z: 412 }, { prefab: 'dorm-mess-table', x: 119.6, z: 412 },
    { prefab: 'dorm-serving-counter', x: 108.6, z: 417 }, { prefab: 'dorm-stool', x: 110.4, z: 417 },
    { prefab: 'dorm-bench', x: 112.2, z: 417 }, { prefab: 'dorm-range', x: 114.0, z: 417 },
    { prefab: 'dorm-prep-table', x: 116.1, z: 417 }, { prefab: 'dorm-shelving', x: 118.5, z: 417 },
    { prefab: 'dorm-mattress-floor', x: 120.8, z: 417 },
    { prefab: 'dorm-toilet', x: 107.5, z: 422 }, { prefab: 'dorm-sink', x: 108.5, z: 422 },
    { prefab: 'dorm-shower', x: 110, z: 422 }, { prefab: 'dorm-toilet-stall', x: 111.8, z: 422 },
    { prefab: 'dorm-sinks', x: 114, z: 422 }, { prefab: 'dorm-washer', x: 116, z: 422 }, { prefab: 'dorm-dryer', x: 116.8, z: 422 },
    { prefab: 'dorm-boiler', x: 118.6, z: 422 }, { prefab: 'dorm-water-heater', x: 120.2, z: 422 }, { prefab: 'workbench', x: 122.4, z: 422 },
    { prefab: 'dorm-pipes-wall', x: 108.2, z: 427 }, { prefab: 'dorm-key-board', x: 110.5, z: 427 },
    { prefab: 'dorm-pigeonholes', x: 112.3, z: 427 }, { prefab: 'dorm-notice-board', x: 114.4, z: 427 }, { prefab: 'dorm-locker', x: 116.2, z: 427 },
  ],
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
    // the Dorms are built (scripts/harbor-dorms.mjs, from `dorms` above); their outlines keep the
    // paving and the woods off them (the steel stairs outside stand on the paving)
    { id: 'dorm-2-west', built: true, n: 'M6', rect: [71.9, 416.1, 97.5, 428.5] },
    { id: 'dorm-2-south', built: true, n: 'M6', rect: [71.9, 407.3, 84.3, 416.1] },
    { id: 'dorm-1', built: true, n: 'M6', rect: [71.5, 379, 100.5, 391] },
    { id: 'cable-station', tag: 'Cable station 12x10', n: 'm2', kind: 'small', rect: [36, 294, 48, 304], h: 4, name: 'Cable landing station: 12x10 (server racks)' },
    { id: 'lock-keeper', tag: 'Lock keeper 8x6', n: 'm3', kind: 'small', rect: [442, 416, 450, 422], h: 4, name: 'Lock keeper hut: 8x6' },
    { id: 'depot-warehouse', tag: 'Cross-dock warehouse 26x60', n: 'M7', kind: 'mid', rect: [150, 206, 176, 266], h: 9, name: 'Cross-dock warehouse: 26x60, one hall, loading docks both sides, mezzanine office' },
    { id: 'depot-office', tag: 'Depot office 12x8', n: 'M7', kind: 'small', rect: [180, 206, 192, 214], h: 4, name: 'Depot office and gate: 12x8' },
    { id: 'depot-stacks-1', tag: 'Containers', n: 'M7', kind: 'small', rect: [222, 210, 250, 218], h: 5.2, name: 'Container stack, two high' },
    { id: 'depot-stacks-2', tag: 'Containers', n: 'M7', kind: 'small', rect: [222, 226, 246, 234], h: 2.6, name: 'Container stack, one high' },
    { id: 'depot-stacks-3', tag: 'Containers', n: 'M7', kind: 'small', rect: [226, 242, 252, 250], h: 5.2, name: 'Container stack, two high' },
    { id: 'depot-stacks-4', tag: 'Containers', n: 'M7', kind: 'small', rect: [222, 258, 244, 266], h: 2.6, name: 'Container stack, one high' },
  ],
  // footpaths: worn earth, no road built. One from the shelf road through the clumps, over the
  // shelf's edge and down the hillside to the gully.
  trails: [{ id: 'gully-path', w: 1.8, pts: [[214, 184], [198, 181], [186, 176], [172, 178], [158, 186], [140, 198], [122, 212], [104, 228]] }],
  // the woods (EN-6): one forest across the north and the west, its trees laid by a fixed rule
  // (scripts/mapkit/tree-layout.mjs) inside the outline and the zones drawn here; roads, ramps,
  // trails, rails, places, the spawn and cliffs are cleared by rule, and the clearings below by
  // hand. Landmarks, edges and cover that matters are placed by hand on top. Measured whole
  // (EN-6): about 260k triangles and 64 draws at the worst heading inside it, in budget
  forest: {
    seed: 6121,
    // the test area (EN-6): only its trees are built until the forest's cost is measured
    density: 'medium',
    mix: 'mixed',
    poly: [
      [0, 0], [536, 0], [536, 92], [480, 106], [420, 102], [384, 92], [350, 104], [328, 150],
      [302, 180], [252, 192], [238, 206], [262, 250], [260, 292], [234, 306], [200, 312],
      [176, 330], [156, 352], [112, 366], [60, 368], [0, 366],
    ],
    zones: [
      { id: 'hillside-edge', density: 'sparse', mix: 'mixed', job: 'The forest thinning out down the lower hillside toward the coast and the Dorms', poly: [[0, 300], [70, 290], [160, 300], [176, 330], [156, 352], [112, 366], [0, 366]] },
      { id: 'bluff-top', density: 'sparse', mix: 'pine', job: 'Wind-bent pines on the bluff: the cliff top is not a bare sniper\'s table', poly: [[18, 52], [70, 24], [150, 14], [200, 30], [212, 70], [192, 108], [150, 134], [100, 140], [60, 122], [30, 92]] },
      { id: 'dark-spruce', density: 'dense', mix: 'spruce', job: 'The dark wood along the north edge: short sight lines, quiet; hides the way from the bluff to the Substation', poly: [[150, 0], [300, 0], [298, 34], [262, 54], [222, 50], [204, 22]] },
      { id: 'north-spruce-east', density: 'dense', mix: 'spruce', job: 'Behind the Substation along the north edge', poly: [[380, 0], [536, 0], [536, 24], [470, 28], [400, 22]] },
      { id: 'burned-stand', density: 'sparse', mix: 'burned', job: 'The dangerous crossing between the Substation and the rail depot: black snags, thin cover, long views', poly: [[388, 30], [450, 24], [494, 40], [504, 82], [466, 100], [412, 96], [384, 64]] },
      { id: 'shelf-pines', density: 'medium', mix: 'pine', job: 'Open pines across the shelf: cover for the crossing between the depot and the Substation, open under the crowns so fights are mid range', poly: [[222, 86], [332, 90], [328, 150], [302, 180], [252, 192], [220, 150]] },
      { id: 'bluff-foot', density: 'dense', mix: 'spruce', job: 'A covered west flank under the bluff, from the bluff path down toward the gully', poly: [[10, 132], [50, 128], [60, 150], [56, 186], [44, 210], [18, 214], [6, 180]] },
      { id: 'birch-hollow', density: 'medium', mix: 'birch', job: 'The birch hollow on the gully: pale, known at a glance; covers the gully route to the coast', poly: [[74, 192], [112, 194], [120, 224], [108, 254], [84, 264], [66, 240], [68, 212]] },
      { id: 'meadow-oaks', density: 'sparse', mix: 'oak', job: 'Old oaks among the field walls on the Dorms\' north approach: broken cover that doesn\'t hide the Dorms', poly: [[66, 296], [132, 292], [152, 318], [140, 350], [98, 358], [68, 338]] },
    ],
  },
  clearings: [
    { id: 'hillside-meadow', name: 'Hillside meadow', job: 'An open slope in the west wood: the exposed way across, with the trees on both sides', poly: [[12, 224], [54, 218], [62, 244], [52, 272], [22, 278], [8, 254]] },
    { id: 'spruce-glade', name: 'Spruce glade', job: 'A small opening in the dark wood: the one place there you can see', poly: [[238, 18], [256, 14], [266, 26], [258, 38], [242, 38]] },
    { id: 'oak-glade', name: 'Oak glade', job: 'An open glade round one big oak: a crossing in the pines you name', poly: [[262, 120], [280, 116], [290, 128], [284, 142], [266, 146], [256, 134]] },
  ],
  // landmarks a player learns and calls out, each placed by hand: its pieces stand where the
  // plan puts them (y: a height of its own, else the ground's), and the trees keep clear (clear, m)
  woodMarks: [
    { id: 'split-rock', name: 'Split rock', x: 150, z: 290, clear: 7, what: 'A cleft boulder at the shelf\'s rim above the hillside', pieces: [
      { prefab: 'rock-outcrop-block', x: 150, z: 290, yaw: 25, scale: 1.3 },
      { prefab: 'rock-boulder-small', x: 145.5, z: 293, yaw: 80 },
      { prefab: 'rock-boulder-1', x: 155, z: 286.5, yaw: 200, scale: 0.7 },
      { prefab: 'bush-juniper-1', x: 146, z: 286, yaw: 140, scale: 0.9 },
    ] },
    { id: 'fallen-giant', name: 'Fallen giant', x: 80, z: 254, clear: 9, what: 'A huge fallen pine, its roots torn up on one bank, its trunk across the gully\'s stream', giant: true },
    { id: 'lone-dead-pine', name: 'Lone dead pine', x: 198, z: 88, clear: 8, what: 'A dead pine on the bluff\'s east edge, against the sky from most of the west', pieces: [
      { prefab: 'tree-dead-1', x: 198, z: 88, yaw: 40, scale: 1.7 },
      { prefab: 'rock-boulder-small', x: 200, z: 90.5, yaw: 10 },
    ] },
    { id: 'oak-glade', name: 'The oak', x: 273, z: 131, clear: 3, what: 'One big oak in the middle of the oak glade', pieces: [
      { prefab: 'tree-oak-1', x: 273, z: 131, yaw: 70, scale: 1.6 },
      { prefab: 'shrub-low-1', x: 277, z: 134, yaw: 0 },
      { prefab: 'fern-clump-1', x: 269.5, z: 133, yaw: 90 },
    ] },
    { id: 'field-walls', name: 'Old field walls', line: [[64, 312], [100, 306], [138, 318]], line2: [[100, 306], [104, 352]], what: 'Dry stone walls from before the woods grew back: low lines of cover across the lower hillside, with gaps where they\'ve fallen' },
  ],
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
