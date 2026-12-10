// A party raid over a bad connection, headless (docs/coop.md, C6): a real host and guest on
// Port, joined by a pretend link with lag, jitter and stalls.
import {
  CollisionWorld,
  createRng,
  createState,
  equipLoadout,
  fillLootContainers,
  NavGrid,
  nextFloat,
  openExtractions,
  placeLootContainers,
  Rewind,
  rollLootSpawns,
  spawnCharacter,
  startEnemies,
  startRaid,
  step,
  type Character,
  type PlayerInput,
  type SimState,
} from '@mes/shared';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  loadEnemies,
  loadItems,
  loadLootContainers,
  loadLootTables,
  loadMap,
  loadRaid,
} from '../content';
import type { PeerLink } from '../net/peer';
import type { CoopGuest as CoopGuestLink } from './coop';

/** One end of a pretend link: in order, like the real one, so a late message holds the rest. */
class FakeLink {
  other!: FakeLink;
  open = true;
  buffered = 0;
  onClose = (): void => {};
  /** Set once connected: what a message sent now is delayed by (ms). */
  delay: (() => number) | null = null;
  private fn: ((d: string) => void) | null = null;
  private inbox: { at: number; d: string }[] = [];
  private last = 0;
  listen(fn: (d: string) => void): void {
    this.fn = fn;
    this.pump(0);
  }
  send(d: string): void {
    const o = this.other;
    const at = this.delay ? Math.max(this.last, clock + this.delay()) : 0;
    this.last = at;
    o.inbox.push({ at, d });
    if (!this.delay) o.pump(0);
  }
  pump(now: number): void {
    while (this.fn && this.inbox.length && this.inbox[0]!.at <= now) this.fn(this.inbox.shift()!.d);
  }
  close(): void {
    this.open = false;
  }
}

let clock = 0;
let links: FakeLink[] = [];

vi.mock('../net/coop-link', () => ({
  callGuests: () => Promise.resolve(new Map([['g', links[0] as unknown as PeerLink]])),
  answerHost: () => Promise.resolve(links[1] as unknown as PeerLink),
}));
const { CoopGuest, CoopHost } = await import('./coop');

const TICK = 1000 / 30;
const items = loadItems();
const raid = loadRaid('port');
const map = loadMap(raid.map);
let nav: NavGrid;
let hostWorld: CollisionWorld;
let guestWorld: CollisionWorld;
beforeAll(() => {
  hostWorld = new CollisionWorld(map.world);
  guestWorld = new CollisionWorld(map.world);
  nav = new NavGrid(hostWorld);
}, 60_000);

const idle = (): PlayerInput => ({
  moveX: 0,
  moveY: 0,
  yaw: 0,
  pitch: 0,
  sprint: false,
  crouch: false,
  jump: false,
  fire: false,
  aim: false,
  reload: false,
});

interface Net {
  oneWay: number;
  jitter: number;
  stallEvery: number;
  stall: number;
}

