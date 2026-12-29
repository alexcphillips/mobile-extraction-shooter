import {
  Replay,
  joinRecording,
  type CompiledMap,
  type RaidContent,
  type RecOp,
  type Recording,
} from '@mes/shared';
import type { StoredRecordings } from '../../../server/src/board-types';

/*
 * What a replay runs on (docs/features/replays.md), from the admin board's server
 * (scripts/admin.mjs): a room's stored recordings, and for each the build that made it, game
 * code, content, map and nav bake, from the replay kit kept at its deploy. Never the game's
 * API: only the board has these.
 */

/** A build to run a recording on. */
export interface ReplayBuild {
  /** That build's own Replay, and with it its whole sim. */
  Replay: typeof Replay;
  content: RaidContent;
  map: CompiledMap;
  nav: Uint8Array;
  /** The map as drawn, which the raid server's copy above leaves out; null if none was kept. */
  drawn: CompiledMap | null;
  /** Which it is; a recording made by another may drift. */
  build: string;
}

export interface ReplayData {
  /** The room's recordings in order: the raid from its beginning, then each carrying on. */
  recordings: Recording[];
  /** What each of them runs on: a deploy carries a raid on in another build. */
  builds: ReplayBuild[];
}

async function board(path: string): Promise<Response> {
  const res = await fetch(`/board/${path}`, { headers: { 'x-board': '1' } });
  if (!res.ok) {
    const said = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(said?.message ?? `the board said ${res.status} for ${path}`);
  }
  return res;
}

async function gunzip(bytes: BodyInit): Promise<Uint8Array> {
  const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The game code of a kit: one module that imports nothing (scripts/replay-kit.mjs). */
async function kitCode(path: string): Promise<{ Replay: typeof Replay }> {
  // Fetched, not imported from the board, whose routes want a header an import can't send.
  const text = await (await board(path)).text();
  const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
  try {
    return (await import(/* @vite-ignore */ url)) as { Replay: typeof Replay };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The build that made a recording, if its kit is kept; else this machine's as it is now. */
async function loadBuild(rec: Recording, at: number): Promise<ReplayBuild> {
  const from = `replay-kit/${encodeURIComponent(rec.build || 'none')}/${at}`;
  const asset = async (name: string): Promise<Uint8Array> =>
    gunzip(await (await board(`${from}/${name}`)).arrayBuffer());
  const { kit, build } = (await (await board(from)).json()) as {
    kit: string | null;
    build: string;
  };
  const [code, c, m, nav, drawn] = await Promise.all([
    kit ? kitCode(`${from}/sim.mjs`) : { Replay },
    asset('content.dat'),
    asset(`${rec.map}-map.dat`),
    asset(`${rec.map}-nav.dat`),
    asset(`${rec.map}-drawn.dat`).catch(() => null),
  ]);
  const text = new TextDecoder();
  const entries = JSON.parse(text.decode(c)) as Record<string, [string, unknown][]>;
  return {
    Replay: code.Replay,
    content: Object.fromEntries(
      Object.entries(entries).map(([k, v]) => [k, new Map(v)]),
    ) as unknown as RaidContent,
    map: JSON.parse(text.decode(m)) as CompiledMap,
    nav,
    drawn: drawn && (JSON.parse(text.decode(drawn)) as CompiledMap),
    build,
  };
}

async function part<T>(base64: string): Promise<T> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(await gunzip(bytes))) as T;
}

/** A room's recordings from `place` (the board's live or local database), ready to run. */
export async function loadReplay(place: string, room: string): Promise<ReplayData> {
  const stored = (await (
    await board(`${place}/recordings/${encodeURIComponent(room)}`)
  ).json()) as StoredRecordings;
  const recordings: Recording[] = [];
  const builds: ReplayBuild[] = [];
  for (const r of stored.recordings) {
    // A part that never came puts every later one out of place: that recording ends there.
    const gap = r.parts.indexOf('');
    const whole = gap < 0 ? r.parts : r.parts.slice(0, gap);
    if (!whole.length) continue;
    const head = await part<Omit<Recording, 'ops'>>(whole[0]!);
    const rec = joinRecording(
      head,
      await Promise.all(whole.slice(1).map((p) => part<RecOp[]>(p))),
    );
    // The same build again after a reset, mostly: one copy of its map does.
    const same = recordings.findIndex((o) => o.build === rec.build && o.map === rec.map);
    recordings.push(rec);
    builds.push(builds[same] ?? (await loadBuild(rec, r.at)));
    if (gap >= 0) break;
  }
  if (!recordings.length) throw new Error('that recording has no head');
  return { recordings, builds };
}
