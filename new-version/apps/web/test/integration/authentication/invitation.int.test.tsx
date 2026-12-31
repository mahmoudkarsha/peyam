import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { login, problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, asVisitor } from "../../support/world";

const ADDRESS = "/accept-invitation?token=abc";

function invited(change: object = {}) {
  server.use(
    http.get("*/v1/invitation", ({ request }) =>
      new URL(request.url).searchParams.get("inviteToken") === "abc"
        ? HttpResponse.json({
            organizationName: "Sahel",
            email: "Rojda@example.test",
            role: "MEMBER",
            hasAccount: false,
            ...change,
          })
        : problem(404, "NOT_FOUND"),
    ),
  );
}

describe("an invitation to an organization", () => {
  beforeEach(() => {
    asUser({ organizations: [] });
    invited();
  });

  it("leads a visitor to a new account, and back", async () => {
    asVisitor();
    openApp(ADDRESS);
    expect(
      await screen.findByRole("link", { name: "Create account" }),
    ).toHaveAttribute(
      "href",
      "/sign-up?redirect=%2Faccept-invitation%3Ftoken%3Dabc&invite=abc",
    );
    expect(
      screen.getByRole("heading", { name: /Join .*Sahel/ }),
    ).toBeInTheDocument();
  });

  it("leads a visitor with an account to the login, and back", async () => {
    asVisitor();
    invited({ hasAccount: true });
    openApp(ADDRESS);
    expect(
      await screen.findByRole("link", { name: "Sign in" }),
    ).toHaveAttribute(
      "href",
      "/sign-in?redirect=%2Faccept-invitation%3Ftoken%3Dabc",
    );
  });

  it("makes its person a member", async () => {
    server.use(
      http.post("*/v1/invitation/accept", () => {
        asUser({ role: "MEMBER" });
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, address } = openApp(ADDRESS);
    await user.click(
      await screen.findByRole("button", { name: "Accept invitation" }),
    );
    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
  });

  it("explains why somebody can't join", async () => {
    server.use(
      http.post("*/v1/invitation/accept", () =>
        problem(403, "ORGANIZATION_SUSPENDED"),
      ),
    );
    const { user } = openApp(ADDRESS);
    await user.click(
      await screen.findByRole("button", { name: "Accept invitation" }),
    );
    expect(
      await screen.findByText("Your organization is suspended."),
    ).toBeInTheDocument();
  });

  it("is only for the address that it was sent to", async () => {
    invited({ email: "somebody@example.test" });
    server.use(
      http.post("*/api/auth/sign-out", () => {
        asVisitor();
        return HttpResponse.json({ success: true });
      }),
    );
    const { user } = openApp(ADDRESS);
    await screen.findByText(/You are signed in as .*rojda@example.test/);
    expect(
      screen.queryByRole("button", { name: "Accept invitation" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(
      await screen.findByRole("link", { name: "Create account" }),
    ).toBeInTheDocument();
  });

  it.each(["/accept-invitation", "/accept-invitation?token=old"])(
    "says at %s that it no longer works",
    async (address) => {
      openApp(address);
      expect(
        await screen.findByRole("heading", {
          name: "This invitation no longer works",
        }),
      ).toBeInTheDocument();
    },
  );

  it("offers to try again when it couldn't be loaded", async () => {
    server.use(
      http.get("*/v1/invitation", () => problem(500, "INTERNAL_ERROR")),
      login("post", "sign-out"),
    );
    const { user } = openApp(ADDRESS);
    const again = await screen.findByRole("button", { name: "Try again" });
    invited();
    await user.click(again);
    expect(
      await screen.findByRole("button", { name: "Accept invitation" }),
    ).toBeInTheDocument();
  });
});
