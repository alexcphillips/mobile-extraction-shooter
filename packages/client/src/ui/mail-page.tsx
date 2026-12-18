import { hasAttachments, itemDef, itemSize, type ItemDb, type MailMessage } from '@mes/shared';
import { useEffect, useState, type ReactNode } from 'react';
import { itemPortrait } from '../render/item-portrait';
import { Button, Empty, InventoryTile, ListRow, Money, Panel, TopBar, type PageBar } from './kit';
import { colorOf } from './levels';

/** A message's day, or its time when it came today. */
function when(at: number): string {
  const d = new Date(at);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** What a message still holds, for its row: "3 items · $1,200", or nothing. */
function holds(m: MailMessage): ReactNode {
  if (!hasAttachments(m)) return undefined;
  const n = m.items.length;
  return (
    <>
      {n > 0 && `${n} item${n === 1 ? '' : 's'}`}
      {n > 0 && m.money > 0 && ' · '}
      {m.money > 0 && <Money amount={m.money} />}
    </>
  );
}

const CELL = 48;

/**
 * The Mail page (features/mail.md): messages newest first, unread ones marked; opening one
 * reads it. A message's items show as tiles, each tapped to take it; Take all brings the
 * items and the money, as many items as fit; Delete removes a message once it's empty.
 * Every change is the server's (the mail routes); `onTake`, `onRead` and `onDelete` call
 * them and reopen the stash on the reply.
 */
export function MailPage({
  items,
  mail,
  notice,
  bar,
  onBack,
  onTake,
  onRead,
  onDelete,
}: {
  items: ItemDb;
  mail: readonly MailMessage[];
  notice: string | null;
  bar: PageBar;
  onBack: () => void;
  onTake: (m: MailMessage, index?: number) => Promise<void>;
  onRead: (m: MailMessage) => Promise<void>;
  onDelete: (m: MailMessage) => Promise<void>;
}): ReactNode {
  const shown = [...mail].reverse();
  const [openId, setOpenId] = useState<string | null>(shown[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const open = shown.find((m) => m.id === openId) ?? shown[0] ?? null;

  const run = (p: Promise<void>): void => {
    setBusy(true);
    void p.finally(() => setBusy(false));
  };
  // The open message is read: the one opened on arrival too.
  const unread = open && !open.read ? open : null;
  useEffect(() => {
    if (!unread) return;
    void onRead(unread);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread?.id]);

  return (
    <div className="raid stash mail" role="dialog" aria-label="Mail">
      <TopBar title="Mail" onBack={onBack} current="mail" {...bar} />
      {notice && <p className="menu-notice">{notice}</p>}
      <div className="mail-layout">
        <Panel title="Messages" className="mail-panel">
          {shown.length ? (
            <ul className="mail-list">
              {shown.map((m) => (
                <li key={m.id}>
                  <ListRow
                    lead={<span className={`mail-dot${m.read ? '' : ' is-new'}`} />}
                    name={m.title}
                    meta={holds(m) ?? 'Empty'}
                    value={when(m.at)}
                    open={m.id === openId}
                    onClick={() => setOpenId(m.id)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No mail. Items the game gives back come here.</Empty>
          )}
        </Panel>
        {open && (
          <Panel title={open.title} className="mail-panel">
            <p className="mail-when">{when(open.at)}</p>
            <p className="mail-text">{open.text}</p>
            {open.items.length > 0 && (
              <div className="mail-items" aria-label="Attached items">
                {open.items.map((item, i) => {
                  const def = itemDef(items, item.item);
                  const [w, h] = itemSize(items, item);
                  return (
                    <button
                      key={i}
                      type="button"
                      className="mail-item"
                      disabled={busy}
                      title={`Take ${def.name}`}
                      onClick={() => run(onTake(open, i))}
                    >
                      <InventoryTile
                        name={def.name}
                        shortName={def.shortName}
                        count={item.count}
                        w={w}
                        h={h}
                        cell={CELL}
                        rarity={colorOf(def)}
                        art={itemPortrait(items, item)}
                        found={item.found}
                        style={{ width: w * CELL, height: h * CELL }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
            {open.money > 0 && (
              <p className="mail-money">
                <Money amount={open.money} />
              </p>
            )}
            <div className="mail-actions">
              {hasAttachments(open) ? (
                <Button kind="main" disabled={busy} onClick={() => run(onTake(open))}>
                  Take all
                </Button>
              ) : (
                <Button disabled={busy} onClick={() => run(onDelete(open))}>
                  Delete
                </Button>
              )}
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
