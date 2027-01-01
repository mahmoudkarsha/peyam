import { describe, expect, it } from "vitest";
import { actionsFor, rolesFor } from "./member-rules";

describe("what somebody may do with a member", () => {
  it("leaves owners to owners", () => {
    const owner = { role: "OWNER", isSelf: false } as const;
    expect(actionsFor("admin", owner).edit).toBe(false);
    expect(actionsFor("owner", owner).remove).toBe(true);
  });

  it("lets nobody change their own role, sign themselves out or remove themselves", () => {
    expect(actionsFor("owner", { role: "OWNER", isSelf: true })).toEqual({
      edit: true,
      changeRole: false,
      signOut: false,
      remove: false,
    });
  });

  it("lets only owners make owners", () => {
    expect(rolesFor("admin")).not.toContain("OWNER");
    expect(rolesFor("owner")).toContain("OWNER");
  });
});
