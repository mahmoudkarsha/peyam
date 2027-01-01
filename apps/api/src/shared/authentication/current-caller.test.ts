import { expect, it } from "vitest";
import { NoOrganizationError } from "@/shared/errors/shared-errors.js";
import type { PersonCaller } from "./caller.js";
import { memberOf } from "./current-caller.js";

const person: PersonCaller = {
  id: "mia",
  emailVerified: true,
  permissions: [],
};

it("gives a person who has chosen an organization", () => {
  expect(memberOf({ ...person, organizationId: "acme" }).id).toBe("mia");
});

it("refuses a person without an organization", () => {
  expect(() => memberOf(person)).toThrow(NoOrganizationError);
});
