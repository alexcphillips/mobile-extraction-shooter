// Draft maps stay out of production builds: a map whose only raids are dev raids tagged
// "draft" (terrain drafts to compare, not maps being built) is bundled as null, so it costs the
// app's download nothing; the dev server serves it as usual. src/content.ts drops the nulls, and
// the raids on them with them.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONTENT = resolve(dirname(fileURLToPath(import.meta.url)), '../../content');

/** The ids of maps only draft raids use. */
export function draftMapIds() {
  const raids = readdirSync(resolve(CONTENT, 'raids'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(resolve(CONTENT, 'raids', f), 'utf8')));
  const isDraft = (r) => r.dev === true && (r.tags ?? []).includes('draft');
  const drafts = new Set(raids.filter(isDraft).map((r) => r.map));
  for (const r of raids) if (!isDraft(r)) drafts.delete(r.map);
  return drafts;
}

export function draftMaps() {
  let drafts = new Set();
  return {
    name: 'mes-draft-maps',
    apply: 'build',
    buildStart() {
      drafts = draftMapIds();
    },
    load(id) {
      const m = /[/\\]content[/\\]maps[/\\]([a-z0-9-]+)\.json$/.exec(id);
      if (m && drafts.has(m[1])) return 'null'; // the JSON plugin turns it into the module
      return null;
    },
  };
}
