import { permissionsOfMember } from "@newstarters/talk-authorization";
import { describe, expect, it } from "vitest";
import { isOpen, MENU, menuFor } from "./navigation";

describe("the menu", () => {
  it.each([
    [
      "owner",
      ["chats", "calls", "recordings", "administration", "organization"],
    ],
    // ADR 0006: recordings are for owners only.
    ["admin", ["chats", "calls", "administration", "organization"]],
    ["member", ["chats", "calls", "organization"]],
  ] as const)("shows an %s %j", (role, labels) => {
    const shown = menuFor(new Set(permissionsOfMember(role)));
    expect(shown.map(({ label }) => label)).toEqual(labels);
  });

  it("marks the page of a conversation as part of the chats", () => {
    const open = (path: string) =>
      MENU.filter((entry) => isOpen(entry, path)).map(({ label }) => label);
    expect(open("/chats/7")).toEqual(["chats"]);
    expect(open("/chats")).toEqual(["chats"]);
    expect(open("/chatsworth")).toEqual([]);
  });
});
