import { z } from 'zod';

/**
 * Upgrades a document from one format version to the next. `at` dates anything it writes
 * (a profile's Mail): the caller's, so re-running it on the same stored document gives the
 * same result.
 */
export type Migration = (doc: Record<string, unknown>, at: number) => Record<string, unknown>;

/**
 * A kind of content file: its current version, its schema, and the migrations that
 * upgrade older files. migrations[v] turns version v into v + 1.
 */
export interface ContentFormat<T> {
  kind: string;
  version: number;
  schema: z.ZodType<T>;
  migrations: Readonly<Record<number, Migration>>;
}

export class ContentError extends Error {
  constructor(source: string, message: string) {
    super(`${source}: ${message}`);
    this.name = 'ContentError';
  }
}

/**
 * Checks a parsed JSON document's formatVersion, runs the migrations up to the current
 * version, then validates it. source names the file in error messages; `at` is passed to
 * the migrations (see Migration).
 */
export function loadContent<T>(
  format: ContentFormat<T>,
  raw: unknown,
  source: string,
  at = Date.now(),
): T {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    throw new ContentError(source, `a ${format.kind} must be a JSON object`);
  let doc = raw as Record<string, unknown>;
  const version = doc.formatVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1)
    throw new ContentError(source, 'formatVersion must be a positive integer');
  if (version > format.version) {
    throw new ContentError(
      source,
      `${format.kind} format ${version} is newer than this build supports (${format.version})`,
    );
  }
  for (let v = version; v < format.version; v++) {
    const migrate = format.migrations[v];
    if (!migrate) throw new ContentError(source, `no migration from ${format.kind} format ${v}`);
    doc = { ...migrate(doc, at), formatVersion: v + 1 };
  }
  const result = format.schema.safeParse(doc);
  if (!result.success) throw new ContentError(source, `\n${z.prettifyError(result.error)}`);
  return result.data;
}

/**
 * Loads every file of a kind by id, checking each one's id matches its file name. files
 * maps a path that contains "content/" (as bundled) to the parsed JSON.
 */
export function loadById<T extends { id: string }>(
  format: ContentFormat<T>,
  files: Record<string, unknown>,
): Map<string, T> {
  const out = new Map<string, T>();
  for (const [path, raw] of Object.entries(files)) {
    const source = path.slice(path.indexOf('content/'));
    const doc = loadContent(format, raw, source);
    const name = path.slice(path.lastIndexOf('/') + 1, -'.json'.length);
    if (doc.id !== name) throw new ContentError(source, `id "${doc.id}" must match the file name`);
    out.set(doc.id, doc);
  }
  return out;
}
