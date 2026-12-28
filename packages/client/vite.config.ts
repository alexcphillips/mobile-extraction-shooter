import { defineConfig } from 'vite';
import { draftMapIds, draftMaps } from './draft-maps.mjs';
import { editorSave } from './editor-save.mjs';
import { mapIndex } from './map-index.mjs';
import { navBake } from './nav-bake.mjs';
import { sharedBuild } from '../../scripts/shared-build.mjs';

// Node's, for MES_API and MES_PORT (the client's types leave Node out).
declare const process: { env: Record<string, string | undefined> };

export default defineConfig(({ command }) => ({
  plugins: [editorSave(), navBake(), draftMaps(), mapIndex()],
  define: {
    // The shared code this client is built from (net/build.ts, docs/coop.md C30).
    __SHARED_BUILD__: JSON.stringify(sharedBuild()),
    // Draft maps aren't in a production build (draft-maps.mjs); the dev server has them all.
    __DRAFT_MAPS__: JSON.stringify(command === 'build' ? [...draftMapIds()] : []),
  },
  server: {
    // Listen on the LAN so the iPhone can open the dev server.
    host: true,
    port: Number(process.env.MES_PORT ?? 5180),
    strictPort: true,
    // In dev, the Worker runs separately under `wrangler dev` (MES_API for another one).
    // ws: the raid server's sockets come through /api too (C14).
    proxy: { '/api': { target: process.env.MES_API ?? 'http://127.0.0.1:8787', ws: true } },
  },
  preview: { host: true, port: 5180, strictPort: true },
  build: {
    rolldownOptions: {
      output: {
        // The prefabs get a script of their own (PF-3's largest-script budget): content.ts
        // imports every content file but the maps eagerly, which put them all in the app's
        // one script. Each map's JSON is a script fetched when the map is first needed
        // (content.ts → ensureMap), named for its map here.
        codeSplitting: {
          groups: [
            {
              name(id: string) {
                const map = /[/\\]content[/\\]maps[/\\]([a-z0-9-]+)\.json$/.exec(id);
                if (map) return `map-${map[1]}`;
                return /[/\\]content[/\\]prefabs[/\\]/.test(id) ? 'prefabs' : null;
              },
            },
          ],
        },
      },
    },
  },
}));
