/**
 * The use button on a quest spot: a press starts it, and it goes on for as long as the button
 * stays down on that same spot. Judged from the button alone, never from the character's
 * `questing`: in a raid on the server that comes back a round trip late, and an input sent
 * meanwhile without the hold lets go, so the spot starts over and never finishes.
 */
export class SpotHold {
  private marker: string | null = null;

  /** Once a tick, with the spot in reach (or null): whether the button is on it. */
  update(marker: string | null, pressed: boolean, down: boolean): boolean {
    if (marker === null) this.marker = null;
    else if (pressed) this.marker = marker;
    else if (!down || this.marker !== marker) this.marker = null;
    return this.marker !== null;
  }
}
