import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { loginRefuses } from "../../support/answers";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, asVisitor } from "../../support/world";

const firstBox = () => screen.findByRole("textbox", { name: "Digit 1 of 6" });

describe("the second step", () => {
  beforeEach(() => {
    asVisitor();
  });

  it("takes a code and goes on", async () => {
    const sent: unknown[] = [];
    const { user, address } = openApp("/two-factor?redirect=%2Faccount");
    server.use(
      http.post("*/api/auth/two-factor/verify-totp", async ({ request }) => {
        sent.push(await request.json());
        asUser();
        return HttpResponse.json({});
      }),
    );
    await user.click(await firstBox());
    await user.keyboard("123456");
    await waitFor(() => {
      expect(address()).toBe("/account");
    });
    expect(sent).toEqual([{ code: "123456" }]);
  });

  it("takes a recovery code", async () => {
    const { user, address } = openApp("/two-factor");
    server.use(
      http.post("*/api/auth/two-factor/verify-backup-code", () => {
        asUser();
        return HttpResponse.json({});
      }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Use a recovery code" }),
    );
    await user.type(
      screen.getByLabelText("Recovery code"),
      "abcde-12345{Enter}",
    );
    await waitFor(() => {
      expect(address()).toBe("/chats");
    });
  });

  it.each([
    [401, "INVALID_CODE", "This code is wrong."],
    [401, "INVALID_TWO_FACTOR_COOKIE", /Your sign-in took too long/],
    [400, "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE", /Too many wrong codes/],
    [401, "ACCOUNT_TEMPORARILY_LOCKED", /The account is locked/],
    [429, "RATE_LIMITED", /That was too fast/],
  ])("explains a %i %s", async (status, code, text) => {
    server.use(loginRefuses("post", "two-factor/verify-totp", status, code));
    const { user } = openApp("/two-factor");
    await user.click(await firstBox());
    await user.keyboard("000000");
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("explains a recovery code that was used already", async () => {
    server.use(
      loginRefuses(
        "post",
        "two-factor/verify-backup-code",
        401,
        "INVALID_BACKUP_CODE",
      ),
    );
    const { user } = openApp("/two-factor");
    await user.click(
      await screen.findByRole("button", { name: "Use a recovery code" }),
    );
    await user.type(screen.getByLabelText("Recovery code"), "old{Enter}");
    expect(await screen.findByText(/was used already/)).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Use the authenticator app" }),
    );
    expect(await firstBox()).toBeInTheDocument();
  });
});
