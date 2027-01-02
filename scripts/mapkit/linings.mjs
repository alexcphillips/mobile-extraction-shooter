// Each room's own paint on the walls round it: `roomWalls` gives a wall one color through, so a wall
// with the street or another shop behind it shows that side's color indoors. A lining is a drawn skin on
// the room's side, cut round every opening. Used by Downtown's headquarters and small places.
//
//   linings({ walls, rooms, paint, bare })   `walls` roomWalls' nodes (0.2 m thick), `rooms` the { r, yb, yt } they
//                                      were made from, `paint(room)` its color, or nothing to leave it bare
//
// `bare(wall)` names walls already the room's own color, which need no lining, except where one carries on
// in line from a lined wall: there the lining's edge would stand out of it as a ridge (the user's notes,
// 2027-01-02), so that wall is lined too.
//
// The strip over an opening (and under a window) laps the panels beside it: the generator pulls a panel's
// end 2 mm back off the jamb it's flush with (coplanar-faces.mjs), and strips that only met it left a slit
// up the wall over every doorway (the user's notes, 2027-01-02). Same plane, same color: the lap can't show.
import { drawn } from './nodes.mjs';

const LAP = 0.006;

/** A wall's line and its stretch along it: [turned, line, from, to, foot, head]. */
const run = (w) => { const [c, m] = w.yaw ? [w.pos[0], w.pos[2]] : [w.pos[2], w.pos[0]]; return [!!w.yaw, c, m - w.size[0] / 2, m + w.size[0] / 2, w.pos[1], w.pos[1] + w.size[1]]; };
const carriesOn = (a, b) => { const [p, q] = [run(a), run(b)]; return p[0] === q[0] && Math.abs(p[1] - q[1]) < 0.01 && Math.min(Math.abs(p[3] - q[2]), Math.abs(q[3] - p[2])) < 0.25 && Math.min(p[5], q[5]) - Math.max(p[4], q[4]) > 0.1; };

export function linings({ walls, rooms, paint, bare = () => false }) {
  const out = [];
  const all = walls.filter((n) => n.type === 'wall');
  let lined = all.filter((w) => !bare(w)), rest = all.filter(bare);
  for (let more = true; more; ) {
    const next = rest.filter((w) => lined.some((l) => carriesOn(l, w)));
    more = next.length > 0;
    lined = [...lined, ...next]; rest = rest.filter((w) => !next.includes(w));
  }
  for (const w of lined) {
    const x = !w.yaw, [mid, c] = x ? [w.pos[0], w.pos[2]] : [w.pos[2], w.pos[0]], y = w.pos[1], h = w.size[1];
    const [from, to] = [mid - w.size[0] / 2, mid + w.size[0] / 2];
    const holes = w.openings.map((o) => { const m = x ? mid + o.along : mid - o.along; return [m - o.width / 2, m + o.width / 2, y + o.bottom, y + o.top]; });
    const stops = [...new Set([from, to, ...rooms.flatMap(({ r }) => (x ? [r[0], r[2]] : [r[1], r[3]])), ...holes.flatMap((o) => [o[0], o[1]])])].filter((t) => t >= from && t <= to).sort((p, q) => p - q);
    for (const s of [-1, 1])
      for (let i = 1; i < stops.length; i++) {
        const [a, b] = [stops[i - 1], stops[i]], t = (a + b) / 2;
        const room = rooms.find(({ r, yb, yt }) => { const [p, q] = x ? [t, c + s * 0.3] : [c + s * 0.3, t]; return p > r[0] && p < r[2] && q > r[1] && q < r[3] && y + 0.1 > yb && y < yt; });
        const color = room && paint(room);
        if (!color || b - a < 0.05) continue;
        const o = holes.find((q) => t > q[0] && t < q[1]);
        for (const [lo, hi] of o ? [[y, o[2]], [o[3], Math.min(y + h, room.yt)]] : [[y, Math.min(y + h, room.yt)]])
          if (hi - lo > 0.03) { const [n0, n1] = s > 0 ? [c + 0.1, c + 0.115] : [c - 0.115, c - 0.1]; const [p, q] = o ? [Math.max(from, a - LAP), Math.min(to, b + LAP)] : [a, b]; out.push(x ? drawn(p, n0, q, n1, lo, hi, color) : drawn(n0, p, n1, q, lo, hi, color)); }
      }
  }
  return out;
}
