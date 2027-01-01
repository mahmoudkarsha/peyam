import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { login, loginRefuses, problem } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asSuperAdmin, asVisitor } from "../../support/world";

type User = ReturnType<typeof openApp>["user"];

async function fillIn(user: User) {
  await user.type(await screen.findByLabelText("Email"), "azad@example.test");
  await user.type(
    screen.getByLabelText("Password"),
    "a-long-enough-password{Enter}",
  );
}

/** Counts how often the session is ended. */
function countsLogouts() {
  const count = { value: 0 };
  server.use(
    http.post("*/api/auth/sign-out", () => {
      count.value += 1;
      return HttpResponse.json({ success: true });
    }),
  );
  return count;
}

describe("the sign-in page", () => {
  beforeEach(() => {
    asVisitor();
  });

  it("lets a super admin in, to the wanted page", async () => {
    const { user, address } = openApp("/account?x=1");
    await waitFor(() => {
      expect(address()).toBe("/sign-in?redirect=%2Faccount%3Fx%3D1");
    });
    server.use(
      http.post("*/api/auth/sign-in/email", () => {
        asSuperAdmin();
        return HttpResponse.json({ redirect: false });
      }),
    );
    await fillIn(user);
    expect(
      await screen.findByRole("heading", { name: "Your account" }),
    ).toBeInTheDocument();
  });

  it("offers no new account", async () => {
    openApp("/sign-in");
    await screen.findByLabelText("Email");
    expect(screen.queryByText(/Create account/)).not.toBeInTheDocument();
  });

  it("sends an account of a customer away, and ends its session", async () => {
    const logouts = countsLogouts();
    const { user, address } = openApp("/sign-in");
    server.use(
      http.post("*/api/auth/sign-in/email", () => {
        asSuperAdmin({ role: "user" });
        return HttpResponse.json({ redirect: false });
      }),
    );
    await fillIn(user);
    expect(
      await screen.findByText("This account has no access to the console."),
    ).toBeInTheDocument();
    expect(logouts.value).toBe(1);
    expect(address()).toBe("/sign-in");
  });

  it.each([
    [401, "INVALID_EMAIL_OR_PASSWORD", "Wrong email or password."],
    [429, "RATE_LIMITED", /That was too fast/],
    [500, "INTERNAL_ERROR", /Something went wrong/],
  ])("explains a %i %s", async (status, code, text) => {
    server.use(loginRefuses("post", "sign-in/email", status, code));
    const { user } = openApp("/sign-in");
    await fillIn(user);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("sends somebody who is logged in on", async () => {
    asSuperAdmin();
    const { address } = openApp("/sign-in");
    await waitFor(() => {
      expect(address()).toBe("/");
    });
  });
});

describe("the second step", () => {
  const firstBox = () => screen.findByRole("textbox", { name: "Digit 1 of 6" });

  beforeEach(() => {
    asVisitor();
  });

  it("follows the password, and leads on", async () => {
    server.use(
      login("post", "sign-in/email", { twoFactorRedirect: true }),
      http.post("*/api/auth/two-factor/verify-totp", () => {
        asSuperAdmin();
        return HttpResponse.json({});
      }),
    );
    const { user, address } = openApp("/sign-in?redirect=%2Faccount");
    await fillIn(user);
    await user.click(await firstBox());
    await user.keyboard("123456");
    await waitFor(() => {
      expect(address()).toBe("/account");
    });
  });

  it("takes a recovery code, but only of a super admin", async () => {
    const logouts = countsLogouts();
    server.use(
      http.post("*/api/auth/two-factor/verify-backup-code", () => {
        asSuperAdmin({ role: "user" });
        return HttpResponse.json({});
      }),
    );
    const { user } = openApp("/two-factor");
    await user.click(
      await screen.findByRole("button", { name: "Use a recovery code" }),
    );
    await user.type(screen.getByLabelText("Recovery code"), "aaaaa-1{Enter}");
    expect(
      await screen.findByText("This account has no access to the console."),
    ).toBeInTheDocument();
    expect(logouts.value).toBe(1);
  });

  it("explains a wrong code", async () => {
    server.use(
      loginRefuses("post", "two-factor/verify-totp", 401, "INVALID_CODE"),
    );
    const { user } = openApp("/two-factor");
    await user.click(await firstBox());
    await user.keyboard("000000");
    expect(await screen.findByText("This code is wrong.")).toBeInTheDocument();
  });
});

describe("the password of a link", () => {
  beforeEach(() => {
    asVisitor();
  });

  it("is asked for by email", async () => {
    server.use(login("post", "request-password-reset"));
    const { user } = openApp("/forgot-password");
    await user.type(
      await screen.findByLabelText("Email"),
      "azad@example.test{Enter}",
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      /If there is an account/,
    );
  });

  async function setPassword(user: User) {
    await user.type(
      await screen.findByLabelText("New password"),
      "a-long-enough-password",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "a-long-enough-password{Enter}",
    );
  }

  it("is set, and leads to the login", async () => {
    server.use(login("post", "reset-password"));
    const { user, address } = openApp("/set-password?token=abc");
    await setPassword(user);
    await waitFor(() => {
      expect(address()).toBe("/sign-in");
    });
  });

  it("needs a new link when it was used", async () => {
    server.use(loginRefuses("post", "reset-password", 400, "INVALID_TOKEN"));
    const { user } = openApp("/set-password?token=abc");
    await setPassword(user);
    expect(
      await screen.findByRole("link", { name: "Get a new link" }),
    ).toBeInTheDocument();
  });

  it("explains another refusal", async () => {
    server.use(loginRefuses("post", "reset-password", 429, "RATE_LIMITED"));
    const { user } = openApp("/set-password?token=abc");
    await setPassword(user);
    expect(await screen.findByText(/That was too fast/)).toBeInTheDocument();
  });
});

describe("the guard of the pages", () => {
  it("shows a customer's account nothing, and ends its session", async () => {
    asSuperAdmin({ role: "user" });
    const logouts = countsLogouts();
    const { user, address } = openApp("/");
    await screen.findByRole("heading", {
      name: "This account has no access here",
    });
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(logouts.value).toBe(1);
    });
    await user.click(screen.getByRole("button", { name: "Back to sign in" }));
    await waitFor(() => {
      expect(address()).toBe("/sign-in");
    });
  });

  it("says when the login doesn't answer, and tries again", async () => {
    server.use(
      http.get("*/api/auth/get-session", () => problem(503, "OVERLOADED")),
    );
    const { user } = openApp("/");
    const again = await screen.findByRole("button", { name: "Try again" });
    asSuperAdmin();
    await user.click(again);
    expect(
      await screen.findByRole("heading", { name: "Overview" }),
    ).toBeInTheDocument();
  });
});
