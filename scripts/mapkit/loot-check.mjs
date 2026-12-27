// The rules behind scripts/loot-check.mjs (LB-1), on plain data so a test can feed it a
// made-up world and prove each error fires. The script works out the data from the live
// maps (mapkit/loot-math.mjs) and holds the limits; this only judges.

/**
 * @typedef {object} MapLoot  one map's average raid, bodies included
 * @property {string} id
 * @property {boolean} volume  whether its shares count (the tutorial's don't)
 * @property {Map<string, number>} itemRolls   item -> items picked per raid
 * @property {Map<string, number>} [foundRolls]  the same without bodies: what searching finds
 * @property {Map<string, number>} tableRolls  table -> rolls per raid
 * @property {{ id: string, tables: string[], rolls: number }[]} [sources]  what each kind of
 *   place rolls: a blend, a container kind's own mix, a body or a table named alone, with the
 *   tables it draws on and its picks per raid
 * @property {Map<string, Map<string, number>>} kindItems  container kind -> item -> picked
 * @property {Map<string, number>} itemMarkers  item -> containers and spots that can roll it
 * @property {Set<string>} bodyItems  items the map's bodies can carry as loot
 * @property {{ kind: string, grid: number[], tables: string[], placed: number, example: string, share: number }[]} [overflows]
 *   container kinds and mixes whose rolls don't always fit, with the share of openings that lose an item
 * @property {string[]} [ownMixes]  containers and spots that write out a mix of several
 *   tables instead of naming a blend
 *
 * @typedef {object} Limits
 * @property {number} oftenRolls   a source (a blend, a kind, a body, a lone table) rolled this
 *   often a raid on one map ...
 * @property {number} fewItems     ... needs at least this many items across its tables
 * @property {number} medianHigh   warn when an item rolls this many times the median of its
 *   rarity and category on one map
 * @property {number} medianLow    or this share of it
 * @property {number} medianGroup  only among this many items or more: a median of a few says little
 * @property {number} overflowShare  warn when a container loses an item to a full grid this often
 * @property {number} kindShare    warn when one item is this share of a container kind's picks
 * @property {number} kindMin      only for kinds picking at least this many items a raid
 * @property {Record<number, number>} [barterFound]  vendor level -> how many a raid of each
 *   barter input the best live map must hold; a level left out only needs it to turn up
 */

/** Each rule's own keep list, by the error or warning's code. */
const reasonOf = (keep, code, ...path) => {
  let at = keep[code];
  for (const p of path) at = at?.[p];
  return typeof at === 'string' ? at : undefined;
};

/**
 * @param {{ items: Map<string, any>, tables: Map<string, any>, maps: MapLoot[], kinds?: Map<string, any>, hangar?: any[], sold?: Map<string, string>, vendors?: any[] }} world
 *   kinds: container kind -> its content (loot-containers), for the grid each must fit in;
 *   hangar: the Hangar modules (content/hangar); sold: item -> the vendor that sells it;
 *   vendors: the vendors (content/vendors), for what their barters take
 * @param {Record<string, any>} keep  loot-check-keep.json
 * @param {Limits} limits
 * @returns {{ errors: {code: string, msg: string}[], warnings: {code: string, msg: string}[] }}
 */
