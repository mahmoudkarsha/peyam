import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { login, loginRefuses, problem } from "../../support/answers";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser, me } from "../../support/world";

type User = ReturnType<typeof openApp>["user"];

const open = async () => {
  const app = openApp("/account");
  await screen.findByRole("heading", { name: "Your account" });
  return app;
};

/** Remembers what `PATCH /v1/me` was sent, and answers with it. */
function savesMe() {
  const sent: Record<string, string>[] = [];
  server.use(
    http.patch("*/v1/me", async ({ request }) => {
      const changes = (await request.json()) as Record<string, string>;
      sent.push(changes);
      const now = me();
      return HttpResponse.json({ ...now, user: { ...now.user, ...changes } });
    }),
  );
  return sent;
}

beforeEach(() => {
  asUser();
});

describe("the profile", () => {
  it("saves a new name, which the menu shows at once", async () => {
    const sent = savesMe();
    const { user } = await open();
    const name = screen.getByLabelText("Display name");
    await user.clear(name);
    await user.type(name, "Rojda A.{Enter}");
    expect(await screen.findByText("Profile saved")).toBeInTheDocument();
    expect(sent).toEqual([{ name: "Rojda A." }]);
    expect(
      screen.getByRole("button", { name: /^Account menu/ }),
    ).toHaveTextContent("Rojda A.");
  });

  it("changes the language of the app and of the emails", async () => {
    const sent = savesMe();
    const { user } = await open();
    await user.click(screen.getByRole("combobox", { name: "Language" }));
    await user.click(await screen.findByRole("option", { name: "Türkçe" }));
    expect(
      await screen.findByRole("heading", { name: "Hesabınız" }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(sent).toEqual([{ locale: "tr" }]);
    });
  });

  it("changes the theme", async () => {
    const { user } = await open();
    await user.click(screen.getByRole("combobox", { name: "Theme" }));
    await user.click(await screen.findByRole("option", { name: "Dark" }));
    expect(document.documentElement).toHaveClass("dark");
    await user.click(screen.getByRole("combobox", { name: "Theme" }));
    await user.click(await screen.findByRole("option", { name: "Light" }));
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("changes the language from the menu too", async () => {
    const sent = savesMe();
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: /^Account menu/ }));
    // With the keyboard: opened with the mouse, the submenu waits until the pointer is over it, which jsdom can't tell.
    (await screen.findByRole("menuitem", { name: "Language" })).focus();
    await user.keyboard("{ArrowRight}");
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Kurdî" }),
    );
    await waitFor(() => {
      expect(sent).toEqual([{ locale: "ku" }]);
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

  it("is changed, and the fields are empty again", async () => {
    server.use(login("post", "change-password"));
    const { user } = await open();
    await change(user);
    expect(
      await screen.findByText("Your password is saved"),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByLabelText("Current password")).toHaveValue("");
    });
  });

  it("says at the field that the current one is wrong", async () => {
    server.use(
      loginRefuses("post", "change-password", 400, "INVALID_PASSWORD"),
    );
    const { user } = await open();
    await change(user);
    expect(
      await screen.findByText("This password is wrong."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Current password")).toBeInvalid();
  });
});

describe("the second step", () => {
  async function givePassword(user: User, button: string) {
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Password"), "my-password");
    await user.click(within(dialog).getByRole("button", { name: button }));
  }

  it("is turned on with an authenticator, and gives recovery codes", async () => {
    server.use(
      login("post", "two-factor/enable", {
        totpURI: "otpauth://totp/Acme:rojda?secret=ABCDEFGH",
        backupCodes: ["aaaaa-11111", "bbbbb-22222"],
      }),
      http.post("*/api/auth/two-factor/verify-totp", () => {
        asUser({ twoFactorEnabled: true });
        return HttpResponse.json({});
      }),
    );
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    await expectAccessible();
    await givePassword(user, "Continue");

    expect(await screen.findByText("ABCD EFGH")).toBeInTheDocument();
    await expectAccessible();
    await user.click(screen.getByRole("textbox", { name: "Digit 1 of 6" }));
    await user.keyboard("123456");

    expect(await screen.findByText("aaaaa-11111")).toBeInTheDocument();
    await expectAccessible();
    await user.click(screen.getByRole("button", { name: "I saved them" }));
    expect(
      await screen.findByRole("button", { name: "Turn off" }),
    ).toBeInTheDocument();
  });

  it("stays off when the setup is left, and says when a code is wrong", async () => {
    server.use(
      login("post", "two-factor/enable", {
        totpURI: "otpauth://totp/Acme:rojda?secret=ABCDEFGH",
        backupCodes: [],
      }),
      loginRefuses("post", "two-factor/verify-totp", 401, "INVALID_CODE"),
    );
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    await givePassword(user, "Continue");
    await user.click(
      await screen.findByRole("textbox", { name: "Digit 1 of 6" }),
    );
    await user.keyboard("000000");
    expect(await screen.findByText("This code is wrong.")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Turn on" })).toBeInTheDocument();
  });

  it("gives new recovery codes, and can be turned off", async () => {
    asUser({ twoFactorEnabled: true });
    server.use(
      login("post", "two-factor/generate-backup-codes", {
        backupCodes: ["ccccc-33333"],
      }),
      http.post("*/api/auth/two-factor/disable", () => {
        asUser();
        return HttpResponse.json({});
      }),
    );
    const { user } = await open();
    await user.click(
      screen.getByRole("button", { name: "New recovery codes" }),
    );
    await givePassword(user, "New recovery codes");
    expect(await screen.findByText("ccccc-33333")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "I saved them" }));

    await user.click(await screen.findByRole("button", { name: "Turn off" }));
    await givePassword(user, "Turn off");
    expect(
      await screen.findByRole("button", { name: "Turn on" }),
    ).toBeInTheDocument();
  });

  it("asks again after a wrong password", async () => {
    server.use(
      loginRefuses("post", "two-factor/enable", 400, "INVALID_PASSWORD"),
    );
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    await givePassword(user, "Continue");
    expect(
      await screen.findByText("This password is wrong."),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("the logins", () => {
  it("name the devices, and end one that isn't known", async () => {
    let ended = "";
    server.use(
      http.delete("*/v1/me/sessions/:id", ({ params }) => {
        ended = String(params["id"]);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = await open();
    expect(await screen.findByText("Chrome · Windows")).toBeInTheDocument();
    expect(screen.getByText("This device")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /Sign out .*Unknown device/ }),
    );
    await waitFor(() => {
      expect(ended).toBe("s2");
    });
  });

  it("ends all others", async () => {
    server.use(
      http.post(
        "*/v1/me/sessions/revoke-others",
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const { user } = await open();
    await user.click(
      await screen.findByRole("button", { name: "Sign out all other devices" }),
    );
    expect(
      await screen.findByText("Your other devices are signed out"),
    ).toBeInTheDocument();
  });

  it("says when they couldn't be ended or loaded", async () => {
    server.use(
      http.post("*/v1/me/sessions/revoke-others", () =>
        problem(429, "RATE_LIMITED"),
      ),
      http.delete("*/v1/me/sessions/:id", () => problem(403, "FORBIDDEN")),
    );
    const { user } = await open();
    await user.click(
      await screen.findByRole("button", { name: "Sign out all other devices" }),
    );
    expect(await screen.findByText(/That was too fast/)).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /Sign out .*Unknown device/ }),
    );
    expect(
      await screen.findByText("You are not allowed to do that."),
    ).toBeInTheDocument();
  });

  it("offers to load them again", async () => {
    server.use(
      http.get("*/v1/me/sessions", () => problem(400, "VALIDATION_FAILED")),
    );
    const { user } = await open();
    const again = await screen.findByRole("button", { name: "Try again" });
    asUser();
    await user.click(again);
    expect(await screen.findByText("Chrome · Windows")).toBeInTheDocument();
  });
});
