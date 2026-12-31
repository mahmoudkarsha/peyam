import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type PlatformSwitches,
  PlatformSwitchStore,
  type StoredSwitches,
} from "@/shared/operator-settings/stores/platform-switch-store.js";
import { ConsoleLog } from "../../../shared/console-log.js";

/** The switches for everybody. */
@Injectable()
export class PlatformSettingsService {
  constructor(
    private readonly settings: PlatformSwitchStore,
    private readonly log: ConsoleLog,
    private readonly uow: UnitOfWork,
  ) {}

  async get(): Promise<StoredSwitches> {
    return this.uow.run(async () => this.settings.find());
  }

  /** Changes what is sent. It counts from the next request. */
  async change(changes: Partial<PlatformSwitches>): Promise<StoredSwitches> {
    return this.uow.run(async () => {
      const before = await this.settings.findAndHold();
      const changed = (
        Object.keys(changes) as (keyof PlatformSwitches)[]
      ).filter(
        (name) => changes[name] !== undefined && changes[name] !== before[name],
      );
      if (changed.length === 0) return before;
      const after = Object.fromEntries(changed.map((n) => [n, changes[n]]));
      await this.settings.change(after);
      await this.log.record({
        action: "platform-settings.updated",
        before: Object.fromEntries(changed.map((n) => [n, before[n]])),
        metadata: after,
      });
      return this.settings.find();
    });
  }
}