/** Plays `seconds` of raid with the guest driven by `drive`. */
async function play(
  net: Net,
  seconds: number,
  drive: (input: PlayerInput, t: number, me: Character, sim: SimState) => void,
  each?: (
    t: number,
    g: { sim: SimState; me: Character; guest: CoopGuestLink },
    h: { sim: SimState; me: Character },
  ) => void,
  setUp?: (
    sim: SimState,
    guest: Character,
    spawn: { x: number; y: number; z: number; yaw: number },
  ) => void,
  enemies = true,
) {
  clock = 0;
  const a = new FakeLink();
  const b = new FakeLink();
  a.other = b;
  b.other = a;
  links = [a, b];
  const { types, loadouts } = loadEnemies();
  const tables = loadLootTables();
  // The shooting test fires too few shots to pass on every seed: spread alone can fail it.
  const sim = createState(2);
  const spawn = map.markers.find((m) => m.type === 'playerSpawn')!;
  const yaw = spawn.type === 'playerSpawn' ? spawn.yaw : 0;
  const player = spawnCharacter(
    sim,
    hostWorld,
    spawn.x,
    spawn.z,
    yaw,
    (spawn as { y: number }).y + 0.5,
  );
  const kinds = loadLootContainers();
  placeLootContainers(sim, map, kinds);
  fillLootContainers(sim, map, items, tables, kinds);
  rollLootSpawns(sim, map, items, tables);
  startRaid(sim, map, 1800);
  openExtractions(sim, player, spawn as never);
  if (enemies)
    startEnemies(sim, hostWorld, map, items, {
      types,
      loadouts,
      tables,
      patrols: new Map(map.patrols.map((p) => [p.id, p])),
    });
  const say = () => {};
  const host = await CoopHost.connect(
    { role: 'host', session: 's', name: 'h', guests: [{ id: 'g', name: 'g' }] },
    say,
  );
  const joining = CoopGuest.connect(
    { role: 'guest', session: 's', name: 'g', host: { id: 'h', name: 'h' } },
    'g',
    structuredClone(player.gear),
    {} as never,
    say,
  );
  let theirs!: Character;
  const admitting = host.admit(
    () => {
      theirs = spawnCharacter(sim, hostWorld, player.x + 0.9, player.z, yaw, player.y + 0.5);
      equipLoadout(theirs, items, [...loadouts.values()][0]!, sim.rng);
      setUp?.(sim, theirs, spawn as never);
      return theirs;
    },
    { spawn: spawn.id, host: player, name: 'h' },
    sim,
  );
  const { guest, welcome } = await joining;
  const copy = welcome.state;
  guest.start();
  await admitting;
  const me = copy.entities.find((e) => e.id === welcome.you)!;
  const rng = createRng(3);
  let stalled = 0;
  const delay = (): number => {
    if (net.stallEvery && clock > stalled + net.stallEvery) stalled = clock;
    const s = clock < stalled + net.stall && stalled ? stalled + net.stall - clock : 0;
    return net.oneWay + nextFloat(rng) * net.jitter + s;
  };
  a.delay = b.delay = delay;
  const rewind = new Rewind();
  // Each end ticks from its own frames, out of step with the other.
  let hostAcc = 0;
  let guestAcc = 11;
  const stats = { maxEase: 0 };
  let t = 0;
  for (; clock < seconds * 1000; clock += 1000 / 60) {
    a.pump(clock);
    b.pump(clock);
    hostAcc += 1000 / 60;
    guestAcc += 1000 / 60;
    while (hostAcc >= TICK) {
      hostAcc -= TICK;
      const inputs: Record<number, PlayerInput> = { [player.id]: idle() };
      host.fillInputs(inputs, () => {});
      if (targetOf) {
        const { c, guest: g } = targetOf;
        inputs[c.id] = { ...idle(), moveX: Math.sin(sim.tick / 20) > 0 ? 1 : -1, yaw: g.yaw };
        if (!targetOf.seen && inputs[g.id]) delete inputs[g.id]!.seen;
      }
      step(sim, hostWorld, items, inputs, nav, rewind);
      if (targetOf)
        for (const e of sim.events)
          if (e.type === 'shot' && e.by === targetOf.guest.id && e.pellet === 0)
            targetOf.on(e.target === targetOf.c.id);
      rewind.record(sim);
      host.afterTick(sim);
    }
    while (guestAcc >= TICK) {
      guestAcc -= TICK;
      const input = idle();
      drive(input, t, me, copy);
      guest.tick(copy, me, input, guestWorld, items);
      const e = Math.hypot(guest.ease.x, guest.ease.y, guest.ease.z);
      stats.maxEase = Math.max(stats.maxEase, e);
      each?.(t, { sim: copy, me, guest }, { sim, me: theirs });
      t++;
    }
  }
  return stats;
}

let targetOf: { c: Character; guest: Character; seen: boolean; on: (hit: boolean) => void } | null =
  null;
const NETS: Record<string, Net> = {
  wifi: { oneWay: 15, jitter: 10, stallEvery: 0, stall: 0 },
  '4g': { oneWay: 45, jitter: 40, stallEvery: 4000, stall: 200 },
};

/** Runs about: turning, sprinting, jumping, crouching. */
const run = (i: PlayerInput, t: number): void => {
  i.yaw = Math.sin(t / 40) * 2;
  i.moveY = t % 90 < 75 ? 1 : 0;
  i.moveX = Math.sin(t / 25) * 0.5;
  i.sprint = t % 120 < 60;
  i.jump = t % 50 === 0;
  i.crouch = t % 200 > 170;
};

