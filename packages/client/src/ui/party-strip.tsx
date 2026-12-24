import { SOCIAL, type Friend, type FriendsResponse, type PartyResponse } from '@mes/shared';
import { useState, type ReactNode } from 'react';
import { AccountError } from '../account';
import {
  acceptFriend,
  acceptInvite,
  declineFriend,
  declineInvite,
  deviceKind,
  inviteFriend,
  joinLink,
  kickMember,
  leaveParty,
  makeParty,
} from '../social';
import { Avatar, friendLine, useFriends, watchFriendUrl } from './friends';
import { Button, Empty, ListRow, RowOpen } from './kit';

/*
 * The party drawer on the main menu (docs/coop.md, C3): invites to you, then the squad as
 * its places: you, the members with their ready state (ready is the raid button), and an
 * Invite in each open place, which shares the invite link. The leader taps a member to
 * remove them. Each action's reply is the party as it is now, shown at once. Under it,
 * your friends online, each with Invite (one tap), and friend requests to answer, so
 * inviting needs no trip to the friends page; leave and manage friends at the foot.
 */

/** Online before in a raid, then by name. */
const RANK: Record<Friend['activity'], number> = { menu: 0, raid: 1, offline: 2 };

/**
 * Shares the link: the share sheet on a phone, else copied (a PC often has no share sheet).
 * Resolves with what to tell the player.
 */
async function shareLink(url: string): Promise<string> {
  if (deviceKind() === 'phone' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Join my party', url });
      return 'Invite link sent.';
    } catch (err) {
      // Closing the share sheet isn't a failure.
      if (err instanceof DOMException && err.name === 'AbortError') return '';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'Invite link copied. Send it to a friend: it joins your party once they sign in.';
  } catch {
    // No clipboard outside HTTPS (a phone on the dev server over the LAN): show it.
    return `Send a friend this link: ${url}`;
  }
}

