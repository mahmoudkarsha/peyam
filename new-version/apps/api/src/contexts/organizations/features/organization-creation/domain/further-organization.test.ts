import { describe, expect, it } from "vitest";
import {
  type Applicant,
  assertMayCreateOrganization,
} from "./further-organization.js";

const owner: Applicant = {
  isSuperAdmin: false,
  isNotOwnerOfActive: false,
  isOnlyMember: false,
  ownsSuspended: false,
};

const codeFor = (applicant: Partial<Applicant>): string | undefined => {
  try {
    assertMayCreateOrganization({ ...owner, ...applicant });
    return undefined;
  } catch (error) {
    return (error as { code: string }).code;
  }
};

describe("who may make a further organization", () => {
  it("lets an owner, or somebody without an organization", () => {
    expect(codeFor({})).toBeUndefined();
  });

  it("refuses a member of the active organization who isn't its owner", () => {
    expect(codeFor({ isNotOwnerOfActive: true })).toBe("FORBIDDEN");
  });

  it("refuses somebody who is only a member of another customer", () => {
    expect(codeFor({ isOnlyMember: true })).toBe("FORBIDDEN");
  });

  it("refuses the owner of a suspended organization", () => {
    expect(codeFor({ ownsSuspended: true })).toBe("ORGANIZATION_SUSPENDED");
  });

  it("limits a super admin by none of it", () => {
    expect(
      codeFor({
        isSuperAdmin: true,
        isNotOwnerOfActive: true,
        isOnlyMember: true,
        ownsSuspended: true,
      }),
    ).toBeUndefined();
  });
});
