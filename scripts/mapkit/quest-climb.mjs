// The rules quests are judged by (docs/reference/quest-plan.md): how many raids each takes,
// and the shape of each vendor's set. Pure: scripts/quest-climb.mjs feeds it the real maps
// and content, quest-climb.test.mjs made-up ones.

/**
 * What one raid gives a player who plays it out (four minutes or more). `measured` values
 * come from real raids on the live map (quest-climb.mjs --measure prints them again);
 * `assumed` ones are a judgment, for things real raids don't show yet.
 */
export const RAID = {
  // measured
  survive: 0.7,
  searched: 15,
  kills: { scav: 1.9, pmc: 0.83 },
  headshots: 0.56,
  xp: 420,
  /** Money a raid brings, those lost counted as nothing. */
  income: 50_000,
  // assumed
  /** Killing a boss (or a ship's crewman) in a raid that goes for one. */
  bossKills: 0.3,
  /** Of the kills, those past `m` meters halve every so many (none measured past 60 m). */
  rangeHalves: 20,
  /** The share of kills made with the gun, scope, place or state a quest names. */
  withGun: 0.7,
  withParts: 0.7,
  withScope: 0.5,
  inZone: 0.4,
  wearing: 0.9,
  inState: 0.2,
  /** Getting to a named place in a raid, and how many of them one raid takes in. */
  reach: 0.7,
  places: 2,
  /** One named exit being among those a spawn opens. */
  namedExit: 0.5,
  /** The most places a player after one item searches in a raid. */
  hunts: 3,
  /** How much of its income a player spares for quests: the rest is kit. */
  spare: 0.5,
  /** How many quests a raid moves on at once. */
  together: 2,
};

/** Quests kept over their band on purpose, each with why. */
export const LONG_ON_PURPOSE = {
  'walk-it-off': "the user's call: a broken limb at the exit is guessed, not measured",
  'shiny-stock': "the user's call: one smartphone, found while doing other quests",
};

/**
 * The highest vendor level the quests in the game must open with quests to spare. The rep is
 * set for four maps (the user's call), so the later levels open as maps bring their quests:
 * raise this as they do (docs/roadmap.md, Quests).
 */
export const LEVELS_OPEN = 2;

/** How many quests a player can leave undone and still reach vendor levels II, III and IV. */
export const SPARE = [1, 2, 3];

/** The most quests ever open at once, over every vendor (the user's call). */
export const MOST_OPEN = 4;

/** The bands: up to which PMC level, and the fewest and most raids a quest there takes. */
export const BANDS = [
  { to: 3, raids: [1, 2] },
  { to: 7, raids: [2, 4] },
  { to: Infinity, raids: [4, 8] },
];
export const bandOf = (level) => BANDS.findIndex((b) => level <= b.to);

/**
 * How many of an item one played-out raid finds, for a player who goes for it: they search
 * RAID.searched containers, in the few places that hold the most of it for the searching.
 * `places`: [{ containers, spots, items }], what each holds a raid on average.
 */
export function huntFinds(places, R = RAID) {
  const got = places
    .filter((p) => p.items > 0)
    .map((p) => {
      const cost = Math.max(1, p.containers + p.spots / 4);
      return { cost, rate: p.items / cost };
    });
  const worth = (p) => p.rate * Math.min(p.cost, R.searched);
  let left = R.searched;
  let n = 0;
  for (const p of got.sort((a, b) => worth(b) - worth(a)).slice(0, R.hunts)) {
    const c = Math.min(left, p.cost);
    n += c * p.rate;
    left -= c;
  }
  return n;
}

/** The chance of `n` or more in a raid that averages `mean` (Poisson). */
export function chanceOf(n, mean) {
  let p = Math.exp(-mean);
  let below = 0;
  for (let i = 0; i < n; i++) {
    below += p;
    p *= mean / (i + 1);
  }
  return Math.max(0, 1 - below);
}

/** The share of kills, uses or exits that meet an objective's conditions. */
function conditionShare(c, R) {
  if (!c) return 1;
  let s = 1;
  if (c.zone) s *= R.inZone;
  if (c.weapons) s *= R.withGun;
  if (c.attachments) s *= R.withParts;
  if (c.zoom !== undefined) s *= R.withScope;
  if (c.distance?.min) s *= 0.5 ** (c.distance.min / R.rangeHalves);
  if (c.distance?.max !== undefined) s *= 1 - 0.5 ** (c.distance.max / R.rangeHalves);
  if (c.hit) s *= c.hit.includes('head') ? R.headshots : 1 - R.headshots;
  if (c.wearing || c.armorLevel !== undefined) s *= R.wearing;
  if (c.status) s *= R.inState;
  return s;
}

