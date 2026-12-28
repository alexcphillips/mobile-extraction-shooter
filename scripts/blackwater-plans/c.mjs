// Blackwater draft C: a dock basin cutting in from the south coast, short of the middle, with land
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
// Data for scripts/mapkit/terrain-plan.mjs; built by scripts/gen-blackwater.mjs c, drawn by
// scripts/blackwater-plan-sheet.mjs c.
import { terrainPlan } from '../mapkit/terrain-plan.mjs';

const BASIN = [[360, 452], [360, 270], [420, 270], [420, 452]];
const BLUFF = [
  [18, 52], [70, 24], [150, 14], [200, 30], [212, 70], [192, 108], [150, 134], [100, 140],
  [60, 122], [30, 92],
];
export default terrainPlan({
  id: 'blackwater',
  name: 'Blackwater',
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
    // the west portal and the line in from inland (scripts/blackwater-railend-plan.mjs): earth over the
    // bore's south side, then the cut through the bank; the bed beside the bend for the rail stock
    { id: 'portal-cover', pts: [[348, 152, 8], [354, 152, 8]], w: 12, mode: 'fill', bank: 0.5 },
    { id: 'rail-bed-west', pts: [[362, 238, 3], [362.0, 180.0, 3], [363.02, 172.24, 3], [366.02, 165.0, 3], [370.79, 158.79, 3], [377.0, 154.02, 3], [384.24, 151.02, 3], [390, 150, 3], [392, 150, 3]], w: 8, mode: 'both', bank: 0.5, square: true },
    { id: 'rail-bed-inland', pts: [[356, 150, 3], [392, 150, 3]], w: 8, mode: 'cut', bank: 0.5, square: true },
    { id: 'rail-stock-bed', pts: [[367, 171, 3], [367, 206, 3]], w: 8, mode: 'both', bank: 0.5 },
    { id: 'rail-bed-east', pts: [[456, 150, 3], [542, 150, 3]], w: 8, mode: 'both', bank: 0.5, square: true },
    // a stream gully down the hillside, from under the bluff to a cove on the west coast
    { id: 'gully', pts: [[104, 168, 8.5], [92, 196, 7], [96, 226, 5.5], [76, 258, 4], [70, 290, 2.5], [46, 318, 1], [20, 344, -2]], w: 8, mode: 'cut', bank: 0.18 },
    // the track's bank over it, on a culvert, and the channel dredged off the cable station's jetty (scripts/blackwater-cable-plan.mjs)
    { id: 'track-culvert', pts: [[84, 291, 4], [70, 288, 3.6], [58, 288.5, 3.6]], w: 5, mode: 'fill', bank: 0.5 },
    { id: 'cable-channel', pts: [[33, 334, -1.9], [30, 348, -2]], w: 15, mode: 'cut', bank: 0.8 },
    // the sunk yard's road out to the east quay, cut through the shelf's edge
    { id: 'yard-cut', pts: [[525, 150, 3], [530, 200, 2.5], [520, 245, 2]], w: 12, mode: 'cut', bank: 0.5 },
  ],
  rails: [
    { id: 'railway', pts: [[518, 150], [392.0, 150.0], [384.24, 151.02], [377.0, 154.02], [370.79, 158.79], [366.02, 165.0], [363.02, 172.24], [362.0, 180.0], [362, 238]] },
    { id: 'railway-inland', pts: [[392, 150], [344, 150]] },
  ],
  // the rail tunnel under the shelf, between the two cuttings: a stalled freight wagon in its
  // dark middle, and a pump room off its south wall with a stair up to the shelf
  // (scripts/blackwater-tunnel.mjs, from blackwater-tunnel-plan.mjs)
  // the railway: from a buffer stop in the dock head yard north, round the bend (six 15-degree
  // track-curve pieces), east through the tunnel and into the sunk yard, to the switches (scripts/blackwater-rail-grounds.mjs)
  tracks: [{ id: 'railway', at: [362, 234], heading: -90, y: 3, run: [['s', 9], ['c', 6], ['s', 15]], buffers: 'start', skip: [14, 15] },
    // the main line in from the west portal; the two meet at the junction (scripts/blackwater-railend.mjs), which lays the pieces skipped above
    { id: 'inland', at: [344, 150], heading: 0, y: 3, run: [['s', 5]] }],
  tunnels: [{ id: 'rail-tunnel', built: true, x0: 392, x1: 456, z: 150, floor: 3, track: true, room: { x0: 432, x1: 440, depth: 6 }, wagon: { prefab: 'boxcar-ajar', x: 424 } }],
  ramps: [
    { id: 'bluff-road', a: [172, 112], b: [205.9, 169.5], w: 8 },
    { id: 'bluff-path', a: [66, 112], b: [74, 170], w: 4 },
    { id: 'bluff-south', a: [124, 130], b: [118, 172], w: 4 },
    { id: 'bluff-east', a: [200, 72], b: [226, 30], w: 4 },
    { id: 'yard-west', a: [440, 120], b: [500, 130], w: 7 },
  ],
  roads: [
    { id: 'blackwater-road', w: 9, pts: [[306, 0], [310, 58], [332, 112], [340, 172], [344, 226], [352, 252], [370, 258]] },
    { id: 'shelf-road', w: 8, pts: [[310, 58], [262, 64], [222, 84], [212, 128], [222, 170], [204, 232], [186, 290], [192, 344], [172, 374], [154, 424]] },
    { id: 'bluff-road', w: 7, pts: [[215.8, 186.4], [205.9, 169.5], [172, 112], [158, 93], [150, 90], [146.5, 90]] },
    { id: 'dock-loop', w: 8, r: 6, pts: [[346, 430], [346, 258], [434, 258], [434, 430]] },
    { id: 'west-quay', w: 8, pts: [[182, 359], [200, 368], [346, 368]] },
    { id: 'north-east', w: 7, pts: [[332, 112], [380, 96], [440, 120], [500, 130]] },
    { id: 'east-quay', w: 8, pts: [[434, 300], [480, 290], [520, 262], [528, 215], [525.5, 162]] },
    { id: 'berth-road', w: 8, pts: [[493, 281], [499.5, 291], [507, 294.6], [512, 294.6]] },
    { id: 'rail-yard-road', w: 5, r: 4, pts: [[500, 130], [500, 162], [525.5, 162]] },
    // the Dorms' drive, from the shelf road to their lot (scripts/blackwater-dorms-grounds-plan.mjs)
    { id: 'dorms-drive', w: 6, pts: [[163.7, 397], [128, 397]] },
    // the rail end's lane, from the basin road to the trucks' yard (scripts/blackwater-railend-plan.mjs)
    { id: 'rail-end-lane', w: 7, pts: [[377.5, 258], [377.5, 235.2]] },
    { id: 'cross-road', w: 7, pts: [[222, 170], [270, 200], [320, 232], [346, 270]] },
  ],
  bridges: [{ id: 'jammed-bridge', a: [346, 384], b: [434, 384], w: 12, jam: true }],
  // the lock's two walks, built with its island (scripts/blackwater-lock.mjs, from blackwater-lock-plan.mjs)
  locks: [{ id: 'lock-inner', a: [357.5, 420], b: [422.5, 420], w: 2.4, built: true }, { id: 'lock-outer', a: [357.5, 438], b: [422.5, 438], w: 2.4, built: true }],
  lock: true,
  sites: [
    { n: 'M1', name: 'Coast guard station', kind: 'major', rect: [62, 46, 150, 98], level: 16, ground: 'Cliff top, four ramps up, rock faces between', paved: false, landmark: { what: 'Radar mast', x: 104, z: 53, h: 23, built: true } },
    { n: 'M2', name: 'Substation', kind: 'major', rect: [292, 28, 396, 92], level: 8, ground: 'Level shelf the harbor road crosses, the north woods behind', paved: false, landmark: { what: 'Pylon', x: 296, z: 46, h: 26, built: true } },
    { n: 'M3', name: 'Rail depot', kind: 'major', rect: [496, 104, 566, 164], level: 3, earthworks: 'a rail yard dug into the shelf to meet the line out of the tunnel', ground: 'Cut 5 m into the shelf: walls on three sides, looked down on', paved: false, landmark: { what: 'Coaling tower over the line', x: 500, z: 150, h: 22, built: true } },
    { n: 'M4', name: 'Ship and berth', kind: 'major', rect: [506, 290, 568, 404], level: 2, ground: 'A long quay on the open sea, the ship moored off it', paved: false, landmark: { what: 'Berth crane', x: 563, z: 344, h: 31, built: true } },
    { n: 'M5', name: 'Customs', kind: 'major', rect: [258, 376, 344, 440], level: 2, ground: 'Quay against the dock wall and the coast', pads: [{ rect: [258, 373.2, 341, 440] }] },
    { n: 'M6', name: 'Dorms', kind: 'major', rect: [64, 372, 148, 434], level: 2, ground: 'Level ground at the hillside\'s foot, the beach and the gully\'s cove beside it', paved: false, landmark: { what: 'Water tower', x: 132.5, z: 376.5, h: 22, built: true } },
    { n: 'M7', name: 'Container depot', kind: 'major', rect: [132, 200, 256, 274], level: 8, ground: 'Level shelf inside the ring of places, the shelf road through its gate; the west\'s industrial stop', pads: [{ rect: [132, 200, 213, 274], side: 'w' }, { rect: [192, 204.3, 254.75, 270.75], side: 'e' }] },
    { n: 'm1', name: 'Rail end', kind: 'minor', rect: [356, 210, 400, 242], level: 3, earthworks: 'the railway\'s bed, a meter over the quay', ground: 'The railway\'s end, its buffer stop, on a bed a meter over the quay', paved: false },
    { n: 'm2', name: 'Cable landing station', kind: 'minor', rect: [20, 284, 53, 318], ground: 'On the bank over the gully\'s cove, where the sea cable comes ashore: a yard at the top, a terrace at the bottom', paved: false, landmark: { what: 'Cable beacon', x: 42.4, z: 318.4, h: 8, built: true } },
    { n: 'm3', name: 'Lock keeper', kind: 'minor', rect: [384, 414, 398, 444], ground: 'On an island pier in the dock\'s entrance, between its two pairs of gates', paved: false, landmark: { what: 'Accumulator tower', x: 391, z: 438, h: 18, built: true } },
    { n: 'm5', name: 'Rail tunnel', kind: 'minor', rect: [392, 136, 456, 164], treesClear: [[386, 140.5, 462, 159.5], [386, 134, 397, 166], [451, 134, 462, 166], [428, 159, 446, 163.5], [441, 154, 457, 166], [338, 132, 360, 162]], // its deck and mouths, the ventilation house, the west portal
      ground: 'Under the shelf: the covered way between the rail depot and the dock, with a stair up to the shelf in its middle' },
  ],
  // placeholder blocks for the places' buildings, rough sizes (a story about 3.5 m): ids
  // become placeholder-<id> in the map, named so a later pass finds and replaces each one;
  // `tag` is the map label (40 characters at most), `name` the sheet's line
  // The Dorms' two blocks (scripts/blackwater-dorms-plan.mjs): where each plan's corner (0, 0) stands, and its turn.
  // Placed by the user in the editor: both turned 180°, the fronts facing each other across the yard between
  dorms: [{ block: '2', at: [97.5, 428.5], yaw: 180 }, { block: '1', at: [100.5, 391], yaw: 180 }],
  // Customs (scripts/blackwater-customs-plan.mjs) is drawn in map coordinates: `at` is where its ground height is read.
  customs: { at: [280, 400] },
  // The container depot (scripts/blackwater-depot-plan.mjs), the same way.
  depot: { at: [163, 240] },
  // The rail depot (scripts/blackwater-rail-plan.mjs), the same way.
  railDepot: { at: [545, 145] },
  // The substation (scripts/blackwater-substation-plan.mjs), the same way.
  substation: { at: [360, 60] },
  // The coast guard station (scripts/blackwater-coastguard-plan.mjs), the same way.
  coastguard: { at: [112, 76] },
  // The ship and her berth (scripts/blackwater-ship-plan.mjs), the same way.
  ship: { at: [540, 340] },
  // The rail end and the west portal (scripts/blackwater-railend-plan.mjs), the same way.
  railEnd: { at: [362, 200] },
  // The cable landing station (scripts/blackwater-cable-plan.mjs), drawn in map coordinates, heights and all.
  cable: true,
  // the way out in the south-east (scripts/blackwater-boat.mjs)
  pilotBoat: true,
  // the mooring gang's store on the south-east quay (scripts/blackwater-mooring.mjs)
  mooringStore: true,
  // the harbor row: the divers' workshop (scripts/blackwater-divers.mjs), the ship chandler (scripts/blackwater-chandler.mjs),
  // the pilots' office (scripts/blackwater-pilots.mjs), the dockers' canteen (scripts/blackwater-canteen.mjs)
  divers: true,
  chandler: true,
  pilots: true,
  canteen: true,
  // its concrete along the fronts (scripts/blackwater-row-grounds.mjs); its yards' gravel is in groundPatches
  rowGrounds: true,
  // the transit shed and its timber ground, east of the basin (scripts/blackwater-transit.mjs)
  transitShed: true,
  // the stone bays at the basin's head, the breakwater's blocks and the waiting trailers (scripts/blackwater-stone.mjs)
  stoneWharf: true,
  // its two levels: the yard, and the terrace cut into the bank below, its west side the bank the steps climb
  pads: [
    { rect: [20, 284, 53, 308], level: 3.86 }, { rect: [48, 308, 53, 310], level: 3.86, bank: 0.5 }, { rect: [52, 282, 54, 310], level: 3.86, bank: 0.5 },
    { rect: [26, 310, 44, 318], level: 0.86, bank: 1.5 },
    { rect: [20, 314, 26, 318], level: 0.86, bank: 0.5 },
  ],
  props: [],
  buildings: [
    // the coast guard station is built (scripts/blackwater-coastguard.mjs, from its plan)
    { id: 'coast-guard-ops', built: true, n: 'M1', rect: [68, 48, 98, 62] },
    { id: 'coast-guard-crew', built: true, n: 'M1', rect: [133, 48, 146, 76] },
    { id: 'coast-guard-hangar', built: true, n: 'M1', rect: [64, 76, 92, 96] },
    // the substation's compound is built (scripts/blackwater-substation.mjs)
    { id: 'substation-compound', built: true, n: 'M2', rect: [329.8, 30.8, 394, 88.2] },
    // the rail depot's buildings are built (scripts/blackwater-rail.mjs, from its plan)
    { id: 'rail-shed', built: true, n: 'M3', rect: [518, 127, 566, 155] },
    { id: 'rail-parts-store', built: true, n: 'M3', rect: [556, 118, 566, 127] },
    { id: 'rail-signal-box', built: true, n: 'M3', rect: [509.5, 133.6, 517.5, 138.6] },
    // the ship and her berth are built (scripts/blackwater-ship.mjs, blackwater-berth.mjs, from their plan)
    { id: 'ship', built: true, n: 'M4', rect: [578, 308, 596, 396] },
    { id: 'berth-office', built: true, n: 'M4', rect: [538, 380, 554, 392] },
    { id: 'berth-store', built: true, n: 'M4', rect: [557.5, 386, 569, 392] },
    // Customs is built (scripts/blackwater-customs.mjs, from its plan); its outlines keep the woods off it
    { id: 'customs-house', built: true, n: 'M5', rect: [262, 388, 298, 412] },
    { id: 'customs-seizures', built: true, n: 'M5', rect: [312, 390.8, 338, 417.8] },
    // the Dorms are built (scripts/blackwater-dorms.mjs, from `dorms` above); their outlines keep the
    // paving and the woods off them (the steel stairs outside stand on the paving)
    { id: 'dorm-2-west', built: true, n: 'M6', rect: [71.9, 416.1, 97.5, 428.5] },
    { id: 'dorm-2-south', built: true, n: 'M6', rect: [71.9, 407.3, 84.3, 416.1] },
    { id: 'dorm-1', built: true, n: 'M6', rect: [71.5, 379, 100.5, 391] },
    // the cable station is built (scripts/blackwater-cable.mjs, from its plan)
    { id: 'cable-station', built: true, n: 'm2', rect: [26, 298, 46, 310] },
    { id: 'tunnel-vent', built: true, n: 'm5', rect: [444.3, 156.5, 453.7, 162.9] },
    { id: 'lock-keeper', built: true, n: 'm3', rect: [387, 423.5, 395, 433.5] },
    // the depot's warehouse and gate office are built (scripts/blackwater-depot.mjs); so is its yard (blackwater-depot-grounds.mjs)
    { id: 'depot-warehouse', built: true, n: 'M7', rect: [150, 206, 176, 266] },
    { id: 'depot-office', built: true, n: 'M7', rect: [193, 207, 203, 215] },
  ],
  // footpaths: worn earth, no road built. One from the shelf road through the clumps, over the
  // shelf's edge and down the hillside to the gully.
  // Three more on the bluff top, from the ramps' heads to the coast guard's foot gates and the crew's own door.
  // back-lane: behind the harbor row, round each building's yard (scripts/blackwater-middle-plan.mjs)
  trails: [{ id: 'back-lane', w: 4, pts: [[318, 243], [312, 262], [308, 276], [308.6, 287], [316.6, 293], [316.6, 302], [304.6, 309], [304.6, 328], [308, 336], [312.6, 343], [312.6, 351], [318, 364]] }, { id: 'cable-track', w: 3.6, pts: [[187, 296], [166, 300], [150, 299], [128, 296], [104, 297], [84, 291], [70, 288], [58, 288.5], [53, 289.5], [47, 289.5]] }, { id: 'bluff-west-path', w: 1.8, pts: [[66, 112], [60, 102], [57, 88], [58, 74], [61, 69], [63.7, 69]] }, { id: 'bluff-south-path', w: 1.8, pts: [[124, 130], [118, 116], [108, 106], [106, 96.4]] }, { id: 'bluff-east-path', w: 1.8, pts: [[200, 72], [180, 68], [160, 62], [147.6, 61.5]] }, { id: 'gully-path', w: 1.8, pts: [[214, 184], [198, 181], [186, 176], [172, 178], [158, 186], [140, 198], [122, 212], [104, 228]] }],
  // the rail yard's floor, bank to bank: gravel and cinders, no paving
  // and grass round the Dorms, the woods' floor east of the Dorms' lot and past the tower (WOODS and NORTH_WOODS on their grounds' plan)
  // and gravel along the branch, the platform and the cut to the west portal
  groundPatches: [
    // the stone wharf's yard, the crane's strip along the basin, the block yard on the south-east quay, the trailers' stand
    { kind: 'gravel', pts: [[439, 268], [476, 262], [488, 256], [502, 256], [502, 269], [488, 282], [439, 284]] }, { kind: 'gravel', pts: [[420, 270], [430, 270], [430, 374], [420, 374]] }, { kind: 'gravel', pts: [[439, 356], [468, 356], [468, 374], [439, 374]] }, { kind: 'gravel', pts: [[420, 392], [504, 386], [506, 405], [552, 405], [552, 428], [512, 435], [420, 436]] }, { kind: 'gravel', pts: [[528, 252], [570, 252], [570, 289], [528, 289]] },
    // the timber ground, and the shed's apron on the basin side
    { kind: 'gravel', pts: [[470, 308], [504, 308], [504, 382], [468, 382], [468, 354], [470, 350]] }, { kind: 'gravel', pts: [[442, 308], [452, 308], [452, 328], [448, 328], [448, 354], [442, 354]] },
    // the harbor row's yards behind: the canteen's deliveries, the launch, the pilots' door, the buoys, the crates
    { kind: 'gravel', pts: [[310, 280], [324, 280], [324, 292], [310, 292]] }, { kind: 'gravel', pts: [[302, 294], [316, 294], [316, 302], [302, 302]] }, { kind: 'gravel', pts: [[318, 302], [326, 302], [326, 308], [318, 308]] }, { kind: 'gravel', pts: [[306, 308], [318, 308], [318, 330], [306, 330]] }, { kind: 'gravel', pts: [[314, 336], [322, 336], [322, 352], [314, 352]] },
    { kind: 'gravel', pts: [[347, 411], [360, 411], [360, 446], [347, 446]] }, { kind: 'gravel', pts: [[420, 411], [433, 411], [433, 446], [420, 446]] }, { kind: 'gravel', pts: [[20, 284], [53, 284], [53, 309], [20, 309]] }, { kind: 'gravel', pts: [[25, 310], [44, 310], [44, 319], [22, 319], [22, 314]] }, { kind: 'gravel', pts: [[356, 145], [392, 145], [392, 155], [376, 158], [370, 168], [372, 192], [386, 203], [386, 238], [356, 240], [356, 178], [364, 158], [356, 155]] }, { kind: 'litter', pts: [[107, 406.2], [129.2, 406.2], [129.2, 401.6], [155, 401.6], [152.5, 413], [148.5, 424], [145, 437], [107, 437]] }, { kind: 'litter', pts: [[104.5, 368], [127, 366.5], [127, 384], [121, 387.5], [106, 387.5], [104.5, 383]] }, { kind: 'grass', pts: [[62, 370], [150, 370], [150, 436], [62, 436]] }, { kind: 'gravel', pts: [[496, 104], [566, 104], [566, 164], [496, 164]] }],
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
    // the slope over the harbor row, the shelf over the tunnel and the east shelf came in with the
    // middle's plan (scripts/blackwater-middle-plan.mjs); the neck to the east shelf runs through the
    // rail depot, which keeps it clear; the one to the south-west quay crosses the quay's road
    poly: [
      [0, 0], [536, 0], [536, 92], [540, 92], [540, 174], [570, 174], [572, 204], [568, 234], [552, 240], [536, 234], [536, 94], [488, 104],
      [488, 172], [514, 172], [514, 198], [490, 200], [468, 206], [420, 202], [398, 176], [374, 158], [350, 140], [350, 104], [328, 150],
      [332, 178], [334, 222], [312, 246], [303, 270], [300, 300], [300, 340], [290, 356], [232, 357], [232, 390], [240, 398], [240, 442], [176, 442], [178, 398], [212, 390], [212, 358], [206, 358], [182, 344],
      [176, 330], [172, 352], [164, 374], [158, 374], [158, 364], [112, 366], [60, 368], [0, 366],
    ],
    zones: [
      { id: 'slope-pines', density: 'medium', mix: 'pine', job: 'Pines down the slope to the quay: the careful way between the depot, Customs and the rail end', poly: [[252, 192], [302, 180], [332, 176], [336, 224], [303, 270], [300, 340], [290, 358], [200, 360], [176, 330], [200, 312], [262, 292], [262, 250], [238, 206]] },
      { id: 'tunnel-birch', density: 'medium', mix: 'birch', job: 'Birch grown back over the tunnel: cover from the Substation to the ventilation house. None on the rim over the basin, or it would be a perch over all of it', poly: [[384, 92], [420, 102], [480, 106], [490, 102], [492, 198], [468, 208], [418, 204], [396, 176], [348, 142], [348, 104]] },
      { id: 'east-stand', density: 'medium', mix: 'pine', job: 'Pines on the east shelf, between the rail depot and the berth: cover for a spawn there', poly: [[534, 170], [574, 170], [574, 242], [534, 242]] },
      { id: 'quay-birch', density: 'medium', mix: 'birch', job: 'Birch on the waste ground between the Dorms and Customs: cover for a spawn, with the straight way between the two left open', poly: [[172, 374], [242, 374], [242, 444], [172, 444]] },
      { id: 'hillside-edge', density: 'sparse', mix: 'mixed', job: 'The forest thinning out down the lower hillside toward the coast and the Dorms', poly: [[0, 300], [70, 290], [160, 300], [176, 330], [156, 352], [112, 366], [0, 366]] },
      { id: 'bluff-top', density: 'sparse', mix: 'pine', job: 'Wind-bent pines on the bluff: the cliff top is not a bare sniper\'s table', poly: [[18, 52], [70, 24], [150, 14], [200, 30], [212, 70], [192, 108], [150, 134], [100, 140], [60, 122], [30, 92]] },
      { id: 'dark-spruce', density: 'dense', mix: 'spruce', job: 'The dark wood along the north edge: short sight lines, quiet; hides the way from the bluff to the Substation', poly: [[150, 0], [300, 0], [298, 34], [262, 54], [222, 50], [204, 22]] },
      { id: 'north-spruce-east', density: 'dense', mix: 'spruce', job: 'Behind the Substation along the north edge', poly: [[380, 0], [536, 0], [536, 24], [470, 28], [400, 22]] },
      { id: 'burned-stand', density: 'sparse', mix: 'burned', job: 'The dangerous crossing between the Substation and the rail depot: black snags, thin cover, long views', poly: [[388, 30], [450, 24], [494, 40], [504, 82], [466, 100], [412, 96], [384, 64]] },
      { id: 'shelf-pines', density: 'medium', mix: 'pine', job: 'Open pines across the shelf: cover for the crossing between the depot and the Substation, open under the crowns so fights are mid range', poly: [[222, 86], [332, 90], [328, 150], [302, 180], [252, 192], [220, 150]] },
      { id: 'bluff-foot', density: 'dense', mix: 'spruce', job: 'A covered west flank under the bluff, from the bluff path down toward the gully', poly: [[10, 132], [50, 128], [60, 150], [56, 186], [44, 210], [18, 214], [6, 180]] },
      { id: 'birch-hollow', density: 'medium', mix: 'birch', job: 'The birch hollow on the gully: pale, known at a glance; covers the gully route to the coast', poly: [[74, 192], [112, 194], [120, 224], [108, 254], [84, 264], [66, 240], [68, 212]] },
      { id: 'meadow-oaks', density: 'sparse', mix: 'oak', job: 'Old oaks among the field walls on the Dorms\' north approach: broken cover that doesn\'t hide the Dorms', poly: [[66, 296], [132, 292], [152, 318], [140, 350], [98, 358], [68, 338]] },
      // two screens, each across a line two spawns' ways out saw each other along in the first bot raids
      { id: 'dorms-screen', density: 'dense', mix: 'spruce', job: 'Between the field walls and the Dorms\' lot: a squad off the south-west quay and one at the walls no longer see each other in the first seconds', poly: [[116, 340], [150, 328], [178, 328], [172, 352], [164, 374], [158, 374], [158, 364], [116, 364]] },
      { id: 'shelf-neck', density: 'dense', mix: 'spruce', job: 'Round the rail yard\'s south-west corner: the north-east wood and the east shelf no longer see each other as they set out', poly: [[474, 128], [488, 128], [488, 172], [514, 172], [514, 198], [474, 204]] },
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
    // cover placed by hand where the two screens (forest zones dorms-screen and shelf-neck) still let a line through
    { id: 'hillside-rocks', name: 'Hillside rocks', x: 134, z: 330, clear: 5.5, what: 'An outcrop at the edge of the spruce over the Dorms: the way down from the field walls passes behind it', pieces: [
      { prefab: 'rock-outcrop-block', x: 134, z: 330, yaw: 35, scale: 1.8 },
      { prefab: 'rock-boulder-small', x: 138.6, z: 333, yaw: 80 },
    ] },
    { id: 'hillside-rocks-west', name: 'Hillside rocks, west', x: 115, z: 337, clear: 6, what: 'The outcrop\'s smaller end, down by the wall', pieces: [
      { prefab: 'rock-outcrop-block', x: 115, z: 337, yaw: 20, scale: 1.7 },
    ] },
    { id: 'yard-ledge', name: 'Yard ledge', x: 494, z: 175, clear: 9.5, what: 'A ledge of the cut rock left standing at the rail yard\'s corner', pieces: [
      { prefab: 'rock-outcrop-block', x: 490, z: 174.5, yaw: 0, scale: 1.8 },
      { prefab: 'rock-outcrop-block', x: 497.8, z: 175, yaw: 8, scale: 1.8 },
    ] },
    { id: 'field-walls', name: 'Old field walls', line: [[64, 312], [100, 306], [138, 318]], line2: [[100, 306], [104, 352]], what: 'Dry stone walls from before the woods grew back: low lines of cover across the lower hillside, with gaps where they\'ve fallen' },
  ],
  // the pool of spawns round the edge, one squad to each (scripts/blackwater-middle-plan.mjs): each looks
  // toward the map's middle; every big place has two within a short run of each other, so none is
  // one squad's own (scripts/loot-heatmap.mjs measures it); `out` its two farthest ways out, one of them always open; `clear` how far trees keep off
  spawns: [
    { id: 'west-wood', x: 72.5, z: 188, clear: 4, out: ['pilot-boat', 'north-gate'] },
    { id: 'field-walls', x: 100.5, z: 309.5, clear: 4, out: ['pilot-boat', 'north-gate'] }, { id: 'south-west-quay', x: 189.25, z: 430.25, clear: 4, out: ['north-gate', 'pilot-boat'] },
    { id: 'north-spruce', x: 251.25, z: 54.25, clear: 4, out: ['pilot-boat', 'cable-jetty'] },
    { id: 'north-east-wood', x: 454.5, z: 64, clear: 4, out: ['cable-jetty', 'pilot-boat'] }, { id: 'east-shelf', x: 538.75, z: 232.75, clear: 4, out: ['cable-jetty', 'north-gate'] },
    { id: 'lock-quay', x: 463, z: 416, out: ['north-gate', 'cable-jetty'] },
  ],
  extract: { id: 'north-gate', name: 'North gate', points: [[300, 2], [314, 2], [314, 14], [300, 14]] },
  labels: [],
  tags: [[60, 140, 'BLUFF +16'], [400, 60, 'SHELF +8'], [150, 160, 'SHELF +8'], [440, 360, 'QUAY +2'], [230, 365, 'QUAY +2'], [40, 330, 'HILLSIDE'], [470, 462, 'SEA'], [366, 320, 'BASIN']],
  crossings: [
    'The jammed bridge between the quays, cars in both lanes.',
    'Round the dock head, by the rail cutting.',
    'The lock at the mouth, over its island: a short open walk, or a longer one behind the outer gates.',
  ],
});
