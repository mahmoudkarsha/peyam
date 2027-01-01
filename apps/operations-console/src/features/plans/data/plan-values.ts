import { toDecimal, toMinor } from "@newstarters/talk-ui/format/money";
import { GIBIBYTE } from "@newstarters/talk-ui/format/storage";
import type { NewPlan, Plan, PlanChanges, PlanLimits } from "@/shared/http";
import type { PlanValues } from "./plan-schema";

/** What the form of a plan starts with: a new one, or the plan that is changed. */
export function valuesOf(plan: Plan | undefined): PlanValues {
  const price = plan?.price;
  return {
    name: plan?.name ?? "",
    description: plan?.description ?? "",
    price: price ? toDecimal(price.amountMinor, price.currency) : "",
    currency: price?.currency ?? "EUR",
    trialDays: plan?.trialDays ?? 14,
    members: plan?.limits.members ?? undefined,
    // Exact: a division by a power of two loses nothing, so an unchanged field gives the same bytes back.
    storage:
      typeof plan?.limits.storageBytes === "number"
        ? plan.limits.storageBytes / GIBIBYTE
        : undefined,
    recording: plan?.limits.recording ?? true,
    isVisible: plan?.isVisible ?? true,
  };
}

function limitsOf({ members, storage, recording }: PlanValues): PlanLimits {
  return {
    members: members ?? null,
    storageBytes: storage === undefined ? null : Math.round(storage * GIBIBYTE),
    recording,
  };
}

function priceOf({ price, currency }: PlanValues) {
  if (price === undefined || price === "" || currency === undefined)
    return undefined;
  const code = currency.toUpperCase();
  const amountMinor = toMinor(price, code);
  return amountMinor === undefined
    ? undefined
    : { amountMinor, currency: code };
}

/** The plan that is made from the form. */
export function newPlanOf(values: PlanValues): NewPlan {
  const price = priceOf(values);
  return {
    name: values.name,
    ...(values.description ? { description: values.description } : {}),
    ...(price ? { price } : {}),
    trialDays: values.trialDays,
    limits: limitsOf(values),
    isVisible: values.isVisible,
  };
}

/** The whole form as a change of the plan that was seen. What was emptied is `null`. */
export function changesOf(values: PlanValues, plan: Plan): PlanChanges {
  return {
    version: plan.version,
    name: values.name,
    description: values.description || null,
    price: priceOf(values) ?? null,
    trialDays: values.trialDays,
    limits: limitsOf(values),
    isVisible: values.isVisible,
  };
}

/** What the change takes from those who have the plan. */
export function lowers(
  values: Pick<PlanValues, "members" | "storage" | "recording">,
  { limits }: Plan,
): { limit: boolean; recording: boolean } {
  const below = (next: number | undefined, now: number | null) =>
    next !== undefined && (now === null || next < now);
  return {
    limit:
      below(values.members, limits.members) ||
      below(
        values.storage,
        limits.storageBytes === null ? null : limits.storageBytes / GIBIBYTE,
      ),
    recording: limits.recording && !values.recording,
  };
}
