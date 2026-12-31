import { describe, expect, it } from "vitest";
import { Standing } from "./standing.js";
import {
  OrganizationWasSuspended,
  SuspensionWasLifted,
} from "./standing.events.js";

const at = new Date("2026-01-02T03:04:05Z");

describe("the standing of an organization", () => {
  it("replaces the reason when suspended again", () => {
    const suspended = Standing.ofNew("organization-1");

    suspended.suspend("First", at);
    suspended.suspend("Second", at);

    expect(suspended.state.suspension).toEqual({ at, reason: "Second" });
    expect(suspended.takeEvents()).toContainEqual(
      new OrganizationWasSuspended("Second", at),
    );
  });

  it("lifts a suspension, and only one that is there", () => {
    const lifted = Standing.ofNew("organization-1");
    lifted.lift(at);
    expect(lifted.takeEvents()).toEqual([]);

    lifted.suspend("Fraud", at);
    lifted.takeEvents();
    lifted.lift(at);

    expect(lifted.state.suspension).toBeUndefined();
    expect(lifted.takeEvents()).toEqual([new SuspensionWasLifted(at)]);
  });
});
