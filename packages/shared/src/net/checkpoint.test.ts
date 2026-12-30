import { describe, expect, it } from 'vitest';
import { CHECKPOINT_FIXTURES } from './checkpoint-fixtures';
import {
  SCENARIO_CONTENT,
  SCENARIO_MAP,
  SCENARIO_NAV,
  SCENARIO_PLAYERS,
  scenarioCheckpoint,
  scenarioInput,
} from './checkpoint-scenario';
import { CHECKPOINT_VERSION, RaidLoop, loadCheckpoint } from './raid-loop';

/*
 * A deploy carries every running raid on from its checkpoint on the new code (C29). Each
 * format version's checkpoint is kept as a fixture; every one must still load, resume and
 * play. A change to what a checkpoint holds raises CHECKPOINT_VERSION with a step from the
 * old shape, and scripts/checkpoint-fixture.mjs saves the new version's fixture.
 */

const versions = Object.keys(CHECKPOINT_FIXTURES)
  .map(Number)
  .sort((a, b) => a - b);

describe('raid checkpoints', () => {
  it("has a fixture of this code's version", () => {
    // Raised CHECKPOINT_VERSION? Run: node scripts/checkpoint-fixture.mjs
    expect(versions).toContain(CHECKPOINT_VERSION);
  });

  it.each(versions)('resumes a version %i checkpoint and plays on', (v) => {
    const saved = loadCheckpoint(JSON.parse(CHECKPOINT_FIXTURES[v]!));
    expect(saved.v).toBe(CHECKPOINT_VERSION);
    const r = RaidLoop.restore(SCENARIO_CONTENT, SCENARIO_MAP, SCENARIO_NAV, saved);
    const from = r.sim.tick;
    const ids = new Map<string, number>();
    for (const p of SCENARIO_PLAYERS) ids.set(p, r.connection(p, true)!.you);
    const at = (p: string) => r.sim.entities.find((e) => e.id === ids.get(p))!;
    const was = { x: at('a').x, z: at('a').z };
    for (let i = 1; i <= 300; i++) {
      for (const p of SCENARIO_PLAYERS) r.receive(p, { t: 'input', i: [scenarioInput(1000 + i)] });
      const out = r.tick();
      expect(out.size).toBe(SCENARIO_PLAYERS.length);
    }
    expect(r.sim.tick).toBe(from + 300);
    // Their inputs still move them, their guns still hold a round that's named, and
    // nothing in the state has gone to NaN (JSON writes that as null).
    expect(Math.hypot(at('a').x - was.x, at('a').z - was.z)).toBeGreaterThan(1);
    for (const p of SCENARIO_PLAYERS) {
      expect(at(p).gear).not.toHaveProperty('knife');
      const gun = at(p).gear.primary1!;
      expect(gun.item).toBe('rifle');
      if ((gun.mag ?? 0) > 0) expect(gun.loaded).toBe('round');
      for (const n of [at(p).x, at(p).y, at(p).z, at(p).yaw]) expect(Number.isFinite(n)).toBe(true);
    }
    // And it saves again as this version.
    expect(loadCheckpoint(JSON.parse(JSON.stringify(r.checkpoint()))).v).toBe(CHECKPOINT_VERSION);
  });

  it("saves the scenario as this code's version", () => {
    expect((JSON.parse(scenarioCheckpoint()) as { v: number }).v).toBe(CHECKPOINT_VERSION);
  });

  it.each(versions)('knows the parties of a version %i checkpoint', (v) => {
    const { sim, seats } = loadCheckpoint(JSON.parse(CHECKPOINT_FIXTURES[v]!));
    expect(seats.map((s) => sim.raid!.sides![s.id!])).toEqual([...SCENARIO_PLAYERS]);
  });

  it('takes visors out of a raid saved while they were items', () => {
    const old = JSON.parse(CHECKPOINT_FIXTURES[7]!) as {
      sim: { entities: { gear: Record<string, unknown> }[]; ground: unknown[] };
    };
    const visor = { item: 'heavy-visor', count: 1, durability: 35 };
    old.sim.entities[0]!.gear.helmet = {
      item: 'heavy-helmet',
      count: 1,
      durability: 30,
      fitted: visor,
    };
    old.sim.ground.push({ id: 9999, item: visor, x: 0, y: 0, z: 0, yaw: 0 });
    const { sim } = loadCheckpoint(old);
    expect(JSON.stringify(sim)).not.toContain('heavy-visor');
    // Half left is still half of what it has now.
    expect(sim.entities[0]!.gear.helmet).toEqual({
      item: 'heavy-helmet',
      count: 1,
      durability: 33,
    });
  });

  it("refuses what isn't a checkpoint, one from newer code, and one with no version", () => {
    const good = JSON.parse(CHECKPOINT_FIXTURES[CHECKPOINT_VERSION]!) as Record<string, unknown>;
    expect(() => loadCheckpoint(null)).toThrow();
    expect(() => loadCheckpoint('{}')).toThrow();
    expect(() => loadCheckpoint({ ...good, v: CHECKPOINT_VERSION + 1 })).toThrow(/newer/);
    expect(() => loadCheckpoint({ ...good, v: undefined })).toThrow(/version/);
    expect(() => loadCheckpoint({ ...good, v: 0 })).toThrow(/version/);
    expect(() => loadCheckpoint({ ...good, sim: null })).toThrow(/sim/);
    expect(() => loadCheckpoint({ v: CHECKPOINT_VERSION })).toThrow(/sim/);
  });
});