/**
 * The raids a quest takes one player, as { raids, keyRaids, keys, notes }. `keyRaids` is the
 * finding of a key no earlier quest gave, kept apart: a quest may ask for that on purpose
 * (the user's call). `world`:
 *   finds(item)     how many a raid finds (huntFinds on the map with the most of it)
 *   sold(item)      its price at a vendor for cash from the start, or undefined
 *   price(item)     what buying one costs
 *   keyFor(marker)  the key of the locked door it's behind, or undefined
 *   given(quest)    the keys the quests before it gave, a Set
 *   faction(target) a target's faction (an enemy type id or a faction)
 */
export function questRaids(q, world, R = RAID) {
  const notes = [];
  const keys = new Set();
  const steps = new Map();
  for (const o of q.objectives) {
    const n = o.step ?? 1;
    if (!steps.has(n)) steps.set(n, []);
    steps.get(n).push(o);
  }
  const money = (n) => n / (R.income * R.spare);
  let raids = 0;
  for (const os of steps.values()) {
    let items = 0; // each takes its own searching, so they add up
    let paid = 0;
    let rest = 0; // done alongside: the longest counts
    let places = 0;
    let placesOut = false;
    for (const o of os) {
      const out = o.survive ? R.survive : 1;
      switch (o.type) {
        case 'handOver': {
          const price = o.foundInRaid ? undefined : world.sold(o.item);
          if (price !== undefined) {
            paid += money(price * o.count);
            notes.push(`${o.item} can be bought`);
          } else items += o.count / (world.finds(o.item) * R.survive);
          break;
        }
        case 'pay':
          paid += money(o.amount);
          break;
        case 'build':
          paid += money([o.item, ...(o.attachments ?? [])].reduce((s, i) => s + world.price(i), 0));
          break;
        case 'eliminate': {
          const of = o.targets?.length ? o.targets : ['scav', 'pmc'];
          const kinds = new Set(of.map((t) => world.faction(t) ?? t));
          let mean = 0;
          for (const k of kinds) mean += R.kills[k] ?? R.bossKills;
          mean *= conditionShare(o.conditions, R);
          rest = Math.max(
            rest,
            o.oneRaid ? 1 / (chanceOf(o.count, mean) * out) : o.count / (mean * out),
          );
          break;
        }
        case 'discover':
        case 'investigate':
        case 'use':
        case 'extract': {
          places++;
          if (o.survive || o.type === 'extract') placesOut = true;
          for (const m of o.marker ? [o.marker] : (o.spots ?? [])) {
            const key = world.keyFor(m);
            if (key) keys.add(key);
          }
          if (o.type === 'use' && o.item && world.sold(o.item) !== undefined)
            paid += money(world.sold(o.item) * (o.count ?? 1));
          if (o.conditions) rest = Math.max(rest, 1 / (R.reach * conditionShare(o.conditions, R)));
          break;
        }
        case 'survive': {
          let p = R.survive * conditionShare(o.conditions, R);
          if (o.exits) p *= 1 - (1 - R.namedExit) ** o.exits.length;
          if (o.foundValue) p *= Math.min(1, R.income / R.survive / o.foundValue);
          rest = Math.max(rest, 1 / p);
          break;
        }
        case 'vendorLevel':
          notes.push(`waits on ${o.vendor} level ${o.level}`);
      }
    }
    if (places)
      rest = Math.max(rest, Math.ceil(places / R.places) / (R.reach * (placesOut ? R.survive : 1)));
    raids += Math.max(items, paid, rest);
  }
  let keyRaids = 0;
  const given = world.given(q);
  const find = [];
  for (const k of keys)
    if (given.has(k)) notes.push(`${k} given`);
    else {
      find.push(k);
      keyRaids += 1 / (world.finds(k) * R.survive);
    }
  return { raids, keyRaids, keys: find, notes };
}

/**
 * How a quest's raids sit in its band: 'over' (it fails), 'under' (a note: raids don't show
 * how fought over a place is, so a light one may still be hard), or null. Keys to find are
 * left out.
 */
export function bandFit(q, { raids }) {
  const [lo, hi] = BANDS[bandOf(q.minLevel ?? 1)].raids;
  const n = Math.round(raids);
  return n > hi ? 'over' : n < lo ? 'under' : null;
}

/**
 * The most quests that could be open at once, whatever order they're done in: the largest
 * set where none needs another, which is the quests less a largest matching of each to one
 * that comes after it (Dilworth). PMC levels are left out: they only ever shut more.
 */
