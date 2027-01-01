/** Tells work without an end, such as a stream of news, that the app was asked to stop (PROD-STOP-01d). */
export class StopSignal {
  private readonly controller = new AbortController();

  /** Aborted as soon as the app is asked to stop. */
  get signal(): AbortSignal {
    return this.controller.signal;
  }

  send(): void {
    this.controller.abort();
  }
}
