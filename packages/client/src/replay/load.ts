import {
  joinRecording,
  type CompiledMap,
  type RaidContent,
  type RecOp,
  type Recording,
} from '@mes/shared';
import type { StoredRecordings } from '../../../server/src/board-types';

/*
 * What a replay runs on (docs/features/replays.md), from the admin board's server
 * (scripts/admin.mjs): a room's stored recordings, and the raid server's own content, map
 * and nav bake as built on this machine. Never the game's API: only the board has these.
 */

export interface ReplayData {
  /** The room's recordings in order: the raid from its beginning, then each carrying on. */
  recordings: Recording[];
  content: RaidContent;
  map: CompiledMap;
  nav: Uint8Array;
  /** The build of the assets here; a recording made by another may drift. */
  build: string;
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

const asset = async (name: string): Promise<Uint8Array> =>
  gunzip(await (await board(`raid-assets/${name}`)).arrayBuffer());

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
  for (const r of stored.recordings) {
    // A part that never came puts every later one out of place: that recording ends there.
    const gap = r.parts.indexOf('');
    const whole = gap < 0 ? r.parts : r.parts.slice(0, gap);
    if (!whole.length) continue;
    const head = await part<Omit<Recording, 'ops'>>(whole[0]!);
    recordings.push(
      joinRecording(head, await Promise.all(whole.slice(1).map((p) => part<RecOp[]>(p)))),
    );
    if (gap >= 0) break;
  }
  const first = recordings[0];
  if (!first) throw new Error('that recording has no head');
  const text = new TextDecoder();
  const [build, c, m, nav] = await Promise.all([
    board('raid-assets/build.txt').then((r) => r.text()),
    asset('content.dat'),
    asset(`${first.map}-map.dat`),
    asset(`${first.map}-nav.dat`),
  ]);
  const entries = JSON.parse(text.decode(c)) as Record<string, [string, unknown][]>;
  return {
    recordings,
    content: Object.fromEntries(
      Object.entries(entries).map(([k, v]) => [k, new Map(v)]),
    ) as unknown as RaidContent,
    map: JSON.parse(text.decode(m)) as CompiledMap,
    nav,
    build: build.trim(),
  };
}
