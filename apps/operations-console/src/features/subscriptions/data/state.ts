import type { CustomerSubscription } from "@/shared/http";

/** Where a customer stands, as one word. */
export type PlanState = "TRIAL" | "PAID" | "NOTICE" | "READ_ONLY";

/** From what the API says of the access and of how it is paid. */
export function stateOf({
  access,
  paidBy,
}: Pick<CustomerSubscription, "access" | "paidBy">): PlanState {
  if (access === "READ_ONLY") return "READ_ONLY";
  if (access === "REMINDER") return "NOTICE";
  return paidBy === "TRIAL" ? "TRIAL" : "PAID";
}
