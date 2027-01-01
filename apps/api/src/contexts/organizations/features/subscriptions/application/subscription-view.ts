import type { PlanLimits } from "../domain/limits.js";
import { type Access, accessOf, readOnlyFrom } from "../domain/paid-time.js";
import { type StorageLevel, storageLevelOf } from "../domain/storage-level.js";
import { limitsOf } from "../domain/subscription.js";
import type { SubscriptionRecord } from "./ports/subscription.repository.js";

/** A subscription with what follows from it at this moment. */
export interface SubscriptionView extends SubscriptionRecord {
  readonly access: Access;
  readonly readOnlyFrom: Date;
  /** The plan with the extra limits. */
  readonly limits: PlanLimits;
  readonly storageLevel: StorageLevel;
}

/** Works out the rest. */
export function viewOf(
  record: SubscriptionRecord,
  now: Date,
): SubscriptionView {
  const limits = limitsOf(record);
  return {
    ...record,
    access: accessOf(record, now),
    readOnlyFrom: readOnlyFrom(record),
    limits,
    storageLevel: storageLevelOf(
      record.usage.storageBytes,
      limits.storageBytes,
    ),
  };
}
