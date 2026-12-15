import { useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

/*
 * Finding a raid (docs/coop.md C18): shown while the player waits in the queue, with how
 * many are waiting and a button to leave. Uses the sign-in screen's place and look.
 */

export interface QueueScreen {
  /** How many players are waiting now. */
  waiting(players: number): void;
  close(): void;
}

export function showQueue(
  container: HTMLElement,
  raidName: string,
  onLeave: () => void,
): QueueScreen {
  const root = createRoot(container);
  container.hidden = false;
  let set: (n: number) => void = () => {};
  let left = false;
  function Screen(): ReactNode {
    const [players, setPlayers] = useState<number | null>(null);
    const [leaving, setLeaving] = useState(false);
    useEffect(() => {
      set = setPlayers;
    }, []);
    return (
      <div className="account">
        <div className="account-card" role="status" aria-label="Finding a raid">
          <h1>Extraction</h1>
          <h2>Finding a raid: {raidName}</h2>
          <p className="account-text">
            {players === null
              ? 'Joining the queue…'
              : players > 1
                ? `${players} players waiting. The raid starts when it's full, or soon with whoever's here; AI fills the rest.`
                : "You're first in. The raid starts soon with whoever joins; AI fills the rest."}
          </p>
          <button
            type="button"
            disabled={leaving}
            onClick={() => {
              if (left) return;
              left = true;
              setLeaving(true);
              onLeave();
            }}
          >
            {leaving ? 'Leaving…' : 'Leave the queue'}
          </button>
        </div>
      </div>
    );
  }
  root.render(<Screen />);
  return {
    waiting: (n) => set(n),
    close: () => {
      root.unmount();
      container.hidden = true;
    },
  };
}
