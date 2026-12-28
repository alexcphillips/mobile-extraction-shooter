import type { RaidFacts, RaidFight } from '../../../server/src/board-types';

/*
 * Raids' facts added up for the board's Play page (docs/features/replays.md → Analytics):
 * the seconds players spent in each cell of a map, its fights, and figures of them.
 * Testers' time and fights are left out unless asked for, as from the board's other figures.
 */

export interface PlayCell {
  /** The cell's corner on the map (m), its side, the height players were at, the seconds spent. */
  x: number;
  z: number;
  size: number;
  y: number;
  seconds: number;
}

export interface PlayFight extends RaidFight {
  room: string;
  /** Two or more players in it; else a player against AI. */
  pvp: boolean;
}

export interface PlaySum {
  raids: number;
  /** Seconds of raid players spent alive, all told. */
  seconds: number;
  cells: PlayCell[];
  fights: PlayFight[];
  figures: {
    pvp: number;
    pve: number;
    /** Half the fights began from nearer than this (m), and half lasted less than this (s). */
    range: number | null;
    secs: number | null;
    /** Fights someone died in, and those of them the first to shoot lived through. */
    decided: number;
    firstLived: number;
    /** Fights that began with a shot at an AI, and those where it hadn't noticed the shooter. */
    onAi: number;
    aiUnaware: number;
  };
}

const median = (a: number[]): number | null => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  return s[s.length >> 1]!;
};

export function sumFacts(
  raids: { room: string; facts: RaidFacts }[],
  testers: ReadonlySet<string>,
  withTesters: boolean,
): PlaySum {
  const counts = (account: string | undefined): boolean =>
    !!account && (withTesters || !testers.has(account));
  const cells = new Map<string, PlayCell>();
  const fights: PlayFight[] = [];
  let seconds = 0;
  let counted = 0;
  for (const { room, facts } of raids) {
    let any = false;
    for (const [account, heat] of Object.entries(facts.heat)) {
      if (!counts(account)) continue;
      any = true;
      for (const [cx, cz, y, looks] of heat as [number, number, number, number][]) {
        const key = `${cx},${cz},${y},${facts.cell}`;
        const s = looks * facts.look;
        seconds += s;
        const cell = cells.get(key);
        if (cell) cell.seconds += s;
        else
          cells.set(key, {
            x: cx * facts.cell,
            z: cz * facts.cell,
            size: facts.cell,
            y,
            seconds: s,
          });
      }
    }
    if (any) counted++;
    for (const f of facts.fights) {
      const players = f.parts.filter((p) => counts(p.account)).length;
      if (players) fights.push({ ...f, room, pvp: players > 1 });
    }
  }
  const decided = fights.filter((f) => f.parts.some((p) => p.died));
  const onAi = fights.filter((f) => f.unaware !== null);
  return {
    raids: counted,
    seconds,
    cells: [...cells.values()],
    fights,
    figures: {
      pvp: fights.filter((f) => f.pvp).length,
      pve: fights.filter((f) => !f.pvp).length,
      range: median(fights.map((f) => f.range)),
      secs: median(fights.map((f) => f.secs)),
      decided: decided.length,
      firstLived: decided.filter((f) => !f.parts[f.first]?.died).length,
      onAi: onAi.length,
      aiUnaware: onAi.filter((f) => f.unaware).length,
    },
  };
}

/** A fight in words, for the map's hover: when, who began it from how far, and who died. */
export function fightWords(f: RaidFight, name: (account: string) => string): string {
  const who = (i: number): string => {
    const p = f.parts[i];
    return !p ? 'someone' : p.account ? name(p.account) : `a ${p.kind}`;
  };
  const m = Math.floor(f.t / 60);
  const dead = f.parts.flatMap((p, i) => (p.died ? [who(i)] : []));
  return (
    `${m}:${String(f.t % 60).padStart(2, '0')} in: ${who(f.first)} ${f.parts[f.first]?.shots ? 'shot first at' : 'went at'} ${who(f.at)} ` +
    `from ${Math.round(f.range)} m` +
    (f.unaware ? ', who hadn’t noticed' : '') +
    `; ${f.secs} s, ${f.parts.reduce((n, p) => n + p.shots, 0)} shots; ` +
    (dead.length ? `died: ${dead.join(', ')}` : 'no one died')
  );
}
