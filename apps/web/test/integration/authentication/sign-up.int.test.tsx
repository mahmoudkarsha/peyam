import { getGetRegistrationMockHandler } from "@newstarters/talk-sdk-api/mocks";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { login, loginRefuses } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asVisitor } from "../../support/world";

async function fillIn(user: ReturnType<typeof openApp>["user"], email = true) {
  await user.type(await screen.findByLabelText("Your name"), "Rojda");
  if (email)
    await user.type(screen.getByLabelText("Email"), "rojda@example.test");
  await user.type(screen.getByLabelText("Password"), "a-long-enough-password");
  await user.click(screen.getByRole("button", { name: "Create account" }));
}

describe("the sign-up page", () => {
  beforeEach(() => {
    asVisitor(true);
  });

  it("makes an account in the language that is shown, and asks to confirm the address", async () => {
    let sent: unknown;
    server.use(
      http.post("*/api/auth/sign-up/email", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({});
      }),
    );
    const { user } = openApp("/sign-up");
    await fillIn(user);
    expect(
      await screen.findByText(/We sent a link to .*rojda@example.test/),
    ).toBeInTheDocument();
    expect(sent).toMatchObject({ name: "Rojda", locale: "en" });
  });

  it("sends the invitation along, for its address only", async () => {
    let invite: string | null = null;
    server.use(
      getGetRegistrationMockHandler({
        registrationEnabled: false,
        invitedEmail: "rojda@example.test",
      }),
      http.post("*/api/auth/sign-up/email", ({ request }) => {
        invite = request.headers.get("x-invite-token");
        return HttpResponse.json({});
      }),
    );
    const { user } = openApp("/sign-up?invite=abc");
    await screen.findByText(/You were invited to Acme Chat/);
    expect(screen.getByLabelText("Email")).toHaveAttribute("readonly");
    await fillIn(user, false);
    await waitFor(() => {
      expect(invite).toBe("abc");
    });
  });

  it.each([
    ["/sign-up", /New accounts can't be created here/],
    ["/sign-up?invite=old", /This invitation no longer works/],
  ])("says at %s that sign-up is closed", async (address, text) => {
    asVisitor(false);
    openApp(address);
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toBeInTheDocument();
  });

  it.each([
    [403, "REGISTRATION_DISABLED", "Sign-up is closed at the moment."],
    [400, "PASSWORD_TOO_SHORT", "This password is too short."],
    [429, "RATE_LIMITED", /That was too fast/],
  ])("explains a %i %s", async (status, code, text) => {
    server.use(loginRefuses("post", "sign-up/email", status, code));
    const { user } = openApp("/sign-up");
    await fillIn(user);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("refuses a short password before it asks the API", async () => {
    const { user } = openApp("/sign-up");
    await user.type(await screen.findByLabelText("Password"), "short{Enter}");
    expect(await screen.findByText("This is too short")).toBeInTheDocument();
  });
});

describe("the page that asks to confirm the address", () => {
  beforeEach(() => {
    asVisitor();
  });

  it("sends the email once more", async () => {
    server.use(login("post", "send-verification-email"));
    const { user } = openApp("/verify-email?email=rojda%40example.test");
    await user.click(await screen.findByRole("button", { name: "Send again" }));
    expect(
      await screen.findByText("The email was sent again"),
    ).toBeInTheDocument();
  });

  it("says why it couldn't be sent", async () => {
    server.use(
      loginRefuses(
        "post",
        "send-verification-email",
        503,
        "MAIL_SERVER_MISSING",
      ),
    );
    const { user } = openApp("/verify-email?email=rojda%40example.test");
    await user.click(await screen.findByRole("button", { name: "Send again" }));
    expect(await screen.findByText(/No email can be sent/)).toBeInTheDocument();
  });

  it("offers no button without an address", async () => {
    openApp("/verify-email");
    await screen.findByText(/We sent you a link/);
    expect(
      screen.queryByRole("button", { name: "Send again" }),
    ).not.toBeInTheDocument();
  });
});
