import { itemDef, stackSize, type ItemDb } from './content/items';
import { splitOff, takeOff, type Item } from './inventory/grid';
import { addItemToStash } from './market';
import { PROFILE, type MailMessage, type Profile } from './profile';
import type { ProfileResponse } from './protocol';

/*
 * Mail (features/mail.md): messages from the game, some carrying items or money, held in
 * the profile. Take-only: nothing goes in but what the game sends, and nothing in it
 * expires. Taking puts what fits in the stash and leaves the rest; the server does it,
 * at the profile version the client read.
 */

/** What a message is sent with: an id and read state are given here. */
export interface NewMail {
  at: number;
  title: string;
  text: string;
  items?: Item[];
  money?: number;
}

/** Sends a message: a new id, unread, newest last. Returns its id. */
export function sendMail(profile: Profile, m: NewMail): string {
  const mail = (profile.mail ??= []);
  let n = 0;
  for (const x of mail) n = Math.max(n, Number(x.id.slice(2)) || 0);
  const id = `m-${n + 1}`;
  mail.push({
    id,
    at: m.at,
    title: m.title,
    text: m.text,
    items: m.items ?? [],
    money: m.money ?? 0,
  });
  return id;
}

/**
 * Mails what a settle step had no room for (refit's spill: an item that grew past its
 * spot, or lost its slot, with the stash full), as one message. Nothing when it's empty.
 */
export function mailSpill(profile: Profile, spill: readonly Item[], at: number): void {
  if (!spill.length) return;
  const n = spill.length;
  sendMail(profile, {
    at,
    title: 'Items moved to Mail',
    text: `An update changed where ${n === 1 ? 'an item' : `${n} items`} of yours could go, and your stash had no room for ${n === 1 ? 'it' : 'them'}, so ${n === 1 ? 'it came' : 'they came'} here.`,
    items: [...spill],
  });
}

/** Whether a message still has items or money in it. */
export const hasAttachments = (m: MailMessage): boolean => m.items.length > 0 || m.money > 0;

/** How many messages want looking at: unread, or with something left to take (the top bar's badge). */
export function mailWaiting(profile: Profile): number {
  let n = 0;
  for (const m of profile.mail ?? []) if (!m.read || hasAttachments(m)) n++;
  return n;
}

const find = (profile: Profile, id: string): MailMessage | undefined =>
  profile.mail?.find((m) => m.id === id);

/** What a take moved: money, and items by how many went in. */
export interface MailTaken {
  money: number;
  items: number;
  /** Items left in the message for lack of room. */
  left: number;
}

/** POST /api/mail/take's reply: the profile, and what came out. */
export interface MailTakeResponse extends ProfileResponse {
  taken: MailTaken;
}

/**
 * Takes a message's attachments into the stash, page `page` first: one item by its index,
 * or everything with `index` left out. Money comes up to the profile's limit; items that
 * fit come in, the rest stay. Reads the message too. Returns why nothing could be taken,
 * or what was.
 */
export function takeMail(
  profile: Profile,
  items: ItemDb,
  id: string,
  index?: number,
  page = 0,
): string | MailTaken {
  const m = find(profile, id);
  if (!m) return 'no such message';
  if (index !== undefined && !m.items[index]) return 'no such item in the message';
  m.read = true;
  const taken: MailTaken = { money: 0, items: 0, left: 0 };
  const start = Math.max(0, Math.min(page, profile.stash.length - 1));
  if (index === undefined && m.money > 0) {
    const room = PROFILE.maxMoney - profile.money;
    taken.money = Math.min(room, m.money);
    profile.money += taken.money;
    m.money -= taken.money;
  }
  const keep: Item[] = [];
  m.items.forEach((item, i) => {
    const tried = index === undefined || i === index;
    // More than a stack (a migration's rounds) goes in a stack at a time; what doesn't
    // fit stays in the message.
    let moved = false;
    if (tried) {
      const stack = stackSize(itemDef(items, item.item));
      while (item.count > 0) {
        const n = Math.min(stack, item.count);
        const rest = { ...item };
        const piece = n < item.count ? splitOff(rest, n) : rest;
        if (!addItemToStash(profile, items, piece, start)) break;
        takeOff(item, n);
        moved = true;
      }
    }
    if (moved) taken.items++;
    if (item.count > 0) {
      keep.push(item);
      if (tried) taken.left++;
    }
  });
  m.items = keep;
  if (!taken.money && !taken.items) {
    if (taken.left) return 'no room in the stash';
    return m.money > 0 ? 'your money is at its limit' : 'nothing left to take';
  }
  return taken;
}

/** Marks a message read. */
export function readMail(profile: Profile, id: string): string | null {
  const m = find(profile, id);
  if (!m) return 'no such message';
  m.read = true;
  return null;
}

/** Deletes a message with nothing left in it. */
export function deleteMail(profile: Profile, id: string): string | null {
  const m = find(profile, id);
  if (!m) return 'no such message';
  if (hasAttachments(m)) return 'take what’s in it first';
  profile.mail = profile.mail!.filter((x) => x !== m);
  if (!profile.mail.length) delete profile.mail;
  return null;
}