export function mostOpen(quests) {
  const byId = new Map(quests.map((q) => [q.id, q]));
  const before = new Map();
  const allBefore = (id) => {
    if (before.has(id)) return before.get(id);
    const out = new Set();
    before.set(id, out);
    for (const r of byId.get(id)?.requires ?? []) {
      out.add(r);
      for (const x of allBefore(r)) out.add(x);
    }
    return out;
  };
  const next = new Map(); // a quest -> the one matched as coming after it
  const match = (id, seen) => {
    for (const r of allBefore(id)) {
      if (seen.has(r) || !byId.has(r)) continue;
      seen.add(r);
      if (!next.has(r) || match(next.get(r), seen)) {
        next.set(r, id);
        return true;
      }
    }
    return false;
  };
  for (const q of quests) match(q.id, new Set());
  return quests.length - next.size;
}

/**
 * What breaks the plan's shape, one line each: strands (a quest follows at most one of its
 * vendor's, and is followed by at most one), levels that never fall along one, the same
 * reputation for each quest, and SPARE quests to spare at each vendor level: level II's
 * are open by the end of the second band and the later levels' by the third, and outnumber
 * those the level takes by that many. Waiting for a PMC level with nothing
 * open is allowed (the user's call), so it's not looked for here (see climb). No more than
 * MOST_OPEN can be open at once. `levels`: the
 * highest vendor level they must open.
 */
export function shapeProblems(quests, vendors, levels = 4) {
  const out = [];
  const byId = new Map(quests.map((q) => [q.id, q]));
  const most = mostOpen(quests);
  if (most > MOST_OPEN) out.push(`${most} quests can be open at once, over ${MOST_OPEN}`);
  for (const v of vendors) {
    const mine = quests.filter((q) => q.vendor === v.id);
    if (!mine.length) continue;
    const rep = mine[0].rewards?.rep ?? 0;
    const next = new Map();
    for (const q of mine) {
      if (Math.abs((q.rewards?.rep ?? 0) - rep) > 1e-9)
        out.push(`${q.id}: gives other reputation than ${mine[0].id}`);
      const own = (q.requires ?? []).filter((r) => byId.get(r)?.vendor === v.id);
      if (own.length > 1) out.push(`${q.id}: follows ${own.length} of its vendor's quests`);
      for (const r of own) next.set(r, (next.get(r) ?? 0) + 1);
      for (const r of q.requires ?? [])
        if ((byId.get(r)?.minLevel ?? 1) > (q.minLevel ?? 1))
          out.push(`${q.id}: opens at a lower PMC level than ${r} before it`);
    }
    for (const [id, n] of next) if (n > 1) out.push(`${id}: ${n} of its vendor's quests follow it`);
    if (rep <= 0) continue;
    v.levels.slice(0, levels - 1).forEach((l, i) => {
      const takes = Math.ceil(l.rep / rep - 1e-9);
      const open = mine.filter((q) => bandOf(q.minLevel ?? 1) <= i + 1).length;
      if (open < takes + SPARE[i])
        out.push(
          `${v.id}: level ${i + 2} takes ${takes} quests, and ${open} are open by then (${SPARE[i]} to spare)`,
        );
    });
  }
  return out;
}

/**
 * One player working through every quest, a raid at a time, moving on RAID.together of the
 * open ones each raid: when each is done, and the stretches with none open. A picture for a
 * person to weigh, not a rule. `effort`: quest id -> raids (its keys' too).
 */
export function climb(quests, effort, { levelOf, most = 400 }, R = RAID) {
  const left = new Map(quests.map((q) => [q.id, Math.max(0.01, effort.get(q.id))]));
  const done = new Map();
  const quiet = [];
  let xp = 0;
  const open = () =>
    quests.filter(
      (q) =>
        !done.has(q.id) &&
        (q.minLevel ?? 1) <= levelOf(xp) &&
        (q.requires ?? []).every((r) => done.has(r)),
    );
  let raid = 0;
  while (done.size < quests.length && raid < most) {
    raid++;
    const now = open()
      .sort((a, b) => left.get(a.id) - left.get(b.id))
      .slice(0, R.together);
    if (!now.length) {
      const last = quiet[quiet.length - 1];
      if (last?.to === raid - 1) last.to = raid;
      else quiet.push({ from: raid, to: raid, level: levelOf(xp) });
    }
    xp += R.xp;
    for (const q of now) {
      left.set(q.id, left.get(q.id) - 1);
      if (left.get(q.id) > 0) continue;
      done.set(q.id, { raid, level: levelOf(xp) });
      xp += q.rewards?.xp ?? 0;
    }
  }
  return { done, quiet, raids: raid, level: levelOf(xp), stuck: open().map((q) => q.id) };
}
