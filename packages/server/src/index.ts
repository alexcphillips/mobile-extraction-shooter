import { Hono } from 'hono';
import { matchedRoutes } from 'hono/route';
import { PROTOCOL_VERSION, TICK_RATE, type HelloResponse } from '@mes/shared';
import { admin, adminOnly } from './admin';
import { auth, signedIn, type AppEnv } from './auth';
import { raidQueue, raidRooms } from './raid-rooms';
import { clientErrors } from './client-errors';
import { fail } from './errors';
import { hangar } from './hangar';
import { leaderboards } from './leaderboards';
import { record } from './record';
import { market } from './market';
import { profiles, settingsRoute } from './profiles';
import { mail } from './mail';
import { quests } from './quests';
import { raids } from './raids';
import { friends, party, presence } from './social';
import { vendors } from './vendors';

export const app = new Hono<AppEnv>().basePath('/api');

app.get('/hello', (c) =>
  c.json<HelloResponse>({
    message: 'hello from the Worker',
    protocolVersion: PROTOCOL_VERSION,
    tickRate: TICK_RATE,
  }),
);

/**
 * The routes anyone may call signed out. Every other route needs a session: a new route is
 * signed-in without being told to be, and one meant for everyone is named here on purpose
 * (index.test.ts walks every route signed out).
 */
export const PUBLIC = new Set([
  'GET /api/hello',
  'POST /api/register',
  'POST /api/login',
  'POST /api/logout',
]);

// Admin routes answer not-found off the dev server; first, so nothing tells they're there.
app.use('/admin/*', adminOnly);
app.use('*', async (c, next) => {
  if (PUBLIC.has(`${c.req.method} ${c.req.path}`)) return next();
  // A path no route serves is not-found, signed in or not (middleware is every method's).
  if (!matchedRoutes(c).some((r) => r.method !== 'ALL')) return next();
  return signedIn(c, next);
});

app.route('/', auth);
app.route('/profile', profiles);
app.route('/settings', settingsRoute);
app.route('/raids', raids);
app.route('/vendors', vendors);
app.route('/hangar', hangar);
app.route('/market', market);
app.route('/mail', mail);
app.route('/quests', quests);
app.route('/friends', friends);
app.route('/leaderboards', leaderboards);
app.route('/record', record);
app.route('/party', party);
app.route('/presence', presence);
app.route('/raid-room', raidRooms);
app.route('/raid-queue', raidQueue);
app.route('/errors', clientErrors);
app.route('/admin', admin);

app.notFound((c) => fail(c, 'not-found'));

export default app;
