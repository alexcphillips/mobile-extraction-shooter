import { defineConfig, mergeConfig } from 'vite';
import base from '../packages/client/vite.config.ts';

declare const process: { env: Record<string, string | undefined> };

// The client's dev server (the cheats are in dev builds only), for the end-to-end tests: on
// this machine only, its own cache, and never reloading a page because a file was saved.
export default defineConfig((env) =>
  mergeConfig(base(env), {
    cacheDir: `${process.env.E2E_DIR}/vite`,
    server: { host: '127.0.0.1', hmr: false, watch: null },
  }),
);
