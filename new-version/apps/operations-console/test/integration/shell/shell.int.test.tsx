import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { openApp } from "../../support/open-app";
import { platformAnswers } from "../../support/platform";
import { server } from "../../support/server";
import { asSuperAdmin, asVisitor } from "../../support/world";

describe("the shell", () => {
  beforeEach(() => {
    server.use(...platformAnswers());
  });

  it("says whose console it is, and shows the pages that exist", async () => {
    asSuperAdmin();
    openApp("/");
    const menu = await screen.findByRole("navigation", { name: "Main menu" });
    const links = within(menu).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Overview",
      "Customers",
      "Organizations",
      "Users",
      "Account invitations",
      "Plans",
      "Subscriptions",
      "Payments",
      "Settings",
      "Email",
      "Jobs",
      "Activity",
    ]);
    expect(links[0]).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("Platform admin")).toBeInTheDocument();
    expect(screen.getAllByText("Acme Chat operations").length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByText(/no second step/)).not.toBeInTheDocument();
  });

  it("asks for the second step on every page until it is on", async () => {
    asSuperAdmin({ twoFactorEnabled: false });
    const { user, address } = openApp("/");
    await user.click(
      await screen.findByRole("link", { name: "Turn it on now" }),
    );
    await waitFor(() => {
      expect(address()).toBe("/account");
    });
    expect(screen.getByText(/no second step/)).toBeInTheDocument();
  });

  it("closes the menu of a phone with its button", async () => {
    asSuperAdmin();
    const width = window.innerWidth;
    window.innerWidth = 390;
    const { user } = openApp("/");
    await user.click(
      await screen.findByRole("button", { name: "Toggle sidebar" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Close the menu" }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    window.innerWidth = width;
  });

  it("signs out from the account menu", async () => {
    asSuperAdmin();
    server.use(
      http.post("*/api/auth/sign-out", () => {
        asVisitor();
        return HttpResponse.json({ success: true });
      }),
    );
    const { user, address } = openApp("/account");
    await user.click(
      await screen.findByRole("button", { name: /^Account menu/ }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    await screen.findByRole("button", { name: "Sign in" });
    expect(address()).toBe("/sign-in");
  });
});
