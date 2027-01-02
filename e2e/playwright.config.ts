import { defineConfig, devices } from 'playwright/test';

// Run with `npm run e2e` (scripts/e2e.mjs), which picks the ports and makes the database.
const need = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error('run the end-to-end tests with `npm run e2e`');
  return value;
};
const dir = need('E2E_DIR');
const web = `http://127.0.0.1:${need('E2E_WEB_PORT')}`;
const api = `http://127.0.0.1:${need('E2E_API_PORT')}`;

export default defineConfig({
  testMatch: '*.e2e.ts',
  outputDir: '.results',
  // One browser at a time: the Mac is shared, and a raid drawn slowly is a flaky raid.
  workers: 1,
  // A test that only passes the second time is a fault to find, not to hide.
  retries: 0,
  // About 45 s on a quiet Mac; other sessions' heavy jobs can slow it well past that.
  timeout: 180_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: web,
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // The Mac's own GPU, as a player's browser has; software drawing runs at a few frames a second.
    launchOptions: { args: ['--enable-gpu', '--use-angle=metal'] },
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 960, height: 540 } },
    },
  ],
  webServer: [
    {
      name: 'api',
      command: `node ../../node_modules/wrangler/bin/wrangler.js dev -c wrangler.jsonc -c ../raid/wrangler.jsonc --ip 127.0.0.1 --port ${need('E2E_API_PORT')} --inspector-port ${need('E2E_INSPECTOR_PORT')} --persist-to ${JSON.stringify(dir)} --var ADMIN:1`,
      cwd: '../packages/server',
      url: `${api}/api/profile`,
      timeout: 60_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      name: 'web',
      command: 'node ../../node_modules/vite/bin/vite.js --config ../../e2e/vite.config.ts',
      cwd: '../packages/client',
      env: { MES_PORT: need('E2E_WEB_PORT'), MES_API: api },
      url: web,
      timeout: 60_000,
    },
  ],
});
