import { Logger } from "@nestjs/common";
import type { StoredSettings } from "./stored-settings.js";

/** How old the settings of a process can be. */
const LOOK_MS = 2000;

/**
 * What super admins changed, as this process knows it. Each process looks every two seconds, so a change counts everywhere without a
 * restart, and nobody has to be told. While the database can't be read, the last known values go on counting.
 */
export class LiveSettings {
  private readonly logger = new Logger(LiveSettings.name);
  private reading: Promise<void> = Promise.resolve();
  private timer?: NodeJS.Timeout;
  private isBroken = false;
  private hasStopped = false;

  private constructor(
    private readonly read: () => Promise<StoredSettings>,
    private known: StoredSettings,
  ) {}

  /** Reads them once, and goes on looking. As without its other tables, the app doesn't start when it can't read these. */
  static async start(
    read: () => Promise<StoredSettings>,
  ): Promise<LiveSettings> {
    const settings = new LiveSettings(read, await read());
    settings.lookLater();
    return settings;
  }

  get stored(): StoredSettings {
    return this.known;
  }

  /** Looks now. After a change in this process, so that the next request already sees it. */
  async refresh(): Promise<void> {
    // After the look that is running: that one may have begun before the change.
    this.reading = this.reading.then(async () => this.look());
    return this.reading;
  }

  async stop(): Promise<void> {
    this.hasStopped = true;
    clearTimeout(this.timer);
    await this.reading;
  }

  private lookLater(): void {
    if (this.hasStopped) return;
    this.timer = setTimeout(() => {
      void this.refresh().then(() => {
        this.lookLater();
      });
    }, LOOK_MS).unref();
  }

  private async look(): Promise<void> {
    try {
      this.known = await this.read();
      if (this.isBroken) this.logger.log("the settings can be read again");
      this.isBroken = false;
    } catch (error) {
      // Once, and not every two seconds.
      if (!this.isBroken)
        this.logger.warn(
          { err: error },
          "the settings can't be read, the last known ones go on counting",
        );
      this.isBroken = true;
    }
  }
}
