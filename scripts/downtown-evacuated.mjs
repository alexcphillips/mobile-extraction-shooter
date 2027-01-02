// Downtown as a few weeks without people leave it (docs/features/maps/downtown.md → Evacuated): which
// street pieces stand in their neglected form, where leaves lie, and the power off everywhere a
// generator doesn't run. scripts/gen-downtown.mjs calls it, so a lamp added to any builder goes dark by itself.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { prefab, r2 } from './mapkit/nodes.mjs';

/** Groups with their own generator: these stay lit. */
const LIT = new Set(['Voltex inside', 'Bank inside', 'Construction site']);

// ---------------------------------------------------------------- pieces in their neglected form

const seen = {};
/** The prefab to stand where `name` would: every third umbrella has blown down, every fifth awning lost an arm. */
export function left(name) {
  const k = (seen[name] = (seen[name] ?? 0) + 1);
  if (name === 'umbrella-table') return k % 3 === 2 ? 'umbrella-table-blown' : 'umbrella-table-closed';
  if (name === 'shop-awning') return k % 5 === 3 ? 'shop-awning-broken' : name;
  if (name === 'hedge-run') return 'hedge-run-overgrown';
  return name;
}

const gap = ([x, z], [a, b], [c, d]) => {
  const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)));
  return Math.hypot(x - a - t * (c - a), z - b - t * (d - b));
};
/** Leaves in the gutter under the street trees: thick by the trunk, thin further off, none on a crossing. */
export function curbLeaves({ blocks, crossings, trees, m, curb }) {
  const out = [];
  for (const [id, px] of Object.entries(blocks)) {
    const pts = px.map(m);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      for (let s = 2.2; s < len - 2; s += 4.1) {
        const [x, z] = [a[0] + ux * s, a[1] + uz * s];
        const near = Math.min(...trees.map(([p, q]) => Math.hypot(p - x, q - z)));
        if (near > 8.5 || !curb(id, x + uz, z - ux) || crossings.some(([p, q]) => gap([x, z], p, q) < 3.6)) continue;
        out.push(prefab(near < 5.5 ? 'leaf-drift' : 'leaf-drift-thin', x + uz * 0.03, z - ux * 0.03, { id: `leaves-${id}-${i + 1}-${out.length + 1}`, yaw: r2((Math.atan2(-uz, ux) * 180) / Math.PI + 180) }));
      }
    });
  }
  return out;
}

// ---------------------------------------------------------------- the power

/** Lamps, tubes and bulbs by the color they burn, and what each is switched off. */
const BULBS = { '#f3ecd6': '#8d8f8b', '#e6b765': '#7c7466' };
const GLASS = '#8b877b'; // a lamp's glass, unlit
const SCREEN = '#1f2528';
const COLD = '#2b2826'; // a fire out
/** Color names that mean light, whatever the prefab; `screen` only where the prefab draws it on. */
const LIGHT = /^(glow|glow-b|led|led-a|led-b|led-c|lit|bulb|bulb-pink|ember|fire|screen|screen-b|warm)$/;
/** Names that are paint elsewhere, and light in these. */
const ALSO = { 'street-lamp': ['lamp'], 'conservation-easel': ['lamp'], 'drying-rack': ['lamp'], 'ops-table': ['lamp'], 'radio-mast': ['lamp'], 'metal-detector-arch': ['lamp'], 'vending-machine': ['light'] };
/** Colored glass stays its color with no light behind it. */
const OWN = { 'traffic-signal': { red: '#4f2322', amber: '#54421f', green: '#1f4030' }, 'string-lights': { warm: '#9c8a63', red: '#7a4038', green: '#54694a', blue: '#426474' } };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const own = {};
const colorsOf = (id) => (own[id] ??= JSON.parse(readFileSync(resolve(import.meta.dirname, `../content/prefabs/${id}.json`), 'utf8')).colors ?? {});
function off(id) {
  if (OWN[id]) return OWN[id];
  const out = {};
  for (const [key, color] of Object.entries(colorsOf(id))) {
    if (!LIGHT.test(key) && !ALSO[id]?.includes(key)) continue;
    const [r, , b] = rgb(color), top = Math.max(...rgb(color));
    if (top < 110) continue; // drawn off already
    out[key] = /ember|fire/.test(key) ? COLD : /screen|led/.test(key) || b > r ? SCREEN : GLASS;
  }
  return out;
}
/** The map's groups with every lamp, screen and fire out but where a generator runs. */
export function powerOff(groups) {
  const dark = (n) => {
    if (n.nodes) return { ...n, nodes: n.nodes.map(dark) };
    if (n.type === 'prefab') { const c = off(n.prefab); return Object.keys(c).length ? { ...n, colors: { ...n.colors, ...c } } : n; }
    return BULBS[n.color] && n.collide === false ? { ...n, color: BULBS[n.color] } : n;
  };
  return groups.map((g) => (LIT.has(g.name) ? g : dark(g)));
}
