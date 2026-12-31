import { type LimitName, LIMITS } from "./limits.js";
import type { LiveSettings } from "./live-settings.js";

/** The limits that count now. Ask each time: a super admin can change them at any moment. */
export class OperatorLimits {
  constructor(private readonly live: LiveSettings) {}

  of(name: LimitName): number {
    return this.live.stored.limits[name] ?? LIMITS[name].defaultValue;
  }
}