describe('a party raid over a bad connection', () => {
  for (const [name, net] of Object.entries(NETS)) {
    it(`moves you smoothly (${name})`, async () => {
      const steps: number[] = [];
      let last: { x: number; z: number } | null = null;
      let froze = 0;
      let jumped = 0;
      const prev = new Map<number, { x: number; z: number }>();
      let moving = 0;
      const r = await play(net, 20, run, (t, g) => {
        // You, as drawn.
        const x = g.me.x + g.guest.ease.x;
        const z = g.me.z + g.guest.ease.z;
        if (last && t > 30) steps.push(Math.hypot(x - last.x, z - last.z));
        last = { x, z };
        for (const c of g.sim.entities) {
          if (c === g.me || c.health.dead) continue;
          const p = prev.get(c.id);
          if (p && t > 30) {
            const d = Math.hypot(c.x - p.x, c.z - p.z);
            if (Math.hypot(c.vx, c.vz) > 1.5) {
              moving++;
              if (d < 0.005) froze++;
              if (d > (Math.hypot(c.vx, c.vz) / 30) * 1.6) jumped++;
            }
          }
          prev.set(c.id, { x: c.x, z: c.z });
        }
      });
      expect(moving).toBeGreaterThan(500);
      // Never further out than it can ease in unseen, and not at all on good Wi-Fi.
      expect(r.maxEase).toBeLessThan(name === 'wifi' ? 0.02 : 0.5);
      // No faster than a sprint: nothing jumps.
      expect(Math.max(...steps)).toBeLessThan(0.3);
      expect(froze / moving).toBeLessThan(name === 'wifi' ? 0.002 : 0.03);
      expect(jumped / moving).toBeLessThan(name === 'wifi' ? 0.002 : 0.03);
    }, 60_000);
  }
});

describe('a guest shooting over a bad connection', () => {
  // A bystander walks across in front of the guest, who keeps the gun on where it's drawn.
  for (const seen of [true, false]) {
    it(`hits what it aims at${seen ? '' : ' (not without Rewind)'}`, async () => {
      let hits = 0;
      let shots = 0;
      let drawn = 0;
      let target = 0;
      await play(
        NETS['4g']!,
        12,
        (i, t, me, sim) => {
          const c = sim.entities.find((e) => e.id === target);
          if (!c) return;
          const dx = c.x - me.x;
          const dz = c.z - me.z;
          const eye = me.y + me.height - 0.15;
          i.yaw = Math.atan2(-dx, -dz) - me.recoilYaw - (me.swayYaw ?? 0);
          i.pitch =
            Math.atan2(c.y + 1.15 - eye, Math.hypot(dx, dz)) - me.recoilPitch - (me.swayPitch ?? 0);
          i.aim = true;
          i.fire = t > 60 && t % 15 === 0;
          i.reload = t % 90 === 80;
        },
        (_t, g) => {
          for (const e of g.sim.events)
            if (e.type === 'shot' && e.by === g.me.id && e.pellet === 0) drawn++;
        },
        (sim, guest, spawn) => {
          const c = spawnCharacter(sim, hostWorld, spawn.x, spawn.z, 0, spawn.y + 0.5);
          c.admin = {
            infiniteHealth: true,
            infiniteAmmo: false,
            peaceful: true,
            infiniteConsumables: false,
          };
          guest.admin = { ...c.admin, infiniteAmmo: true };
          target = c.id;
          targetOf = {
            c,
            guest,
            seen,
            on: (hit) => {
              shots++;
              if (hit) hits++;
            },
          };
        },
        false,
      );
      targetOf = null;
      expect(shots).toBeGreaterThan(10);
      // Each drawn once, by the guest: one may still be on its way to the host.
      expect(Math.abs(drawn - shots)).toBeLessThanOrEqual(1);
      if (seen) expect(hits / shots).toBeGreaterThan(0.85);
      else expect(hits / shots).toBeLessThan(0.5);
    }, 60_000);
  }
});
