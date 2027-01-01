/**
 * Holds messages back while the app takes nothing new. The few that arrived already wait here. They stay unconfirmed, so
 * nothing is lost when the app ends.
 */
export class Intake {
  private closed = false;
  private pausing?: { ended: Promise<void>; end: () => void } | undefined;

  pause(): void {
    if (this.pausing !== undefined) return;
    let end = () => {};
    const ended = new Promise<void>((resolve) => {
      end = resolve;
    });
    this.pausing = { ended, end };
  }

  resume(): void {
    this.pausing?.end();
    this.pausing = undefined;
  }

  /** The app stops. What waits here is given back. */
  close(): void {
    this.closed = true;
    this.resume();
  }

  /** Waits while it is paused. False when the message must be given back. */
  async mayStart(): Promise<boolean> {
    while (this.pausing !== undefined && !this.closed) await this.pausing.ended;
    return !this.closed;
  }
}
