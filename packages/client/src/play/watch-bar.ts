import type { EntityId } from '@mes/shared';

/*
 * The strip a watcher sees over someone's raid (docs/coop.md, Phase 7): whose view it is, a
 * way to change to another of your party still in it, and a way out. The only thing on the
 * screen that is the watcher's own; the rest is the watched player's HUD.
 */

/** What the bar needs of the watcher's connection (CoopGuest). */
interface Watching {
  watching: { who: EntityId; can: EntityId[] } | null;
  swap(who: EntityId): void;
}

export class WatchBar {
  private readonly root = document.createElement('div');
  private readonly label = document.createElement('span');
  private readonly next = document.createElement('button');
  private shown = '';
  private who: EntityId = -1;

  constructor(parent: HTMLElement, private readonly guest: Watching, leave: () => void) {
    this.root.id = 'watch-bar';
    this.next.type = 'button';
    this.next.addEventListener('click', () => {
      const to = this.others()[0];
      if (to !== undefined) this.guest.swap(to);
    });
    const out = document.createElement('button');
    out.type = 'button';
    out.textContent = 'Stop watching';
    out.addEventListener('click', leave);
    this.root.append(this.label, this.next, out);
    parent.append(this.root);
    document.body.classList.add('watching');
  }

  /** Those the watcher could change to, starting after the one watched, so Next goes round. */
  private others(): EntityId[] {
    const can = this.guest.watching?.can ?? [];
    const at = can.indexOf(this.who);
    return [...can.slice(at + 1), ...can.slice(0, Math.max(at, 0))].filter((id) => id !== this.who);
  }

  /** After a tick: who is watched now, and who's next. Touches the page only on a change. */
  update(who: EntityId, names: ReadonlyMap<number, string>): void {
    this.who = who;
    const to = this.others()[0];
    const shown = `${who}:${to ?? ''}`;
    if (shown === this.shown) return;
    this.shown = shown;
    this.label.textContent = `Watching ${names.get(who) ?? 'a friend'}`;
    this.next.hidden = to === undefined;
    if (to !== undefined) this.next.textContent = `Next: ${names.get(to) ?? 'party'}`;
  }

  remove(): void {
    this.root.remove();
    document.body.classList.remove('watching');
  }
}
