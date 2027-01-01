import type { LimitName } from "@/shared/operator-settings/limits.js";
import type { LiveSettings } from "@/shared/operator-settings/live-settings.js";
import { OperatorLimits } from "@/shared/operator-settings/operator-limits.js";

/** The limits without an app, for unit tests. What is changed in `stored` counts from the next question on. */
export function limitsOf(
  stored: Partial<Record<LimitName, number>>,
): OperatorLimits {
  const live = { stored: { limits: stored } } as unknown as LiveSettings;
  return new OperatorLimits(live);
}
