import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { aChat, DIRECT_ID } from "../../support/chat";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import { aBrowser, noBrowser } from "../../support/push";
import { server } from "../../support/server";
import { asUser, me, NEWROZ, SAHEL } from "../../support/world";

const SUBSCRIPTION = "88888888-8888-4888-8888-888888888888";
const SWITCH = { name: "Notify me on this device" };

/** A server that sends notifications, and what it was told. */
function sendsPush() {
  const told = { saved: [] as unknown[], deleted: [] as string[] };
  server.use(
    http.get("*/v1/push-settings", () =>
      HttpResponse.json({
        webPushEnabled: true,
        webPushPublicKey: "AQID",
        phonePushEnabled: false,
      }),
    ),
    http.post("*/v1/push-subscriptions", async ({ request }) => {
      told.saved.push(await request.json());
      return HttpResponse.json(
        { id: SUBSCRIPTION, createdAt: "2026-12-01T08:00:00Z" },
        { status: 201 },
      );
    }),
    http.delete("*/v1/push-subscriptions/:id", ({ params }) => {
      told.deleted.push(String(params["id"]));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return told;
}

afterEach(noBrowser);

describe("notifications", () => {
  it("are asked for only by the switch, and stopped by it", async () => {
    const browser = aBrowser();
    asUser();
    const told = sendsPush();
    const { user } = openApp("/account");

    const toggle = await screen.findByRole("switch", SWITCH);
    expect(browser.notification.requestPermission).not.toHaveBeenCalled();
    expect(toggle).not.toBeChecked();
    await expectAccessible();

    await user.click(toggle);
    await waitFor(() => {
      expect(toggle).toBeChecked();
    });
    expect(told.saved).toEqual([
      {
        endpoint: "https://push.test/one",
        keys: { p256dh: "p", auth: "a" },
      },
    ]);
    await waitFor(() => {
      expect(toggle).toBeEnabled();
    });
    await user.click(toggle);
    await waitFor(() => {
      expect(told.deleted).toEqual([SUBSCRIPTION]);
    });
    await waitFor(() => {
      expect(toggle).not.toBeChecked();
    });
  });

  it("stop before the logout, and the screen is cleared", async () => {
    const browser = aBrowser();
    asUser();
    const told = sendsPush();
    const deletedAtLogout: number[] = [];
    server.use(
      http.post("*/api/auth/sign-out", () => {
        deletedAtLogout.push(told.deleted.length);
        return HttpResponse.json({});
      }),
    );
    const { user, address } = openApp("/account");
    await user.click(await screen.findByRole("switch", SWITCH));
    await waitFor(() => {
      expect(told.saved).toHaveLength(1);
    });

    await user.click(screen.getByRole("button", { name: /Account menu/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    await waitFor(() => {
      expect(address()).toBe("/sign-in");
    });
    expect(deletedAtLogout).toEqual([1]);
    expect(browser.shown.close).toHaveBeenCalled();
    expect(localStorage.getItem("push")).toBeNull();
  });

  it("are told again at each start, and never pass to somebody else", async () => {
    const browser = aBrowser("granted");
    await browser.pushManager.subscribe();
    localStorage.setItem(
      "push",
      JSON.stringify({ userId: me().user.id, id: "old" }),
    );
    asUser();
    const told = sendsPush();
    openApp("/account");
    await waitFor(() => {
      expect(told.saved).toHaveLength(1);
    });
    expect(told.deleted).toEqual(["old"]);
    expect(await screen.findByRole("switch", SWITCH)).toBeChecked();
  });

  describe("after a change that makes a new login", () => {
    /** The app with notifications on, told to a server that gives the next subscription another ID. */
    async function withPush(twoFactorEnabled: boolean) {
      const browser = aBrowser("granted");
      await browser.pushManager.subscribe();
      localStorage.setItem(
        "push",
        JSON.stringify({ userId: me().user.id, id: SUBSCRIPTION }),
      );
      asUser({ twoFactorEnabled });
      const told = sendsPush();
      const { user } = openApp("/account");
      await waitFor(() => {
        expect(told.saved).toHaveLength(1);
      });
      server.use(
        http.post("*/v1/push-subscriptions", async ({ request }) => {
          told.saved.push(await request.json());
          return HttpResponse.json({ id: "of-the-new-login" }, { status: 201 });
        }),
      );
      return { told, user };
    }

    async function expectMoved(told: ReturnType<typeof sendsPush>) {
      // The last thing that happens: the one of the login before is taken back.
      await waitFor(() => {
        expect(told.deleted).toContain(SUBSCRIPTION);
      });
      expect(localStorage.getItem("push")).toContain("of-the-new-login");
    }

    it("go on when it was the password", async () => {
      server.use(
        http.post("*/api/auth/change-password", () => HttpResponse.json({})),
      );
      const { told, user } = await withPush(false);
      await user.type(
        await screen.findByLabelText("Current password"),
        "the-old-one",
      );
      await user.type(
        screen.getByLabelText("New password"),
        "a-new-long-password{Enter}",
      );
      await expectMoved(told);
    });

    it("go on when it was the second step", async () => {
      server.use(
        http.post("*/api/auth/two-factor/disable", () => HttpResponse.json({})),
      );
      const { told, user } = await withPush(true);
      await user.click(await screen.findByRole("button", { name: "Turn off" }));
      const dialog = await screen.findByRole("dialog");
      await user.type(within(dialog).getByLabelText("Password"), "my-password");
      await user.click(
        within(dialog).getByRole("button", { name: "Turn off" }),
      );
      await expectMoved(told);
    });
  });

  it("of somebody else are dropped, not taken over", async () => {
    const browser = aBrowser("granted");
    await browser.pushManager.subscribe();
    localStorage.setItem("push", JSON.stringify({ userId: "else", id: "x" }));
    asUser();
    const told = sendsPush();
    openApp("/account");
    await waitFor(() => {
      expect(localStorage.getItem("push")).toBeNull();
    });
    expect(await browser.pushManager.getSubscription()).toBeNull();
    expect(told.saved).toEqual([]);
  });

  it("say why there is no switch", async () => {
    aBrowser();
    asUser();
    openApp("/account");
    expect(
      await screen.findByText("Notifications are switched off on this server."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("switch", SWITCH)).not.toBeInTheDocument();
  });

  it("say so after a no to the browser, and without a browser that can", async () => {
    aBrowser("denied");
    asUser();
    sendsPush();
    openApp("/account");
    expect(
      await screen.findByText(
        "Notifications are blocked in your browser settings.",
      ),
    ).toBeInTheDocument();
  });

  it("lead to the conversation when the worker says so", async () => {
    const browser = aBrowser();
    aChat();
    const { address } = openApp("/organization");
    await screen.findByRole("heading", { level: 1 });

    act(() => {
      browser.serviceWorker.dispatchEvent(
        new MessageEvent("message", {
          data: {
            type: "OPEN_TARGET",
            target: {
              path: `/chats/${DIRECT_ID}`,
              organizationId: SAHEL.id,
            },
          },
        }),
      );
    });

    await waitFor(() => {
      expect(address()).toBe(`/chats/${DIRECT_ID}`);
    });
  });

  it("change the organization when a new window is opened for another one", async () => {
    let active = SAHEL.id;
    asUser();
    server.use(
      http.get("*/v1/me", () =>
        HttpResponse.json(me({ organizations: [SAHEL, NEWROZ], active })),
      ),
      http.post("*/api/auth/organization/set-active", () => {
        active = NEWROZ.id;
        return HttpResponse.json({});
      }),
    );
    const { address } = openApp(`/organization?organization=${NEWROZ.id}`);

    await waitFor(() => {
      expect(active).toBe(NEWROZ.id);
    });
    await waitFor(() => {
      expect(address()).toBe("/organization");
    });
  });
});
