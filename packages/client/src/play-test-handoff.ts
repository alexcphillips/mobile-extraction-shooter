import type { MapFile, PrefabFile } from '@mes/shared';

/*
 * How the map editor hands the map as edited (and the prefabs, which may be edited too) to
 * the play-test page it opens in another tab, and keeps its unsaved changes between visits.
 * Both live in IndexedDB: a map with fine terrain is too big for a URL, and a big map, its
 * prefabs and a draft or two (each two copies of a map) overflow localStorage's 5M
 * characters, which made the Play button throw. Dev only, like both pages.
 */

export interface PlayTestFiles {
  map: MapFile;
  prefabs: PrefabFile[];
}

/**
 * The editor's unsaved changes, kept so they outlive the tab: going to the play-test (or a
 * reload, or a crash) doesn't lose them. By file, each with the JSON it was edited from, so
 * a change made on disk since (a pull, say) isn't overwritten by a stale draft.
 */
export type Draft = Record<string, { base: string; json: string }>;

const DB = 'mes-map-editor';
const STORE = 'handoff';
const PLAY_TEST = 'playTest';
const draftKey = (mapFile: string): string => `editorDraft.${mapFile}`;

/** Where these were kept before IndexedDB, moved over on first read. */
const OLD_PLAY_TEST = 'mes.playTest';
const oldDraftKey = (mapFile: string): string => `mes.editorDraft.${mapFile}`;

// One connection for the page, so writes land in the order they're made.
let db: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB would not open'));
  }).catch((err: unknown) => {
    db = null;
    throw err;
  });
  return db;
}

async function run<T>(
  mode: IDBTransactionMode,
  act: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const d = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = d.transaction(STORE, mode);
    const req = act(tx.objectStore(STORE));
    // A write counts once it's committed, not just queued.
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error ?? req.error ?? new Error('IndexedDB'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write aborted'));
  });
}

const get = <T>(key: string): Promise<T | undefined> =>
  run('readonly', (s) => s.get(key) as IDBRequest<T | undefined>);
const put = (key: string, value: unknown): Promise<unknown> =>
  run('readwrite', (s) => s.put(value, key));
const remove = (key: string): Promise<unknown> => run('readwrite', (s) => s.delete(key));

/** Moves a value left in localStorage by the old handoff into IndexedDB, freeing the space. */
async function moveOld<T>(oldKey: string, key: string): Promise<T | undefined> {
  let json: string | null;
  try {
    json = localStorage.getItem(oldKey);
  } catch {
    return undefined;
  }
  if (json === null) return undefined;
  const value = JSON.parse(json) as T;
  await put(key, value);
  localStorage.removeItem(oldKey);
  return value;
}

/** Throws if it can't be kept, so the editor can say so rather than open an empty play-test. */
export async function writePlayTest(files: PlayTestFiles): Promise<void> {
  await put(PLAY_TEST, files);
  try {
    localStorage.removeItem(OLD_PLAY_TEST);
  } catch {
    // Blocked storage: nothing was there to clear.
  }
}

export async function readPlayTest(): Promise<PlayTestFiles | null> {
  return (await get<PlayTestFiles>(PLAY_TEST)) ?? (await moveOld(OLD_PLAY_TEST, PLAY_TEST)) ?? null;
}

/** Keeps the draft, or clears it when there's nothing unsaved. Throws if it can't. */
export async function writeDraft(mapFile: string, draft: Draft): Promise<void> {
  if (Object.keys(draft).length) await put(draftKey(mapFile), draft);
  else await remove(draftKey(mapFile));
}

/** The kept draft, or null when there's none or storage is blocked. */
export async function readDraft(mapFile: string): Promise<Draft | null> {
  try {
    return (
      (await get<Draft>(draftKey(mapFile))) ??
      (await moveOld<Draft>(oldDraftKey(mapFile), draftKey(mapFile))) ??
      null
    );
  } catch {
    return null;
  }
}
