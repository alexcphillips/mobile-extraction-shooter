// Bundles the content files the server needs into one module it imports, since
// wrangler can't glob a directory the way Vite does. Keys are paths from the repo root
// ("content/items/akm.json"), as the client's loader sees them. Run before the server's
// dev, deploy, typecheck and tests, and on every content change in dev (dev-server.mjs);
// the output is gitignored.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KINDS = ['enemies', 'hangar', 'items', 'quests', 'raids', 'starting-kits', 'vendors'];
const out = join(root, 'packages/server/src/generated/content.js');

/** Writes the bundle. The default export, so Vitest can run it as a globalSetup. */
export default function bundleContent() {
  const files = {};
  for (const kind of KINDS) {
    for (const name of readdirSync(join(root, 'content', kind)).sort()) {
      if (!name.endsWith('.json')) continue;
      const path = `content/${kind}/${name}`;
      files[path] = JSON.parse(readFileSync(join(root, path), 'utf8'));
    }
  }
  // Maps are too big to bundle: only what the server needs of each, its extraction zones'
  // requirements (features/extraction.md) and how many player spawns it has (a raid's most
  // groups, docs/coop.md C18), as content/map-exits/<map>.json.
  for (const name of readdirSync(join(root, 'content/maps')).sort()) {
    if (!name.endsWith('.json')) continue;
    const map = JSON.parse(readFileSync(join(root, 'content/maps', name), 'utf8'));
    const exits = (map.zones ?? [])
      .filter((z) => z.extraction)
      .map((z) => ({
        id: z.id,
        ...(z.extraction.pay ? { pay: z.extraction.pay } : {}),
        ...(z.extraction.noBackpack ? { noBackpack: true } : {}),
      }));
    // Spawns are markers anywhere in the map's tree of nodes and groups.
    let spawns = 0;
    const walk = (o) => {
      if (Array.isArray(o)) o.forEach(walk);
      else if (o && typeof o === 'object') {
        if (o.type === 'playerSpawn') spawns++;
        Object.values(o).forEach(walk);
      }
    };
    walk(map.nodes);
    files[`content/map-exits/${name}`] = { id: map.id, exits, spawns };
  }
  mkdirSync(dirname(out), { recursive: true });
  const text = `export default ${JSON.stringify(files)};\n`;
  // Left alone when nothing changed: a running dev server restarts on every write.
  if (!existsSync(out) || readFileSync(out, 'utf8') !== text) writeFileSync(out, text);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) bundleContent();
