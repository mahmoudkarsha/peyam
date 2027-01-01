import { GIBIBYTE } from "@newstarters/talk-ui/format/storage";
import { describe, expect, it } from "vitest";
import type { Plan } from "@/shared/http";
import { changesOf, lowers, newPlanOf, valuesOf } from "./plan-values";

const PLAN: Plan = {
  id: "p1",
  name: "Starter",
  price: { amountMinor: 1999, currency: "EUR" },
  trialDays: 14,
  limits: { members: 10, storageBytes: 10 * GIBIBYTE, recording: true },
  isVisible: true,
  isDefault: true,
  customerCount: 3,
  version: 4,
};

describe("the form of a plan", () => {
  it("gives back what it was filled with", () => {
    expect(changesOf(valuesOf(PLAN), PLAN)).toEqual({
      version: 4,
      name: "Starter",
      description: null,
      price: PLAN.price,
      trialDays: 14,
      limits: PLAN.limits,
      isVisible: true,
    });
  });

  it("takes an empty limit for none, and an empty price away", () => {
    const empty = {
      ...valuesOf(PLAN),
      price: "",
      members: undefined,
      storage: undefined,
    };
    expect(newPlanOf(empty)).not.toHaveProperty("price");
    expect(changesOf(empty, PLAN)).toMatchObject({
      price: null,
      limits: { members: null, storageBytes: null },
    });
  });

  it("sees what a change takes from customers", () => {
    const values = valuesOf(PLAN);
    expect(lowers(values, PLAN)).toEqual({ limit: false, recording: false });
    expect(lowers({ ...values, members: 5 }, PLAN).limit).toBe(true);
    expect(lowers({ ...values, members: undefined }, PLAN).limit).toBe(false);
    expect(lowers({ ...values, recording: false }, PLAN).recording).toBe(true);
  });
});
