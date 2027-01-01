import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { loginRefuses, problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, NEWROZ, SAHEL } from "../../support/world";

const menu = () => screen.findByRole("navigation", { name: "Main menu" });

describe("the menu", () => {
  it.each([
    [
      "OWNER",
      ["Chats", "Calls", "Recordings", "Administration", "Organization"],
    ],
    ["ADMIN", ["Chats", "Calls", "Administration", "Organization"]],
    ["MEMBER", ["Chats", "Calls", "Organization"]],
  ] as const)("shows an %s only their places", async (role, names) => {
    asUser({ role });
    openApp("/calls");
    const links = within(await menu()).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(names);
    expect(
      within(await menu()).getByRole("link", { name: "Calls" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it.each([
    ["MEMBER", "/administration"],
    ["MEMBER", "/recordings"],
    ["ADMIN", "/recordings"],
  ] as const)("hides from a %s that %s exists", async (role, address) => {
    asUser({ role });
    openApp(address);
    expect(
      await screen.findByRole("heading", { name: "There is nothing here" }),
    ).toBeInTheDocument();
  });

  it("leads from place to place, and moves the focus to the title", async () => {
    asUser();
    server.use(
      http.get("*/v1/recordings", () => HttpResponse.json({ items: [] })),
    );
    const { user, address } = openApp("/");
    const recordings = await screen.findByRole("link", { name: "Recordings" });
    await user.click(recordings);
    const title = await screen.findByRole("heading", { name: "Recordings" });
    expect(address()).toBe("/recordings");
    expect(title).toHaveFocus();
    expect(await screen.findByText("No recordings yet")).toBeInTheDocument();
  });

  it("closes on a phone with its button", async () => {
    asUser();
    const width = window.innerWidth;
    window.innerWidth = 390;
    const { user } = openApp("/calls");
    await user.click(
      await screen.findByRole("button", { name: "Toggle sidebar" }),
    );
    await screen.findByRole("dialog", { name: "Menu" });
    await user.click(screen.getByRole("button", { name: "Close the menu" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    act(() => {
      window.innerWidth = width;
    });
  });
});

describe("the organization", () => {
  it("is only a name for somebody with one", async () => {
    asUser();
    openApp("/calls");
    await menu();
    expect(screen.getAllByText("Sahel").length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: /^Switch organization/ }),
    ).not.toBeInTheDocument();
  });

  it("can be switched by somebody with two", async () => {
    asUser({ organizations: [SAHEL, NEWROZ] });
    const sent: unknown[] = [];
    server.use(
      http.post("*/api/auth/organization/set-active", async ({ request }) => {
        sent.push(await request.json());
        asUser({ organizations: [SAHEL, NEWROZ], active: NEWROZ.id });
        return HttpResponse.json({});
      }),
    );
    const { user, address } = openApp("/calls");
    await user.click(
      await screen.findByRole("button", { name: /^Switch organization/ }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Newroz" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /^Switch organization/ }),
      ).toHaveTextContent("Newroz");
    });
    expect(sent).toEqual([{ organizationId: NEWROZ.id }]);
    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
  });

  it("says why it couldn't be switched", async () => {
    asUser({ organizations: [SAHEL, NEWROZ] });
    server.use(
      loginRefuses(
        "post",
        "organization/set-active",
        403,
        "ORGANIZATION_SUSPENDED",
      ),
    );
    const { user } = openApp("/calls");
    await user.click(
      await screen.findByRole("button", { name: /^Switch organization/ }),
    );
    await user.click(await screen.findByRole("menuitem", { name: "Newroz" }));
    expect(
      await screen.findByText("Your organization is suspended."),
    ).toBeInTheDocument();
  });

  it("is chosen after a new login, and the page stays", async () => {
    asUser({ active: null });
    server.use(
      http.post("*/api/auth/organization/set-active", () => {
        asUser();
        return HttpResponse.json({});
      }),
    );
    openApp("/calls");
    expect(
      await screen.findByRole("heading", { level: 1 }),
    ).toBeInTheDocument();
    expect(await menu()).toBeInTheDocument();
  });

  it("can be asked for again when choosing it failed", async () => {
    asUser({ active: null });
    server.use(
      http.post("*/api/auth/organization/set-active", () =>
        problem(503, "OVERLOADED"),
      ),
    );
    const { user } = openApp("/calls");
    const again = await screen.findByRole("button", { name: "Try again" });
    server.use(
      http.post("*/api/auth/organization/set-active", () => {
        asUser();
        return HttpResponse.json({});
      }),
    );
    await user.click(again);
    expect(await menu()).toBeInTheDocument();
  });

  it("is missing for somebody whom nobody has invited", async () => {
    asUser({ organizations: [] });
    const { user, address } = openApp("/calls");
    await screen.findByRole("heading", { name: "No organization" });
    expect(address()).toBe("/no-organization");

    asUser();
    await user.click(screen.getByRole("button", { name: "Check again" }));
    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
  });
});

describe("the chats", () => {
  it("show the list, and an open conversation with a way back", async () => {
    asUser();
    const { user, router, address } = openApp("/chats");
    await screen.findByText("No chats yet");
    expect(screen.getByText("No conversation is open")).toBeInTheDocument();

    await act(() => router.navigate("/chats/7"));

    expect(
      await screen.findByText("This conversation is not there"),
    ).toBeInTheDocument();
    // The bar of the app makes room for the one of the conversation on a phone.
    expect(screen.getAllByRole("banner")[0]).toHaveClass("max-md:hidden");
    await user.click(screen.getByRole("link", { name: "Back to the chats" }));
    expect(address()).toBe("/chats");
  });
});
