import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { login, loginRefuses, problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, asVisitor, SAHEL } from "../../support/world";

const ADDRESS = "/invite/abc";

function invited(change: object = {}) {
  server.use(
    http.post("*/v1/organization-invitations/inspect", async ({ request }) => {
      const { token } = (await request.json()) as { token: string };
      return token === "abc"
        ? HttpResponse.json({
            organizationName: "Sahel",
            invitedByName: "Azad",
            email: "Rojda@example.test",
            role: "MEMBER",
            status: "PENDING",
            expiresAt: "2099-01-01T00:00:00Z",
            accountExists: false,
            ...change,
          })
        : problem(404, "ORGANIZATION_INVITATION_NOT_FOUND");
    }),
  );
}

describe("an invitation to an organization", () => {
  beforeEach(() => {
    asUser({ organizations: [] });
    invited();
  });

  it("makes the account of the invited address, logs in and joins", async () => {
    asVisitor();
    let sent: unknown;
    server.use(
      http.post(
        "*/v1/organization-invitations/sign-up",
        async ({ request }) => {
          sent = await request.json();
          return HttpResponse.json(SAHEL);
        },
      ),
      http.post("*/api/auth/sign-in/email", () => {
        asUser({ role: "MEMBER" });
        return HttpResponse.json({ token: "t" });
      }),
      login("post", "organization/set-active"),
    );
    const { user, address } = openApp(ADDRESS);
    await user.type(await screen.findByLabelText("Your name"), "Rojda Aram");
    await user.type(
      screen.getByLabelText("Password", { selector: "input" }),
      "a long password 1",
    );
    await user.click(
      screen.getByRole("button", { name: "Create account and join" }),
    );
    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
    expect(sent).toMatchObject({ token: "abc", name: "Rojda Aram" });
  });

  it("goes to the login when the new account can't log in", async () => {
    asVisitor();
    server.use(
      http.post("*/v1/organization-invitations/sign-up", () =>
        HttpResponse.json(SAHEL),
      ),
      loginRefuses("post", "sign-in/email", 403, "LOGIN_DISABLED"),
    );
    const { user, address } = openApp(ADDRESS);
    await user.type(await screen.findByLabelText("Your name"), "Rojda");
    await user.type(
      screen.getByLabelText("Password", { selector: "input" }),
      "a long password 1",
    );
    await user.click(
      screen.getByRole("button", { name: "Create account and join" }),
    );
    await waitFor(() => {
      expect(address()).toMatch(/^\/sign-in/);
    });
  });

  it("leads a visitor with an account to the login, and back", async () => {
    asVisitor();
    invited({ accountExists: true });
    openApp(ADDRESS);
    expect(
      await screen.findByRole("link", { name: "Sign in" }),
    ).toHaveAttribute("href", "/sign-in?redirect=%2Finvite%2Fabc");
    expect(
      screen.getByRole("heading", { name: /Join .*Sahel/ }),
    ).toBeInTheDocument();
  });

  it("makes its person a member, and works in that organization", async () => {
    let active: unknown;
    server.use(
      http.post("*/v1/organization-invitations/accept", () =>
        HttpResponse.json(SAHEL),
      ),
      http.post("*/api/auth/organization/set-active", async ({ request }) => {
        active = await request.json();
        asUser({ role: "MEMBER" });
        return HttpResponse.json({});
      }),
    );
    const { user, address } = openApp(ADDRESS);
    await user.click(
      await screen.findByRole("button", { name: "Accept invitation" }),
    );
    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
    expect(active).toMatchObject({ organizationId: SAHEL.id });
  });

  it.each([
    ["ACCOUNT_IN_OTHER_CUSTOMER", 409, /organization of another customer/],
    ["ORGANIZATION_INVITATION_FOR_OTHER_ADDRESS", 403, /another email address/],
    ["ORGANIZATION_SUSPENDED", 403, /is suspended/],
  ])("explains the refusal %s", async (code, status, text) => {
    server.use(
      http.post("*/v1/organization-invitations/accept", () =>
        problem(status, code),
      ),
    );
    const { user } = openApp(ADDRESS);
    await user.click(
      await screen.findByRole("button", { name: "Accept invitation" }),
    );
    expect(await screen.findByText(text)).toBeInTheDocument();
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
    expect(await screen.findByLabelText("Your name")).toBeInTheDocument();
  });

  it.each([
    ["ACCEPTED", "This invitation was already used"],
    ["REVOKED", "This invitation was withdrawn"],
    ["EXPIRED", "This invitation has run out"],
  ])("says that one that is %s can't be used", async (status, title) => {
    invited({ status });
    openApp(ADDRESS);
    expect(
      await screen.findByRole("heading", { name: title }),
    ).toBeInTheDocument();
  });

  it("says that an unknown link doesn't work", async () => {
    openApp("/invite/old");
    expect(
      await screen.findByRole("heading", { name: "This link doesn't work" }),
    ).toBeInTheDocument();
  });

  it("offers to try again when it couldn't be loaded", async () => {
    server.use(
      http.post("*/v1/organization-invitations/inspect", () =>
        problem(500, "INTERNAL_ERROR"),
      ),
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
