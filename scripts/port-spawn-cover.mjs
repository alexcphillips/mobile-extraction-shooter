// The cover at each of the Port's player spawns, and what breaks the lines between spawns,
// used by gen-port.mjs: map meters, placed by hand (the user's call, 2026-12-09: it was a
// sealed container dropped in front of each by rule, which read as random). Each spawn's is
// what belongs at its place, between it and the way in, with a way round both ends.
//
// After moving any, or a spawn, check that no two spawns see each other at eye height
// (docs/features/maps/port.md → Enemies).
import { prefab } from './mapkit/nodes.mjs';

/** Rocks sink a little into the ground. */
const SINK = { 'rock-large': -0.25, rock: -0.15 };

export function spawnCover() {
  const out = [];
  const put = (id, name, x, z, yaw = 0, y = 0) =>
    out.push(
      prefab(name, x, z, { id: `spawn-${id}`, ...(yaw ? { yaw } : {}) }, y + (SINK[name] ?? 0)),
    );

  // Substation north: the wood's edge, rocks and a pine between it and the gate.
  put('sub-rock-1', 'rock-large', 21.6, 12.2, 60);
  put('sub-rock-2', 'rock-large', 25.4, 8.6, 115);
  put('sub-pine', 'pine-tree', 23.0, 15.6, 40);

  // Radio hut west: the cable works' drums, rolled up short of the trench.
  put('radio-drum-1', 'cable-drum', 144.4, 19.8, 20);
  put('radio-drum-2', 'cable-drum', 146.3, 18.6, 45);
  put('radio-drum-3', 'cable-drum', 145.2, 21.8, 100);
  put('radio-drum-4', 'cable-drum', 148.0, 17.0, 70);

  // Container yard north: a load being shifted off the parked truck, its forklift left.
  put('yard-pallets-1', 'pallet-stack-double', 351.0, 21.6, 10);
  put('yard-pallets-2', 'pallet-stack-double', 352.7, 22.1, -5);
  put('yard-pallets-3', 'pallet-stack-double', 354.4, 21.9, 4);
  put('yard-forklift', 'forklift', 356.8, 23.2, -70);

  // East road: a boat waiting to go in at the marina, on its trailer.
  put('east-boat', 'boat-on-trailer', 587.1, 240, 172);

  // South pier: stores for the ferry, stacked at the apron's corner.
  put('pier-stack-1', 'pallet-stack-double', 291.2, 361.6, 8);
  put('pier-stack-2', 'pallet-stack-double', 293.0, 361.9, -6);
  put('pier-rope', 'rope-coil-pallet', 289.4, 361.6, 15);

  // Trawler east: the Coast Guard helipad's fuel tank, sandbagged.
  put('pad-tank', 'oil-tank-horizontal', 91.6, 313.0, 25);
  put('pad-bags-1', 'sandbag-wall', 88.2, 311.4, 35);
  put('pad-bags-2', 'sandbag-wall', 92.6, 317.0, 60);

  // Building site west: rocks and trees on the road's verge.
  put('site-rock-1', 'rock-large', 47.4, 151.4, 75);
  put('site-rock-2', 'rock-large', 46.6, 139.6, 100);
  put('site-tree', 'broadleaf-tree', 46.2, 155.4, 30);

  // Between the Substation's spawn and the radio hut's: timber from clearing the strip along
  // the palisade, stacked across it.
  put('strip-logs-1', 'lumber-stack-tall', 79.5, 8.0, 88);
  put('strip-logs-2', 'lumber-stack-tall', 80.2, 13.4, 94);
  put('strip-rock', 'rock-large', 83.4, 10.4, 20);
  put('strip-pine', 'pine-tree', 76.6, 10.8, 15);

  // Between the trawler's spawn and the building site's: sleepers for the sidings, by the
  // Maintenance Facility's apron.
  put('apron-sleepers-1', 'lumber-stack-tall', 63.9, 232.2, 12);
  put('apron-sleepers-2', 'lumber-stack-tall', 69.1, 230.9, 14);
  return out;
}
