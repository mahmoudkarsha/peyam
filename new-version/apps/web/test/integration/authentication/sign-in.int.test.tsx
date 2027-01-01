import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { login, loginRefuses, problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, asVisitor } from "../../support/world";

async function fillIn(user: ReturnType<typeof openApp>["user"]) {
  await user.type(await screen.findByLabelText("Email"), "rojda@example.test");
  await user.type(
    screen.getByLabelText("Password"),
    "a-long-enough-password{Enter}",
  );
}

describe("the sign-in page", () => {
  beforeEach(() => {
    asVisitor();
  });

  it("logs in with the keyboard and goes on to the wanted page", async () => {
    const { user, address } = openApp("/sign-in?redirect=%2Faccount");
    server.use(
      http.post("*/api/auth/sign-in/email", () => {
        asUser();
        return HttpResponse.json({ redirect: false });
      }),
    );
    await fillIn(user);
    await waitFor(() => {
      expect(address()).toBe("/account");
    });
  });

  it("leads somebody with a temporary password to a new one", async () => {
    const { user } = openApp("/sign-in");
    server.use(
      http.post("*/api/auth/sign-in/email", () => {
        server.use(
          http.get("*/v1/me", () => problem(403, "PASSWORD_CHANGE_REQUIRED")),
        );
        return HttpResponse.json({ redirect: false });
      }),
    );
    await fillIn(user);
    expect(
      await screen.findByLabelText("Temporary password"),
    ).toBeInTheDocument();
  });

  it("asks for the second step", async () => {
    server.use(login("post", "sign-in/email", { twoFactorRedirect: true }));
    const { user, address } = openApp("/sign-in?redirect=%2Fcalls");
    await fillIn(user);
    await waitFor(() => {
      expect(address()).toBe("/two-factor?redirect=%2Fcalls");
    });
  });

  it("goes to the confirmation of an unconfirmed address", async () => {
    server.use(
      loginRefuses("post", "sign-in/email", 403, "EMAIL_NOT_VERIFIED"),
    );
    const { user, address } = openApp("/sign-in");
    await fillIn(user);
    await waitFor(() => {
      expect(address()).toBe("/verify-email?email=rojda%40example.test");
    });
  });

  it.each([
    [401, "INVALID_EMAIL_OR_PASSWORD", "Wrong email or password."],
    [403, "LOGIN_DISABLED", "Signing in is switched off at the moment."],
    [403, "BANNED_USER", "This account is closed."],
    [429, "RATE_LIMITED", "That was too fast. Wait a moment and try again."],
    [503, "OVERLOADED", /We are very busy right now/],
    [500, "INTERNAL_ERROR", "Something went wrong. Please try again."],
    [400, "A_CODE_NOBODY_KNOWS", "Something went wrong. Please try again."],
  ])(
    "explains a %i %s, and keeps what was typed",
    async (status, code, text) => {
      server.use(loginRefuses("post", "sign-in/email", status, code));
      const { user } = openApp("/sign-in");
      await fillIn(user);
      expect(await screen.findByText(text)).toBeInTheDocument();
      expect(screen.getByLabelText("Email")).toHaveValue("rojda@example.test");
    },
  );

  it("says that there is no connection", async () => {
    server.use(
      http.post("*/api/auth/sign-in/email", () => HttpResponse.error()),
    );
    const { user } = openApp("/sign-in");
    await fillIn(user);
    expect(
      await screen.findByText(/There is no connection/),
    ).toBeInTheDocument();
  });

  it("shows a field as wrong before it asks the API", async () => {
    const { user } = openApp("/sign-in");
    await user.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(await screen.findAllByText("Fill this in")).toHaveLength(2);
    expect(screen.getByLabelText("Email")).toBeInvalid();
  });

  it.each([true, false])(
    "leads to a new account only when the platform allows it (%s)",
    async (isOpen) => {
      asVisitor(isOpen);
      openApp("/sign-in");
      await screen.findByLabelText("Email");
      const link = screen.queryByRole("link", { name: "Create account" });
      expect(link !== null).toBe(isOpen);
    },
  );

  it("works when the platform can't be asked about sign-up", async () => {
    server.use(
      http.get("*/v1/registration", () => problem(500, "INTERNAL_ERROR")),
      login("post", "sign-in/email", { twoFactorRedirect: true }),
    );
    const { user, address } = openApp("/sign-in");
    await fillIn(user);
    await waitFor(() => {
      expect(address()).toBe("/two-factor");
    });
  });

  it("sends somebody who is logged in on", async () => {
    asUser();
    const { address } = openApp("/sign-in");
    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
  });
});
