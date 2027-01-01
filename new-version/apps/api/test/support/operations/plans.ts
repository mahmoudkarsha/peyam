import { randomUUID } from "node:crypto";
import type { Person } from "../people.js";

export const PLANS = "/v1/operations/plans";
export const SUBSCRIPTIONS = "/v1/operations/subscriptions";
export const PAYMENTS = "/v1/operations/payments";

/** The plans of a new installation. */
export const STARTER = "0193a000-0000-7000-8000-000000000001";
export const BUSINESS = "0193a000-0000-7000-8000-000000000002";
export const ENTERPRISE = "0193a000-0000-7000-8000-000000000003";

/** A plan, as the operations console gets it. */
export interface PlanAnswer {
  readonly id: string;
  readonly name: string;
  readonly version: number;
  readonly isDefault: boolean;
  readonly customerCount: number;
}

/** What a super admin types in for a plan. */
export const newPlan = (more: object = {}) => ({
  name: `Plan ${randomUUID()}`,
  trialDays: 14,
  limits: { members: 5, storageBytes: 1000, recording: true },
  isVisible: true,
  ...more,
});

export async function makePlan(
  admin: Person,
  more: object = {},
): Promise<PlanAnswer> {
  return (await admin.post(PLANS, newPlan(more)).expect(201))
    .body as PlanAnswer;
}