export function PartyStrip({
  party: res,
  me,
  onParty,
  onNotice,
  onFriends,
  focus = null,
}: {
  party: PartyResponse | null;
  /** Your username (unique, so it finds you among the members). */
  me: string;
  onParty: (p: PartyResponse) => void;
  onNotice: (text: string | null) => void;
  /** Opens the friends page, to add or remove friends. */
  onFriends: () => void;
  /** A member to open at once (tapped on the lobby's stage). */
  focus?: string | null;
}): ReactNode {
  const [busy, setBusy] = useState(false);
  const [friends, setFriends] = useFriends(onNotice);
  // Who you've invited while the drawer's been open, so their + reads "Invited".
  const [invited, setInvited] = useState<ReadonlySet<string>>(new Set());
  // The row whose actions show under it: one at a time.
  const [opened, setOpened] = useState<string | null>(focus);
  const toggle = (id: string): void => setOpened((o) => (o === id ? null : id));
  const party = res?.party ?? null;
  const invites = res?.invites ?? [];
  const mine = party?.members.find((m) => m.username === me);
  const leader = !!party && !!mine && party.leader === mine.id;

  const act = (what: () => Promise<PartyResponse>, done?: string): void => {
    if (busy) return;
    setBusy(true);
    what()
      .then(
        (p) => {
          onParty(p);
          if (done !== undefined) onNotice(done);
        },
        (err: unknown) => {
          if (!(err instanceof AccountError)) throw err;
          onNotice(err.message);
        },
      )
      .finally(() => setBusy(false));
  };

  const invite = (): void => {
    if (busy) return;
    setBusy(true);
    (party ? Promise.resolve(res!) : makeParty())
      .then(async (p) => {
        onParty(p);
        const text = await shareLink(joinLink(p.party!.code));
        if (text) onNotice(text);
      })
      .catch((err: unknown) => {
        if (!(err instanceof AccountError)) throw err;
        onNotice(err.message);
      })
      .finally(() => setBusy(false));
  };

  const inviteOne = (f: Friend): void => {
    if (busy) return;
    setBusy(true);
    inviteFriend(f.id)
      .then(
        (p) => {
          onParty(p);
          setInvited((s) => new Set(s).add(f.id));
          onNotice(`Invited ${f.username}. The invite lasts 5 minutes.`);
        },
        (err: unknown) => {
          if (!(err instanceof AccountError)) throw err;
          onNotice(err.message);
        },
      )
      .finally(() => setBusy(false));
  };

  const answer = (what: () => Promise<FriendsResponse>, done?: string): void => {
    if (busy) return;
    setBusy(true);
    what()
      .then(
        (r) => {
          setFriends(r);
          if (done) onNotice(done);
        },
        (err: unknown) => {
          if (!(err instanceof AccountError)) throw err;
          onNotice(err.message);
        },
      )
      .finally(() => setBusy(false));
  };

  const inParty = (id: string): boolean => !!party?.members.some((m) => m.id === id);
  const full = (party?.members.length ?? 1) >= SOCIAL.maxParty;
  const others = (friends?.friends ?? []).filter((f) => !inParty(f.id));
  const online = others
    .filter((f) => f.activity !== 'offline')
    .sort((a, b) => RANK[a.activity] - RANK[b.activity] || a.username.localeCompare(b.username));
  const offline = others.length - online.length;
  const requests = friends?.incoming ?? [];

  const members = party?.members ?? [];
  const free = Math.max(0, SOCIAL.maxParty - Math.max(1, members.length));
  const picked = members.find((m) => m.id === opened);
  const kickable = (name: string): boolean => leader && name !== me;

  return (
    <div className="party">
      {invites.map((i) => (
        <div key={i.id} className="party-invite" role="alert">
          <span>
            <b>{i.username}</b> invited you to their party
            {i.size > 1 ? ` (${i.size} in it)` : ''}.
          </span>
          <Button disabled={busy} onClick={() => act(() => declineInvite(i.id))}>
            Decline
          </Button>
          <Button
            kind="main"
            disabled={busy}
            onClick={() => act(() => acceptInvite(i.id), `You're in ${i.username}'s party.`)}
          >
            Join
          </Button>
        </div>
      ))}
      <section aria-label="Party">
        <h3 className="friends-sub">
          Squad
          <span className="party-count">
            {' '}
            · {Math.max(1, members.length)}/{SOCIAL.maxParty}
          </span>
        </h3>
        <ul className="party-slots">
          {/* Alone there's no party yet: you, in the first place. */}
          {!party && (
            <li>
              <div className="party-slot is-you">
                <Avatar name={me} />
                <span className="party-slot-text">
                  <span className="party-slot-name">{me}</span>
                  <span className="party-slot-meta">You</span>
                </span>
              </div>
            </li>
          )}
          {members.map((m) => {
            const you = m.username === me;
            const kick = leader && !you;
            const state = m.ready ? 'Ready' : m.online ? 'Not ready' : 'Away';
            const inside = (
              <>
                <Avatar name={m.username} />
                <span className="party-slot-text">
                  <span className="party-slot-name">
                    {m.id === party!.leader && (
                      <span className="party-leader" title="Leader">
                        ★{' '}
                      </span>
                    )}
                    {m.username}
                  </span>
                  <span className={`party-slot-meta${m.ready ? ' party-ready' : ''}`}>
                    {you
                      ? `You · ${state}`
                      : `${state}${m.device ? ` · ${m.device === 'pc' ? 'PC' : 'phone'}` : ''}`}
                  </span>
                </span>
              </>
            );
            const cls = `party-slot${you ? ' is-you' : ''}${m.online ? '' : ' is-away'}${opened === m.id ? ' is-open' : ''}`;
            return (
              <li key={m.id}>
                {kick ? (
                  <button
                    type="button"
                    className={cls}
                    aria-expanded={opened === m.id}
                    onClick={() => toggle(m.id)}
                  >
                    {inside}
                  </button>
                ) : (
                  <div className={cls}>{inside}</div>
                )}
              </li>
            );
          })}
          {Array.from({ length: free }, (_, i) => (
            <li key={`free-${i}`}>
              <button
                type="button"
                className="party-slot is-free"
                disabled={busy}
                onClick={invite}
              >
                <span className="party-slot-plus" aria-hidden="true">
                  +
                </span>
                <span className="party-slot-text">
                  <span className="party-slot-name">Invite</span>
                  <span className="party-slot-meta">Share a link</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {picked && kickable(picked.username) && (
          <RowOpen>
            <span className="friends-note">{picked.username}</span>
            <Button disabled={busy} onClick={() => act(() => kickMember(picked.id))}>
              Remove from party
            </Button>
          </RowOpen>
        )}
      </section>
      <section className="party-friends" aria-label="Friends">
        <h3 className="friends-sub party-head">
          <span>
            Friends online{friends && <span className="party-count"> · {online.length}</span>}
          </span>
          {offline > 0 && <span className="party-offline">{offline} offline</span>}
        </h3>
        {(requests.length > 0 || online.length > 0) && (
          <ul className="friends-list">
            {requests.map((r) => (
              <li key={r.id}>
                <ListRow
                  lead={<Avatar name={r.username} />}
                  name={r.username}
                  meta="Wants to be your friend"
                  open={opened === r.id}
                  onClick={() => toggle(r.id)}
                />
                {opened === r.id && (
                  <RowOpen>
                    <Button disabled={busy} onClick={() => answer(() => declineFriend(r.id))}>
                      Decline
                    </Button>
                    <Button
                      kind="main"
                      disabled={busy}
                      onClick={() =>
                        answer(() => acceptFriend(r.id), `${r.username} is a friend now.`)
                      }
                    >
                      Accept
                    </Button>
                  </RowOpen>
                )}
              </li>
            ))}
            {online.map((f) => (
              <li key={f.id}>
                <ListRow
                  lead={<Avatar name={f.username} activity={f.activity} />}
                  name={f.username}
                  meta={friendLine(f, party)}
                  value={
                    invited.has(f.id) ? (
                      <span className="party-invited">Invited</span>
                    ) : f.activity === 'menu' ? (
                      <Button
                        disabled={busy || full}
                        title={full ? 'Your party is full' : undefined}
                        onClick={() => inviteOne(f)}
                      >
                        Invite
                      </Button>
                    ) : watchFriendUrl(f) ? (
                      <Button onClick={() => location.assign(watchFriendUrl(f)!)}>Watch</Button>
                    ) : undefined
                  }
                />
              </li>
            ))}
          </ul>
        )}
        {!friends && <Empty>Loading…</Empty>}
        {friends && online.length === 0 && requests.length === 0 && (
          <Empty>
            {friends.friends.length
              ? 'None of your friends are online. An open place above shares an invite link.'
              : 'No friends yet. Add one by their username, or share an invite link.'}
          </Empty>
        )}
      </section>
      <div className="party-buttons">
        {party && (
          <Button disabled={busy} onClick={() => act(leaveParty, 'You left the party.')}>
            Leave party
          </Button>
        )}
        <span className="raid-spacer" />
        <Button disabled={busy} onClick={onFriends}>
          Manage friends
        </Button>
      </div>
    </div>
  );
}
