import { describe, expect, it } from "vitest";
import { builtMenu, isOpen, MENU, type MenuEntry } from "./navigation";

describe("the menu", () => {
  it("shows only pages that exist, and no empty group", () => {
    const labels = builtMenu().flatMap(({ entries }) =>
      entries.map(({ label }) => label),
    );
    expect(labels).toContain("subscriptions");
    expect(
      builtMenu([
        {
          label: "platformGroup",
          entries: [{ label: "jobs", path: "/jobs", isBuilt: false }],
        },
      ]),
    ).toEqual([]);
    expect(labels).toContain("accountInvitations");
    expect(builtMenu([])).toEqual([]);
  });

  it("has every address once", () => {
    const paths = MENU.flatMap(({ entries }) =>
      entries.map(({ path }) => path),
    );
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("marks the entry of the page that is open, and of the pages below it", () => {
    const entry = (path: MenuEntry["path"]): MenuEntry => ({
      label: "customers",
      path,
      isBuilt: true,
    });
    expect(isOpen(entry("/customers"), "/customers/7")).toBe(true);
    expect(isOpen(entry("/"), "/customers")).toBe(false);
    expect(isOpen(entry("/"), "/")).toBe(true);
  });
});
