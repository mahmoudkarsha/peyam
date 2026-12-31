import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { showWithRouter } from "../../test/support/render.tsx";
import { NavTabs } from "./nav-tabs";

const TABS = [
  { label: "General", to: "/org", end: true },
  { label: "Members", to: "/org/members" },
];

describe("tabs that are pages", () => {
  it("are links, and mark the open page", async () => {
    showWithRouter(
      <NavTabs label="Organization" tabs={TABS} />,
      "/org/members",
    );

    expect(screen.getByRole("link", { name: "Members" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "General" })).not.toHaveAttribute(
      "aria-current",
    );
    await expectAccessible();
  });
});
