import { defineConfig } from 'vite';
import { draftMaps } from './draft-maps.mjs';
import { editorSave } from './editor-save.mjs';
import { navBake } from './nav-bake.mjs';
import { sharedBuild } from '../../scripts/shared-build.mjs';

// Node's, for MES_API and MES_PORT (the client's types leave Node out).
declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  plugins: [editorSave(), navBake(), draftMaps()],
  // The shared code this client is built from (net/build.ts, docs/coop.md C30).
  define: { __SHARED_BUILD__: JSON.stringify(sharedBuild()) },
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
        // Each map's JSON and the prefabs get scripts of their own (PF-3's largest-script
        // budget): content.ts imports every content file eagerly, which put them all in the
        // app's one script. They're still fetched at startup; apart, a change to the code or
        // to one map no longer makes a phone fetch the rest again.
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
});
