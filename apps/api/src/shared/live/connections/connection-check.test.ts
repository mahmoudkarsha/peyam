import { expect, it } from "vitest";
import { type LoginFacts, verdictOf } from "./connection-check.js";

const ACME = "acme";
const FINE: LoginFacts = {
  emailVerified: true,
  isBlocked: false,
  isDeleted: false,
  isNoMember: false,
  isSignedOut: false,
  isSuperAdmin: false,
  activeOrganizationId: ACME,
  memberRole: "member",
  mustChangePassword: false,
  isLoginOff: false,
  isSuspended: false,
  lacksSecondStep: false,
};

it("lets somebody stay, with the permissions of their role now", () => {
  const member = verdictOf(ACME, FINE);
  const admin = verdictOf(ACME, { ...FINE, memberRole: "admin" });

  expect(member).toMatchObject({ emailVerified: true });
  expect(member).not.toHaveProperty("ends");
  expect("permissions" in member && member.permissions).toContain(
    "message:read",
  );
  expect("permissions" in member && member.permissions).not.toContain(
    "auditLog:read",
  );
  expect("permissions" in admin && admin.permissions).toContain(
    "auditLog:read",
  );
});

it.each<[Partial<LoginFacts>, string]>([
  [{ isBlocked: true, isSignedOut: true }, "ACCOUNT_BLOCKED"],
  [{ isSuspended: true }, "ORGANIZATION_SUSPENDED"],
  [{ isDeleted: true }, "ORGANIZATION_SUSPENDED"],
  [
    { isNoMember: true, memberRole: null, isSignedOut: true },
    "MEMBERSHIP_ENDED",
  ],
  [{ isSignedOut: true, activeOrganizationId: null }, "SIGNED_OUT"],
  [{ isSuperAdmin: true }, "SIGNED_OUT"],
  [{ activeOrganizationId: "other" }, "ORGANIZATION_CHANGED"],
  [{ activeOrganizationId: null }, "ORGANIZATION_CHANGED"],
  [{ mustChangePassword: true }, "SIGNED_OUT_BY_ADMIN"],
  [{ isLoginOff: true }, "SIGNED_OUT_BY_ADMIN"],
  [{ lacksSecondStep: true }, "SECOND_STEP_REQUIRED"],
])("with %j it ends: %s", (facts, ends) => {
  expect(verdictOf(ACME, { ...FINE, ...facts })).toEqual({ ends });
});
