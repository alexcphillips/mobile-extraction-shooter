// The Blackwater Dorms' plan (scripts/blackwater-dorms-plan.mjs): what each room holds has to fit. The interior
// builder eases small touches apart, so a plan that runs two pieces into each other (a toilet stall into
// a shower) would otherwise come out as odd slots and nooks instead of failing anywhere.
import { describe, expect, it } from 'vitest';
import { BLOCKS, layoutFloor } from '../blackwater-dorms-plan.mjs';

const T = 0.1; // half a wall
const rooms = BLOCKS.flatMap((b) => b.floors.flatMap((f) => layoutFloor(b, f).map((r) => ({ ...r, where: `${b.id} ${f.name} ${r.num || r.name}` }))));
const wallPiece = (t) => /\(wall\)/.test(t.name);

describe('Blackwater Dorms plan', () => {
  it('no two pieces in a room overlap', () => {
    const bad = [];
    for (const r of rooms) {
      const t = (r.things ?? []).filter((x) => !wallPiece(x));
      for (let i = 0; i < t.length; i++)
        for (let j = i + 1; j < t.length; j++) {
          const [a, c] = [t[i].rect, t[j].rect];
          const ox = Math.min(a[2], c[2]) - Math.max(a[0], c[0]);
          const oz = Math.min(a[3], c[3]) - Math.max(a[1], c[1]);
          if (ox > 0.02 && oz > 0.02) bad.push(`${r.where}: ${t[i].name} × ${t[j].name}`);
        }
    }
    expect(bad).toEqual([]);
  });

  it('every piece stands inside its room, off the walls', () => {
    const bad = [];
    for (const r of rooms) {
      const [x0, z0, x1, z1] = r.rect;
      for (const t of r.things ?? []) {
        if (wallPiece(t)) continue;
        const [a, b, c, d] = t.rect;
        // the plan's rects start at the walls' middle line; more than a wall's half into it is a mistake
        if (a < x0 - 0.01 || b < z0 - 0.01 || c > x1 + 0.01 || d > z1 + 0.01) bad.push(`${r.where}: ${t.name} outside the room`);
        else if (a < x0 + T - 0.06 && b < z0 + T - 0.06) bad.push(`${r.where}: ${t.name} in the corner's walls`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('Blackwater Dorms doors', () => {
  // a room's door swings in over a square its own width, and the way in runs past the open leaf:
  // nothing may stand there (the user's note: the pantry's shelving left no way past its open door)
  it("nothing stands in a door's swing or the way past it", () => {
    const bad = [];
    for (const r of rooms) {
      for (const d of r.doors ?? []) {
        if (d.style !== 'door' || !d.inward) continue;
        const [dx0, dz0, dx1, dz1] = d.rect;
        const alongX = dx1 - dx0 > dz1 - dz0;
        const w = alongX ? dx1 - dx0 : dz1 - dz0;
        const reach = w + 0.5;
        const [mx, mz] = [(dx0 + dx1) / 2, (dz0 + dz1) / 2];
        const zone = alongX
          ? [dx0 - 0.1, d.inward[1] > mz ? mz : mz - reach, dx1 + 0.1, d.inward[1] > mz ? mz + reach : mz]
          : [d.inward[0] > mx ? mx : mx - reach, dz0 - 0.1, d.inward[0] > mx ? mx + reach : mx, dz1 + 0.1];
        for (const t of r.things ?? []) {
          if (wallPiece(t)) continue;
          const c = t.rect;
          const ox = Math.min(zone[2], c[2]) - Math.max(zone[0], c[0]);
          const oz = Math.min(zone[3], c[3]) - Math.max(zone[1], c[1]);
          if (ox > 0.02 && oz > 0.02) bad.push(`${r.where}: ${t.name} in its door's way`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('Blackwater Dorms washrooms', () => {
  // a stall's or shower's door opens onto the floor in front of it: nothing may stand there
  it("nothing stands across a stall's or a shower's door", () => {
    const bad = [];
    for (const r of rooms.filter((x) => x.kind === 'washroom' || x.kind === 'bath')) {
      const t = r.things ?? [];
      const [x0, z0, x1, z1] = r.rect;
      for (const a of t.filter((x) => x.name === 'stall' || x.name === 'shower' || x.name === 'shower stall')) {
        const [ax0, az0, ax1, az1] = a.rect;
        // its open side: the side away from the nearest wall
        const gaps = [ax0 - x0, az0 - z0, x1 - ax1, z1 - az1];
        const back = gaps.indexOf(Math.min(...gaps));
        const front = [
          [ax1, az0, ax1 + 0.6, az1],
          [ax0, az1, ax1, az1 + 0.6],
          [ax0 - 0.6, az0, ax0, az1],
          [ax0, az0 - 0.6, ax1, az0],
        ][back];
        for (const b of t) {
          if (b === a) continue;
          const [bx0, bz0, bx1, bz1] = b.rect;
          if (Math.min(front[2], bx1) - Math.max(front[0], bx0) > 0.05 && Math.min(front[3], bz1) - Math.max(front[1], bz0) > 0.05)
            bad.push(`${r.where}: ${b.name} across a ${a.name}'s door`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('Blackwater Dorms upstairs halls', () => {
  it("what's been dragged into a hall leaves a way past, clear of every door that opens and the stair", () => {
    const bad = [];
    for (const b of BLOCKS)
      for (const f of b.floors)
        for (const t of f.hall ?? []) {
          const [x0, z0, x1, z1] = t.rect;
          const h = f.halls.find((q) => q[0] <= x0 && q[2] >= x1 && q[1] <= z0 && q[3] >= z1);
          if (!h || h[3] - h[1] - 2 * T - (z1 - z0) < 0.99) bad.push(`${b.id} ${f.name}: no way past the ${t.name}`);
          for (const r of layoutFloor(b, f))
            for (const d of r.closed ? [] : r.doors) {
              if (d.style === 'boarded') continue;
              const [a, c, e, g] = d.rect;
              // the lounge's wide side is no door: only its edge matters, and a piece may stand across from it
              if (e - a > 3.7 || c > h[3] + 0.3 || g < h[1] - 0.3) continue;
              if (a < x1 + 0.6 && e > x0 - 0.6) bad.push(`${b.id} ${f.name}: the ${t.name} by ${r.num || r.name}`);
            }
        }
    expect(bad).toEqual([]);
  });
});