export function checkLoot(world, keep, limits) {
  const { items, tables, maps } = world;
  const errors = [];
  const warnings = [];
  const err = (code, msg) => errors.push({ code, msg });
  const warn = (code, msg) => warnings.push({ code, msg });
  const loot = [...items.values()].filter((i) => i.type === 'loot');
  const r2 = (n) => (n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1) : n.toFixed(2));

  // An item no table holds: it can't drop (vendor- or quest-only items are kept on purpose).
  const held = new Set();
  for (const t of tables.values()) for (const e of t.items) held.add(e.item);
  for (const i of loot)
    if (!held.has(i.id) && !reasonOf(keep, 'no-table', i.id))
      err('no-table', `${i.id}: no loot table holds it`);

  // An item no live map can roll: in a table, but nothing on any map rolls that table.
  const rolled = (item) => maps.some((m) => (m.itemRolls.get(item) ?? 0) > 0);
  for (const i of loot)
    if (held.has(i.id) && !rolled(i.id) && !reasonOf(keep, 'never-rolled', i.id))
      err('never-rolled', `${i.id}: no live map can roll it`);

  // A table nothing rolls.
  for (const t of tables.keys())
    if (!maps.some((m) => (m.tableRolls.get(t) ?? 0) > 0) && !reasonOf(keep, 'unrolled-table', t))
      err('unrolled-table', `${t}: nothing on a live map rolls it`);

  // A place rolled often that can hold too few things: the same few in every search. Judged
  // on what the place draws from (its blend's tables together), never one table alone: a
  // table is one kind of thing and may be short (the user's call).
  const flagged = new Set();
  for (const m of maps)
    for (const s of m.sources ?? []) {
      if (s.rolls < limits.oftenRolls || flagged.has(s.id) || reasonOf(keep, 'few-items', s.id))
        continue;
      const held = new Set();
      for (const t of s.tables) for (const e of tables.get(t)?.items ?? []) held.add(e.item);
      if (held.size >= limits.fewItems) continue;
      flagged.add(s.id);
      err(
        'few-items',
        `${s.id}: ${held.size} items across ${s.tables.join(', ')}, rolled ${r2(s.rolls)} times a raid on ${m.id}`,
      );
    }

  // Within one rarity in a table, a pricier item weighted above a cheaper one (gear aside).
  for (const [id, t] of tables) {
    const es = t.items
      .map((e) => ({ e, def: items.get(e.item) }))
      .filter((x) => x.def?.type === 'loot');
    for (const a of es)
      for (const b of es)
        if (
          a.def.rarity === b.def.rarity &&
          b.def.value > a.def.value &&
          b.e.weight > a.e.weight &&
          !reasonOf(keep, 'pricier-likelier', id, b.e.item)
        )
          err(
            'pricier-likelier',
            `${id}: ${b.e.item} (${b.def.value}, weight ${b.e.weight}) above cheaper ${a.e.item} (${a.def.value}, weight ${a.e.weight})`,
          );
  }

  // Items kept off a map on purpose, that the map rolls after all.
  for (const m of maps)
    for (const item of Object.keys(keep['off-map']?.[m.id] ?? {}))
      if ((m.itemRolls.get(item) ?? 0) > 0)
        err(
          'off-map',
          `${item}: kept off ${m.id}, but it rolls ${r2(m.itemRolls.get(item))} a raid`,
        );

  // A container or spot that writes out its own mix: places of one kind name one blend
  // (content/loot-blends), so they roll alike and can't drift apart (LB-4).
  for (const m of maps) {
    const own = m.ownMixes ?? [];
    if (own.length)
      err(
        'own-mix',
        `${m.id}: ${own.length} containers and spots write out their own mix instead of a blend (${own.slice(0, 4).join(', ')}${own.length > 4 ? ', …' : ''})`,
      );
  }

  // An item a container kind can roll that its grid can't hold, turned either way: the
  // game leaves out what doesn't fit without a word, so the roll is wasted and the report
  // counts loot nobody finds. Keep big or out-of-place items out of the kind's tables.
  const fits = (s, g) => (s[0] <= g[0] && s[1] <= g[1]) || (s[1] <= g[0] && s[0] <= g[1]);
  const misfit = new Map();
  for (const m of maps)
    for (const [kind, picked] of m.kindItems) {
      const grid = world.kinds?.get(kind)?.grid;
      if (!grid) continue;
      for (const [item, n] of picked) {
        const size = items.get(item)?.size;
        if (n <= 0 || !size || fits(size, grid) || reasonOf(keep, 'fit', kind, item)) continue;
        if (!misfit.has(kind)) misfit.set(kind, { grid, items: new Map(), maps: new Set() });
        misfit.get(kind).items.set(item, size);
        misfit.get(kind).maps.add(m.id);
      }
    }
  for (const [kind, { grid, items: big, maps: on }] of misfit)
    err(
      'fit',
      `${kind} (${grid.join('×')}, ${[...on].join(', ')}): can't hold ${[...big].map(([i, s]) => `${i} ${s.join('×')}`).join(', ')}`,
    );

  // Warnings. A container whose rolls come to more than its grid holds: every item fits alone
  // (the `fit` error), but not together, and the game leaves out what doesn't fit without a
  // word. Give the kind a bigger grid, its mix fewer picks, or its tables smaller items.
  for (const m of maps.filter((x) => x.volume))
    for (const o of m.overflows ?? [])
      if (o.share >= limits.overflowShare && !reasonOf(keep, 'overflow', m.id, o.kind))
        warn(
          'overflow',
          `${m.id} ${o.kind} (${o.grid.join('×')}) rolling ${o.tables.join(', ')}: ${(100 * o.share).toFixed(1)}% of openings lose an item that didn't fit (${o.placed} placed, ${o.example})`,
        );

  // Far from the median of its own kind, map by map: an item is judged against the
  // items of its rarity and category that the map rolls, so a town isn't marked down for
  // having few factory parts (how much of each category a map holds is the bands' job). A
  // kept reason is the map's own, so an item excused on one map is still judged on the next.
  for (const m of maps.filter((x) => x.volume)) {
    const byKind = new Map();
    for (const i of loot) {
      const n = m.itemRolls.get(i.id) ?? 0;
      if (n <= 0) continue;
      const kind = `${i.rarity} ${i.category ?? 'uncategorized'}`;
      if (!byKind.has(kind)) byKind.set(kind, []);
      byKind.get(kind).push([i.id, n]);
    }
    for (const [kind, list] of byKind) {
      if (list.length < limits.medianGroup) continue;
      const sorted = list.map(([, n]) => n).sort((x, y) => x - y);
      const median = sorted[Math.floor(sorted.length / 2)];
      for (const [id, n] of list) {
        const x = n / median;
        if (
          (x >= limits.medianHigh || x <= limits.medianLow) &&
          !reasonOf(keep, 'median', m.id, id)
        )
          warn('median', `${m.id}: ${id}: ${x.toFixed(2)}× the ${kind} median (${r2(n)} a raid)`);
      }
    }
  }

  // One item taking a big share of a container kind's picks.
  for (const m of maps.filter((x) => x.volume))
    for (const [kind, picked] of m.kindItems) {
      const sum = [...picked.values()].reduce((s, n) => s + n, 0);
      if (sum < limits.kindMin) continue;
      for (const [item, n] of picked)
        if (n / sum >= limits.kindShare && !reasonOf(keep, 'kind-share', kind, item))
          warn(
            'kind-share',
            `${m.id} ${kind}: ${item} is ${Math.round((100 * n) / sum)}% of what it holds`,
          );
    }

  // A category's share of a map's loot outside its band.
  for (const m of maps.filter((x) => x.volume)) {
    const bands = keep['category-bands']?.[m.id];
    if (!bands) continue;
    const share = new Map();
    let all = 0;
    for (const [i, n] of m.itemRolls) {
      const d = items.get(i);
      if (d?.type !== 'loot' || !d.category) continue;
      share.set(d.category, (share.get(d.category) ?? 0) + n);
      all += n;
    }
    for (const [cat, band] of Object.entries(bands)) {
      if (cat === 'reason') continue;
      const s = all ? (share.get(cat) ?? 0) / all : 0;
      if (s < band[0] || s > band[1])
        warn(
          'category-band',
          `${m.id}: ${cat} is ${(100 * s).toFixed(1)}% of the loot, outside ${band[0] * 100}–${band[1] * 100}%`,
        );
    }
    for (const cat of share.keys())
      if (!(cat in bands)) warn('category-band', `${m.id}: ${cat} has no band in the keep file`);
  }

  // A map's count a raid of a rarity (mythic, legendary) or of one item, outside its band:
  // how rare the top finds are is set per map, so many spots can't add up to a common jackpot.
  for (const m of maps.filter((x) => x.volume)) {
    const targets = keep['rarity-targets']?.[m.id];
    if (!targets) continue;
    for (const [what, band] of Object.entries(targets)) {
      if (what === 'reason') continue;
      let n = 0;
      for (const [i, v] of m.itemRolls) {
        const d = items.get(i);
        if (i === what || (d?.type === 'loot' && d.rarity === what)) n += v;
      }
      if (n < band[0] || n > band[1])
        warn('rarity-target', `${m.id}: ${what} ${r2(n)} a raid, outside ${band[0]}–${band[1]}`);
    }
  }

  // A loot item that only one container or spot on all the live maps can roll.
  for (const i of loot) {
    const spots = maps.reduce((s, m) => s + (m.itemMarkers.get(i.id) ?? 0), 0);
    const bodies = maps.some((m) => m.bodyItems.has(i.id));
    if (spots === 1 && !bodies && !reasonOf(keep, 'one-spot', i.id))
      warn('one-spot', `${i.id}: only one container or spot rolls it`);
  }

  // A Hangar upgrade's cost item that no live map can roll and no vendor sells: that level
  // can't be built. One some live map can't roll is a warning: maps may differ in what they
  // offer, but each gap should be a choice.
  const live = maps.filter((m) => m.volume);
  for (const mod of world.hangar ?? [])
    mod.levels.forEach((lvl, li) => {
      for (const { item } of lvl.cost) {
        if (world.sold?.has(item)) continue;
        const where = `${mod.id} L${li + 1}`;
        const off = live.filter((m) => !((m.itemRolls.get(item) ?? 0) > 0)).map((m) => m.id);
        if (off.length === live.length) {
          if (!reasonOf(keep, 'hangar-unobtainable', item))
            err(
              'hangar-unobtainable',
              `${item}: ${where} needs it, but no live map rolls it and no vendor sells it`,
            );
        } else
          for (const m of off)
            if (!reasonOf(keep, 'hangar-off-map', m, item))
              warn('hangar-off-map', `${item}: ${where} needs it, but ${m} can't roll it`);
      }
    });

  // A barter input too rare for its vendor level (the user's call): what counts is how many
  // a raid a player can find by searching the best live map for it, not how many tables hold
  // it. Bodies don't count. One a vendor sells for cash can always be bought.
  const forCash = new Set(
    (world.vendors ?? []).flatMap((v) => v.sells.filter((o) => !o.barter).map((o) => o.item)),
  );
  for (const v of world.vendors ?? [])
    for (const o of v.sells)
      for (const { item } of o.barter ?? []) {
        if (forCash.has(item) || reasonOf(keep, 'barter-too-rare', o.item, item)) continue;
        const level = o.level ?? 1;
        const found = Math.max(0, ...live.map((m) => m.foundRolls?.get(item) ?? 0));
        const least = limits.barterFound?.[level] ?? 0;
        if (found <= 0 || found < least)
          err(
            'barter-too-rare',
            `${v.id} level ${level}: ${o.item} takes ${item}, found ${found.toFixed(3)} a raid at best (${least ? `needs ${least}` : 'must turn up'})`,
          );
      }

  return { errors, warnings };
}
