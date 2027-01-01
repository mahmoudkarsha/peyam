import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { member } from "../../support/administration";
import { login, loginRefuses, problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, asVisitor } from "../../support/world";

type User = ReturnType<typeof openApp>["user"];

async function typeTwice(user: User, first: string, second = first) {
  await user.type(await screen.findByLabelText("New password"), first);
  await user.type(screen.getByLabelText("Confirm password"), second);
  await user.click(screen.getByRole("button", { name: "Save password" }));
}

describe("the forgotten password", () => {
  beforeEach(() => {
    asVisitor();
  });

  it("says the same whether the address has an account or not", async () => {
    server.use(login("post", "request-password-reset"));
    const { user } = openApp("/forgot-password");
    await user.type(
      await screen.findByLabelText("Email"),
      "rojda@example.test{Enter}",
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      /If there is an account for .*rojda@example.test/,
    );
  });

  it("explains a refusal", async () => {
    server.use(
      loginRefuses("post", "request-password-reset", 429, "RATE_LIMITED"),
    );
    const { user } = openApp("/forgot-password");
    await user.type(
      await screen.findByLabelText("Email"),
      "rojda@example.test{Enter}",
    );
    expect(await screen.findByText(/That was too fast/)).toBeInTheDocument();
  });

  it.each(["/reset-password", "/reset-password?error=INVALID_TOKEN&token=x"])(
    "offers a new link at %s",
    async (address) => {
      openApp(address);
      expect(
        await screen.findByRole("link", { name: "Get a new link" }),
      ).toBeInTheDocument();
    },
  );

  it("sets the new password and leads to the login, and from there on", async () => {
    server.use(login("post", "reset-password"));
    const { user, address } = openApp(
      "/reset-password?token=abc&confirm=1&redirect=%2Fcalls",
    );
    await screen.findByRole("heading", { name: "Confirm your account" });
    await typeTwice(user, "another-long-password");
    await waitFor(() => {
      expect(address()).toBe("/sign-in?redirect=%2Fcalls");
    });
  });

  it("says when the two passwords differ", async () => {
    const { user } = openApp("/reset-password?token=abc");
    await typeTwice(user, "another-long-password", "something-else-entirely");
    expect(
      await screen.findByText("The passwords don't match"),
    ).toBeInTheDocument();
  });

  it("offers a new link when the token is used up", async () => {
    server.use(loginRefuses("post", "reset-password", 400, "INVALID_TOKEN"));
    const { user } = openApp("/reset-password?token=abc");
    await typeTwice(user, "another-long-password");
    expect(
      await screen.findByRole("link", { name: "Get a new link" }),
    ).toBeInTheDocument();
  });

  it("explains another refusal", async () => {
    server.use(
      loginRefuses("post", "reset-password", 400, "PASSWORD_TOO_LONG"),
    );
    const { user } = openApp("/reset-password?token=abc");
    await typeTwice(user, "another-long-password");
    expect(
      await screen.findByText("This password is too long."),
    ).toBeInTheDocument();
  });
});

describe("a temporary password", () => {
  beforeEach(() => {
    server.use(
      http.get("*/v1/me", () => problem(403, "PASSWORD_CHANGE_REQUIRED")),
    );
  });

  async function choose(user: User) {
    await user.type(
      await screen.findByLabelText("Temporary password"),
      "given-by-somebody",
    );
    await user.type(
      screen.getByLabelText("New password"),
      "a-password-of-my-own{Enter}",
    );
  }

  it("has to be replaced before any page opens", async () => {
    const { user } = openApp("/account");
    await screen.findByRole("heading", { name: "Choose your own password" });
    server.use(
      http.post("*/api/auth/change-password", () => {
        asUser();
        return HttpResponse.json({});
      }),
    );
    await choose(user);
    expect(
      await screen.findByRole("heading", { name: "Your account" }),
    ).toBeInTheDocument();
  });

  describe("of an owner", () => {
    const replaced = async (role: "OWNER" | "ADMIN", others: object[]) => {
      const asked: string[] = [];
      server.use(
        http.post("*/api/auth/change-password", () => {
          asUser({ role });
          return HttpResponse.json({});
        }),
        http.get("*/v1/members", ({ request }) => {
          asked.push(new URL(request.url).searchParams.get("role") ?? "");
          return HttpResponse.json({
            items: [
              member({
                userId: "44444444-4444-4444-8444-444444444444",
                name: "Rojda Aram",
                role: "OWNER",
              }),
              ...others,
            ],
          });
        }),
      );
      const app = openApp("/account");
      await choose(app.user);
      await screen.findByRole("heading", { name: "Your account" });
      return { ...app, asked };
    };

    it("tells them once who is an owner too, with a way to the members", async () => {
      const { user, address, asked } = await replaced("OWNER", [
        member({ role: "OWNER" }),
      ]);

      const notice = await screen.findByRole("alertdialog", {
        name: "You aren't the only owner",
      });
      expect(asked).toContain("OWNER");
      expect(within(notice).getByText("Dilan Ferat")).toBeVisible();
      expect(within(notice).getByText("dilan@example.test")).toBeVisible();
      expect(within(notice).queryByText("Rojda Aram")).toBeNull();
      await user.click(
        within(notice).getByRole("link", { name: "See the members" }),
      );

      await waitFor(() => {
        expect(address()).toBe("/administration/members?role=OWNER");
      });
      await waitFor(() => {
        expect(screen.queryByRole("alertdialog")).toBeNull();
      });
    });

    it("says nothing to the only owner, or to an admin", async () => {
      const { asked } = await replaced("OWNER", []);
      await waitFor(() => {
        expect(asked).toContain("OWNER");
      });
      expect(screen.queryByRole("alertdialog")).toBeNull();
      cleanup();
      server.use(
        http.get("*/v1/me", () => problem(403, "PASSWORD_CHANGE_REQUIRED")),
      );

      const admin = await replaced("ADMIN", [member({ role: "OWNER" })]);

      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(admin.asked).toEqual([]);
    });
  });

  it.each([
    ["SAME_PASSWORD", "New password", /differs from the current one/],
    ["INVALID_PASSWORD", "Temporary password", "This password is wrong."],
  ])("shows a %s at the field", async (code, field, text) => {
    server.use(loginRefuses("post", "change-password", 403, code));
    const { user } = openApp("/account");
    await choose(user);
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByLabelText(field)).toBeInvalid();
  });

  it("can be left by signing out", async () => {
    server.use(login("post", "sign-out"));
    const { user, address } = openApp("/account");
    await user.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => {
      expect(address()).toMatch(/^\/sign-in/);
    });
  });
});
