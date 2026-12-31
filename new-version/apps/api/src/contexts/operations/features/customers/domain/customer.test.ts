import { describe, expect, it } from "vitest";
import { type CustomerTerms, differenceOf, ownerStatus } from "./customer.js";
import { temporaryPasswordFor } from "./owner-access.js";

const terms: CustomerTerms = {
  loginEnabled: true,
  registrationEnabled: true,
  maxOrganizations: 3,
  organizationCount: 2,
};

describe("changing a customer", () => {
  it("gives only what differs, before and after", () => {
    const difference = differenceOf(terms, {
      loginEnabled: false,
      registrationEnabled: true,
      maxOrganizations: 2,
    });

    expect(difference).toEqual({
      before: { loginEnabled: true, maxOrganizations: 3 },
      after: { loginEnabled: false, maxOrganizations: 2 },
    });
  });

  it("refuses a number below the organizations that they have", () => {
    expect(() => differenceOf(terms, { maxOrganizations: 1 })).toThrow(
      expect.objectContaining({ code: "CUSTOMER_LIMIT_BELOW_ORGANIZATIONS" }),
    );
  });
});

describe("the owner", () => {
  it.each([
    [false, false, "INVITED"],
    [false, true, "INVITED"],
    [true, true, "PASSWORD_CHANGE_REQUIRED"],
    [true, false, "ACTIVE"],
  ])("logged in %s, must change %s: %s", (logged, must, status) => {
    expect(ownerStatus({ hasLoggedIn: logged, mustChangePassword: must })).toBe(
      status,
    );
  });

  it("gets a temporary password only when one is set", () => {
    expect(temporaryPasswordFor("PASSWORD", "twelve-characters")).toBe(
      "twelve-characters",
    );
    expect(temporaryPasswordFor("INVITATION", undefined)).toBeUndefined();
    expect(() => temporaryPasswordFor("PASSWORD", undefined)).toThrow();
    expect(() => temporaryPasswordFor("INVITATION", "something")).toThrow();
  });
});
