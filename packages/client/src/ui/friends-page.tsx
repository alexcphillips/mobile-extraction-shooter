import {
  SOCIAL,
  type Friend,
  type FriendsResponse,
  type Party,
  type PartyResponse,
} from '@mes/shared';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AccountError } from '../account';
import { acceptFriend, askFriend, declineFriend, inviteFriend, unfriend } from '../social';
import { Avatar, friendLine, useFriends, watchFriendUrl } from './friends';
import { Button, Empty, ListRow, Panel, RowOpen, TopBar, type PageBar } from './kit';

/*
 * The friends page between raids (docs/coop.md, C1–C2): your friends with what they're
 * doing, requests either way, and adding someone by username. From here a friend can be
 * invited to your party (C3), as from the party drawer, which lists the friends online
 * (2026-11-10). Refreshed every SOCIAL.heartbeatMs while open.
 */

export function FriendsPage({
  party,
  onBack,
  bar,
  onParty,
}: {
  /** Your party, to show who's in it already. */
  party: Party | null;
  onBack: () => void;
  bar: PageBar;
  /** A party route's reply: the menu shows it at once. */
  onParty: (p: PartyResponse) => void;
}): ReactNode {
  const [notice, setNotice] = useState<string | null>(null);
  const [data, setData] = useFriends(setNotice);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  // Unfriending asks for a second tap.
  const [confirming, setConfirming] = useState<string | null>(null);
  // The row whose actions show under it: one at a time.
  const [opened, setOpened] = useState<string | null>(null);
  const toggle = (id: string): void => {
    setConfirming(null);
    setOpened((o) => (o === id ? null : id));
  };

  /** Runs a friends route, showing its reply, or why it was refused. */
  const run = useCallback(
    async (what: Promise<FriendsResponse>, done?: string) => {
      setBusy(true);
      try {
        setData(await what);
        setNotice(done ?? null);
        return true;
      } catch (err) {
        if (!(err instanceof AccountError)) throw err;
        setNotice(err.message);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [setData],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape' && !(e.target instanceof HTMLInputElement)) onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  const add = (e: FormEvent): void => {
    e.preventDefault();
    const username = name.trim();
    if (!username || busy) return;
    void run(askFriend(username), `Asked ${username}.`).then((ok) => ok && setName(''));
  };

  const invite = (f: Friend): void => {
    setBusy(true);
    inviteFriend(f.id)
      .then(
        (p) => {
          onParty(p);
          setNotice(`Invited ${f.username}. The invite lasts 5 minutes.`);
        },
        (err: unknown) => {
          if (!(err instanceof AccountError)) throw err;
          setNotice(err.message);
        },
      )
      .finally(() => setBusy(false));
  };

  const remove = (f: Friend): void => {
    if (confirming !== f.id) {
      setConfirming(f.id);
      return;
    }
    setConfirming(null);
    void run(unfriend(f.id), `${f.username} is no longer a friend.`);
  };

  const inMyParty = (id: string): boolean => !!party?.members.some((m) => m.id === id);
  const full = (party?.members.length ?? 1) >= SOCIAL.maxParty;

  return (
    <div className="raid stash friends" role="dialog" aria-label="Friends">
      <TopBar title="Friends" onBack={onBack} {...bar} />
      {notice && <p className="menu-notice">{notice}</p>}
      {/* Two panels: adding and requests, and your friends (UI-10: kit panels and rows). */}
      <div className="friends-layout">
        <Panel title="Add a friend" className="friends-panel">
          <form className="friends-add" onSubmit={add}>
            <input
              type="text"
              value={name}
              placeholder="Their username"
              aria-label="Username"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={20}
              onChange={(e) => setName(e.target.value)}
            />
            <Button submit disabled={busy || !name.trim()}>
              Add
            </Button>
          </form>
          <p className="friends-note">
            Or send them your party's invite link from the Party button on the menu.
          </p>
          {data && data.incoming.length > 0 && (
            <>
              <h3 className="friends-sub">Asking to be your friend</h3>
              <ul className="friends-list">
                {data.incoming.map((r) => (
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
                        <Button disabled={busy} onClick={() => void run(declineFriend(r.id))}>
                          Decline
                        </Button>
                        <Button
                          kind="main"
                          disabled={busy}
                          onClick={() =>
                            void run(acceptFriend(r.id), `${r.username} is a friend now.`)
                          }
                        >
                          Accept
                        </Button>
                      </RowOpen>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {data && data.outgoing.length > 0 && (
            <>
              <h3 className="friends-sub">Waiting for an answer</h3>
              <ul className="friends-list">
                {data.outgoing.map((r) => (
                  <li key={r.id}>
                    <ListRow
                      lead={<Avatar name={r.username} />}
                      name={r.username}
                      meta="Asked"
                      open={opened === r.id}
                      onClick={() => toggle(r.id)}
                    />
                    {opened === r.id && (
                      <RowOpen>
                        <Button disabled={busy} onClick={() => void run(declineFriend(r.id))}>
                          Take back
                        </Button>
                      </RowOpen>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
        <Panel
          title="Friends"
          meta={data && data.friends.length > 0 ? <b>{data.friends.length}</b> : undefined}
          className="friends-panel"
        >
          {!data && <Empty>Loading…</Empty>}
          {data && data.friends.length === 0 && (
            <Empty>No friends yet. Add one by their username.</Empty>
          )}
          {data && data.friends.length > 0 && (
            <ul className="friends-list">
              {data.friends.map((f) => (
                <li key={f.id}>
                  <ListRow
                    lead={<Avatar name={f.username} activity={f.activity} />}
                    name={f.username}
                    meta={friendLine(f, party)}
                    dim={f.activity === 'offline'}
                    open={opened === f.id}
                    onClick={() => toggle(f.id)}
                  />
                  {opened === f.id && (
                    <RowOpen>
                      {confirming === f.id ? (
                        <>
                          <span className="friends-note">Remove {f.username} as a friend?</span>
                          <Button onClick={() => setConfirming(null)}>Cancel</Button>
                          <Button kind="danger" disabled={busy} onClick={() => remove(f)}>
                            Remove
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button disabled={busy} onClick={() => remove(f)}>
                            Remove
                          </Button>
                          {watchFriendUrl(f) && (
                            <Button onClick={() => location.assign(watchFriendUrl(f)!)}>
                              Watch
                            </Button>
                          )}
                          {!inMyParty(f.id) && (
                            <Button
                              kind="main"
                              disabled={busy || full}
                              title={full ? 'Your party is full' : undefined}
                              onClick={() => invite(f)}
                            >
                              Invite to party
                            </Button>
                          )}
                        </>
                      )}
                    </RowOpen>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
