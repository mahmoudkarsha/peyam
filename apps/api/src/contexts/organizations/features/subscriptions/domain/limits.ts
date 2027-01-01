/** What a plan allows. `null` is unlimited. Each new kind of limit is code: somebody has to ask for it. */
export interface PlanLimits {
  /** People in all organizations of the customer together. */
  readonly members: number | null;
  /** Files, pictures and recordings together. */
  readonly storageBytes: number | null;
  readonly recording: boolean;
}

/** What one customer has instead of the limits of the plan. What is missing is as in the plan. */
export type ExtraLimits = Partial<PlanLimits>;

/** What a customer uses. */
export interface Usage {
  readonly members: number;
  readonly storageBytes: number;
}

/** A limit that is in the way, as the contract names it. */
export interface PlanLimit {
  readonly name: "MEMBERS" | "STORAGE_BYTES";
  readonly value: number;
}

/** What counts for a customer. */
export function limitsWith(plan: PlanLimits, extra: ExtraLimits): PlanLimits {
  return { ...plan, ...extra };
}

/** Whether any limit would be lower than now. Then the change waits until the paid time is over. */
export function isSmaller(now: PlanLimits, then: PlanLimits): boolean {
  return (
    isLower(then.members, now.members) ||
    isLower(then.storageBytes, now.storageBytes) ||
    (now.recording && !then.recording)
  );
}

/** The first limit that the customer is above. */
export function exceededIn(
  limits: PlanLimits,
  usage: Usage,
): PlanLimit | undefined {
  if (limits.members !== null && usage.members > limits.members)
    return { name: "MEMBERS", value: limits.members };
  if (limits.storageBytes !== null && usage.storageBytes > limits.storageBytes)
    return { name: "STORAGE_BYTES", value: limits.storageBytes };
  return undefined;
}

function isLower(a: number | null, b: number | null): boolean {
  return a !== null && (b === null || a < b);
}
