import { GIBIBYTE } from "@newstarters/talk-ui/format/storage";
import { describe, expect, it } from "vitest";
import type { CustomerSubscription } from "@/shared/http";
import { subscriptionChanges, subscriptionValues } from "./changes";

const BEFORE: CustomerSubscription = {
  customer: { id: "c1", name: "Sahel" },
  plan: { id: "p1", name: "Starter" },
  paidBy: "HAND",
  access: "FULL",
  paidUntil: "2027-03-01T10:00:00Z",
  readOnlyFrom: "2027-03-15T10:00:00Z",
  isCancelled: false,
  limits: { members: 12, storageBytes: null, recording: true },
  extraLimits: { members: 12, storageBytes: null },
  usage: { members: 3, storageBytes: 100, storageLevel: "NORMAL" },
};

describe("a change of the plan of a customer", () => {
  it("is nothing when the form is as before", () => {
    expect(
      subscriptionChanges(subscriptionValues(BEFORE), BEFORE),
    ).toBeUndefined();
  });

  it("has only what differs", () => {
    const values = {
      ...subscriptionValues(BEFORE),
      paidUntil: "2027-04-30",
      isCancelled: true,
    };
    expect(subscriptionChanges(values, BEFORE)).toEqual({
      paidUntil: "2027-04-30T23:59:59Z",
      isCancelled: true,
    });
  });

  it("replaces all extra limits when one of them changes", () => {
    const values = {
      ...subscriptionValues(BEFORE),
      membersChoice: "PLAN" as const,
      storageChoice: "OWN" as const,
      storage: 2,
    };
    expect(subscriptionChanges(values, BEFORE)).toEqual({
      extraLimits: { storageBytes: 2 * GIBIBYTE },
    });
  });
});
