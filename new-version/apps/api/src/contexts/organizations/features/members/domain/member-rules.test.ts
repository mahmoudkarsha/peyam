import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { MEMBER_ROLES, type MemberRole } from "../../../shared/member-role.js";
import { keepAnOwner, refuseManaging } from "./member-rules.js";
import { LastOwnerError } from "./membership.errors.js";

const mayManage = (caller: MemberRole, target: MemberRole) => {
  try {
    refuseManaging(caller, target);
    return true;
  } catch (error) {
    expect(error).toBeInstanceOf(ForbiddenError);
    return false;
  }
};

describe("refuseManaging", () => {
  it.each<[MemberRole, readonly MemberRole[]]>([
    ["OWNER", ["OWNER", "ADMIN", "MEMBER"]],
    ["ADMIN", ["ADMIN", "MEMBER"]],
    ["MEMBER", []],
  ])("lets an %s manage %j", (caller, managed) => {
    expect(MEMBER_ROLES.filter((role) => mayManage(caller, role))).toEqual(
      managed,
    );
  });
});

describe("keepAnOwner", () => {
  it("refuses only when the last owner stops being one", () => {
    expect(() => {
      keepAnOwner("OWNER", 1);
    }).toThrow(LastOwnerError);
    expect(() => {
      keepAnOwner("OWNER", 2);
    }).not.toThrow();
    expect(() => {
      keepAnOwner("ADMIN", 1);
    }).not.toThrow();
  });
});
