import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { login, loginRefuses } from "../../support/answers";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asSuperAdmin } from "../../support/world";

type User = ReturnType<typeof openApp>["user"];

const open = async () => {
  const app = openApp("/account");
  await screen.findByRole("heading", { name: "Your account" });
  return app;
};

/** Fills in the dialog that asks who it is. */
async function prove(user: User, button: string, code?: string) {
  const dialog = await screen.findByRole("dialog");
  await user.type(within(dialog).getByLabelText("Password"), "my-password");
  if (code !== undefined)
    await user.type(within(dialog).getByLabelText(/^Code from/), code);
  await user.click(within(dialog).getByRole("button", { name: button }));
}

describe("the second step", () => {
  it("is turned on with an authenticator, and gives recovery codes", async () => {
    asSuperAdmin({ twoFactorEnabled: false });
    server.use(
      login("post", "two-factor/enable", {
        totpURI: "otpauth://totp/Acme:azad?secret=ABCDEFGH",
        backupCodes: ["aaaaa-11111"],
      }),
      http.post("*/api/auth/two-factor/verify-totp", () => {
        asSuperAdmin();
        return HttpResponse.json({});
      }),
    );
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    await prove(user, "Continue");
    expect(await screen.findByText("ABCD EFGH")).toBeInTheDocument();
    await expectAccessible();
    await user.click(screen.getByRole("textbox", { name: "Digit 1 of 6" }));
    await user.keyboard("123456");
    expect(await screen.findByText("aaaaa-11111")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "I saved them" }));
    expect(
      await screen.findByRole("button", { name: "Turn off" }),
    ).toBeInTheDocument();
  });

  it("stays off when the setup is left", async () => {
    asSuperAdmin({ twoFactorEnabled: false });
    server.use(
      login("post", "two-factor/enable", {
        totpURI: "otpauth://totp/Acme:azad?secret=ABCDEFGH",
        backupCodes: [],
      }),
    );
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    await prove(user, "Continue");
    await screen.findByText("ABCD EFGH");
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Turn on" })).toBeInTheDocument();
  });

  it("asks for the password and a code before it changes", async () => {
    asSuperAdmin();
    const sent: unknown[] = [];
    server.use(
      http.post(
        "*/api/auth/two-factor/generate-backup-codes",
        async ({ request }) => {
          sent.push(await request.json());
          return HttpResponse.json({ backupCodes: ["ccccc-33333"] });
        },
      ),
      http.post("*/api/auth/two-factor/disable", () => {
        asSuperAdmin({ twoFactorEnabled: false });
        return HttpResponse.json({});
      }),
    );
    const { user } = await open();
    await user.click(
      screen.getByRole("button", { name: "New recovery codes" }),
    );
    await expectAccessible();
    await prove(user, "New recovery codes", "123456");
    expect(await screen.findByText("ccccc-33333")).toBeInTheDocument();
    expect(sent).toEqual([{ password: "my-password", code: "123456" }]);
    await user.click(screen.getByRole("button", { name: "I saved them" }));

    await user.click(await screen.findByRole("button", { name: "Turn off" }));
    await prove(user, "Turn off", "123456");
    expect(
      await screen.findByRole("button", { name: "Turn on" }),
    ).toBeInTheDocument();
  });

  it("doesn't say which of the two was wrong", async () => {
    asSuperAdmin();
    server.use(
      loginRefuses("post", "two-factor/disable", 403, "CONFIRMATION_FAILED"),
    );
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Turn off" }));
    await prove(user, "Turn off", "000000");
    expect(
      await screen.findByText("The password or the code is wrong."),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("the password", () => {
  async function change(user: User) {
    await user.type(screen.getByLabelText("Current password"), "the-old-one");
    await user.type(
      screen.getByLabelText("New password"),
      "a-new-long-password{Enter}",
    );
  }

  it("is changed", async () => {
    asSuperAdmin();
    server.use(login("post", "change-password"));
    const { user } = await open();
    await change(user);
    expect(
      await screen.findByText("Your password is saved"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });

  it("says at the field that the current one is wrong", async () => {
    asSuperAdmin();
    server.use(
      loginRefuses("post", "change-password", 400, "INVALID_PASSWORD"),
    );
    const { user } = await open();
    await change(user);
    expect(
      await screen.findByText("This password is wrong."),
    ).toBeInTheDocument();
  });
});

it("keeps the language and the theme in this browser", async () => {
  asSuperAdmin();
  const { user } = await open();
  await user.click(screen.getByRole("combobox", { name: "Theme" }));
  await user.click(await screen.findByRole("option", { name: "Dark" }));
  expect(localStorage.getItem("theme")).toBe("dark");
  await user.click(screen.getByRole("combobox", { name: "Language" }));
  await user.click(await screen.findByRole("option", { name: "Kurdî" }));
  expect(
    await screen.findByRole("heading", { name: "Hesabê te" }),
  ).toBeInTheDocument();
  expect(localStorage.getItem("language")).toBe("ku");
});
