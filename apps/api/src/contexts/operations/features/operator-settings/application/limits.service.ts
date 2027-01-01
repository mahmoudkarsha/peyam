import { Injectable } from "@nestjs/common";
import { type LimitName, LIMITS } from "@/shared/operator-settings/limits.js";
import { LiveSettings } from "@/shared/operator-settings/live-settings.js";
import { OperatorLimits } from "@/shared/operator-settings/operator-limits.js";
import {
  LimitStore,
  type StoredLimits,
} from "@/shared/operator-settings/stores/limit-store.js";
import { ConsoleLog } from "../../../shared/console-log.js";
import {
  type LimitChange,
  type LimitChanges,
  limitChanges,
} from "../domain/platform-limits.js";

/** A limit as the console shows it. */
export interface LimitOverview {
  readonly value: number;
  readonly defaultValue: number;
  readonly minimum: number;
  readonly maximum: number;
  /** Whether a super admin set it. */
  readonly changed: boolean;
}

/** The limits of the platform. */
@Injectable()
export class LimitsService {
  constructor(
    private readonly stored: LimitStore,
    private readonly limits: OperatorLimits,
    private readonly log: ConsoleLog,
    private readonly live: LiveSettings,
  ) {}

  /** What counts now, also when another process has just changed it. */
  async get(): Promise<Record<LimitName, LimitOverview>> {
    await this.live.refresh();
    const { limits } = this.live.stored;
    const overview = (name: LimitName): LimitOverview => ({
      ...LIMITS[name],
      value: this.limits.of(name),
      changed: limits[name] !== undefined,
    });
    return { addressRequestsPerMinute: overview("addressRequestsPerMinute") };
  }

  /** Changes what is sent. It counts in this process when this ends, and in the others within seconds. */
  async change(sent: LimitChanges): Promise<Record<LimitName, LimitOverview>> {
    await this.log.change("limits", async () => {
      const before = await this.stored.all();
      const changes = limitChanges(sent, before);
      if (changes.length === 0) return;
      for (const { name, to } of changes)
        // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
        await this.stored.set(name, to);
      await this.record(changes, before);
    });
    return this.get();
  }

  private async record(changes: readonly LimitChange[], before: StoredLimits) {
    const values = (valueOf: (change: LimitChange) => number | null) =>
      Object.fromEntries(
        changes.map((c) => [c.name, valueOf(c) ?? LIMITS[c.name].defaultValue]),
      );
    await this.log.record({
      action: "platform-limits.updated",
      before: values(({ name }) => before[name] ?? null),
      metadata: {
        ...values(({ to }) => to),
        backToDefault: changes
          .filter(({ to }) => to === null)
          .map(({ name }) => name),
      },
    });
  }
}
