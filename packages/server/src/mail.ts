import { Hono, type Context } from 'hono';
import { deleteMail, readMail, takeMail, type MailTaken, type Profile } from '@mes/shared';
import type { AppEnv } from './auth';
import { loadItems } from './content';
import { body, fail, isObject } from './errors';
import { profileResponse, writeProfile } from './profiles';

/*
 * Mail (features/mail.md): taking a message's items and money into the stash, reading
 * and deleting messages. Each names the profile version the client read, so a retry
 * can't take twice; refused while the gear is in a raid. PUT /api/profile refuses any
 * change to Mail. The rules are in shared mail.ts.
 */

export const mail = new Hono<AppEnv>();

/** The body's version and message id, not in a raid, not stale; `edit` changes the profile. */
async function change(
  c: Context<AppEnv>,
  edit: (profile: Profile, id: string, raw: Record<string, unknown>) => string | MailTaken | null,
) {
  const raw = await body(c);
  if (!isObject(raw) || typeof raw.version !== 'number' || typeof raw.id !== 'string')
    return fail(c, 'bad-request', 'version and id are required');
  const db = c.env.DB;
  const account = c.var.account;
  const current = await profileResponse(db, account);
  if (current.raid) return fail(c, 'in-raid');
  if (current.version !== raw.version) return fail(c, 'stale');
  const out = edit(current.profile, raw.id, raw);
  if (typeof out === 'string') return fail(c, 'invalid', out);
  const res = await writeProfile(db, account, current.version, current.profile, 'mail').run();
  if (!res.meta.changes) return fail(c, 'stale');
  return c.json({ ...(await profileResponse(db, account)), ...(out && { taken: out }) });
}

const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

/** Takes one item (`index`) or everything from a message, page `page` of the stash first. */
mail.post('/take', (c) =>
  change(c, (profile, id, raw) => {
    if (raw.index !== undefined && !whole(raw.index)) return 'index must be a whole number';
    if (raw.page !== undefined && !whole(raw.page)) return 'page must be a whole number';
    return takeMail(profile, loadItems(), id, raw.index, raw.page);
  }),
);

mail.post('/read', (c) => change(c, (profile, id) => readMail(profile, id)));

mail.post('/delete', (c) => change(c, (profile, id) => deleteMail(profile, id)));
