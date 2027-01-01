import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ServerMessages } from "../../../src/shared/live/messages";
import { says, withLive } from "../../support/calls";
import {
  aChat,
  direct,
  DIRECT_ID,
  group,
  GROUP_ID,
  ME,
  message,
} from "../../support/chat";
import { pageIs, pageIsItself, withNotices } from "../../support/notices";
import { openApp } from "../../support/open-app";
import { noBrowser } from "../../support/push";
import { server } from "../../support/server";
import { SAHEL } from "../../support/world";

vi.mock(import("../../../src/shared/live/connection"), async (original) => ({
  ...(await original()),
  openLiveConnection: (await import("../../support/calls")).openFakeLive,
}));

beforeEach(() => {
  withLive();
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  aChat({ conversations: [direct(), group()] });
  server.use(
    http.delete(
      "*/v1/push-subscriptions/:id",
      () => new HttpResponse(null, { status: 204 }),
    ),
  );
});
afterEach(() => {
  pageIsItself();
  noBrowser();
});

/** Somebody writes. */
const writes = (number: number, changes: object = {}) => {
  const body = { message: message(number, changes) };
  says({
    type: "MESSAGE_CREATED",
    body: body as unknown as ServerMessages["MESSAGE_CREATED"],
  });
};

/** The app is open on a page without messages, behind other windows. */
async function behind(
  situation: Parameters<typeof withNotices>[0] = {},
  page = "/organization",
) {
  const notices = await withNotices(situation);
  const app = openApp(page);
  await screen.findByRole("link", { name: /1 conversation with unread/ });
  pageIs("hidden");
  return { notices, ...app };
}

describe("a message while the page is hidden", () => {
  it("is shown as a push would be, with who wrote and what", async () => {
    const { notices } = await behind();
    writes(2, { text: "Silav" });
    await waitFor(() => {
      expect(notices.shown()).toHaveLength(1);
    });
    expect(notices.shown()[0]).toMatchObject({
      title: "Dilan Azad",
      body: "Silav",
      tag: `conversation-${DIRECT_ID}`,
      data: { path: `/chats/${DIRECT_ID}`, organizationId: SAHEL.id },
    });
    writes(1, { conversationId: GROUP_ID, type: "LIKE", text: undefined });
    await waitFor(() => {
      expect(notices.shown()).toHaveLength(2);
    });
    expect(notices.shown()[1]).toMatchObject({
      title: "Harvest: Dilan Azad",
      body: "👍",
    });
  });

  it("is there once, also when a push brings it too", async () => {
    const { notices } = await behind();
    writes(2);
    await waitFor(() => {
      expect(notices.shown()).toHaveLength(1);
    });
    const [before] = notices.shown();
    await notices.push(
      {
        type: "MESSAGE_CREATED",
        organizationId: SAHEL.id,
        conversationId: DIRECT_ID,
      },
      { title: "Dilan Azad", body: "Text 2" },
    );
    expect(notices.shown()).toEqual([before]);
  });

  it("says nothing of one that the person wrote on another device", async () => {
    const { notices } = await behind();
    writes(2, { sender: ME });
    await notices.settled();
    expect(notices.pops).toEqual([]);
  });

  it("tells of a missed call, and not of one that was answered", async () => {
    const { notices } = await behind();
    const call = { callId: "k", video: false, durationSeconds: 0 };
    writes(2, { type: "CALL", call: { ...call, outcome: "COMPLETED" } });
    await notices.settled();
    expect(notices.pops).toEqual([]);
    writes(3, { type: "CALL", call: { ...call, outcome: "MISSED" } });
    await waitFor(() => {
      expect(notices.shown()[0]?.body).toBe("📞 Missed voice call");
    });
  });
});

describe("nothing is shown", () => {
  it.each([
    ["without the permission", { permission: "default" }],
    ["after a no to the browser", { permission: "denied" }],
    ["while the setting is off", { wants: false }],
  ] as const)("%s", async (_, situation) => {
    const { notices } = await behind(situation);
    writes(2);
    await notices.settled();
    expect(notices.pops).toEqual([]);
  });

  it("while another window of the app is in front", async () => {
    const { notices } = await behind();
    notices.windows.push({ focused: true });
    writes(2);
    await notices.settled();
    expect(notices.pops).toEqual([]);
  });

  it("of the conversation that is being read, until the page is hidden", async () => {
    const notices = await withNotices();
    openApp(`/chats/${DIRECT_ID}`);
    await screen.findByText("This is the beginning of the conversation");
    writes(2);
    await screen.findAllByText("Text 2");
    await notices.settled();
    expect(notices.pops).toEqual([]);
    pageIs("hidden");
    writes(3);
    await waitFor(() => {
      expect(notices.shown()[0]?.body).toBe("Text 3");
    });
  });
});

describe("what is shown goes", () => {
  it("when the conversation was read on another device, and only that one", async () => {
    const { notices } = await behind();
    writes(2);
    writes(1, { conversationId: GROUP_ID });
    await waitFor(() => {
      expect(notices.shown()).toHaveLength(2);
    });
    says({
      type: "RECEIPT_CHANGED",
      body: {
        receipt: {
          conversationId: DIRECT_ID,
          userId: ME.userId,
          deliveredNumber: 2,
          readNumber: 2,
        },
      },
    });
    await waitFor(() => {
      expect(notices.shown().map(({ tag }) => tag)).toEqual([
        `conversation-${GROUP_ID}`,
      ]);
    });
  });

  it("but not when a push knows more than this page", async () => {
    const { notices } = await behind();
    await notices.settled();
    await notices.push(
      { type: "MESSAGE_CREATED", conversationId: DIRECT_ID },
      { title: "Dilan Azad", body: "Later" },
    );
    writes(1, { conversationId: GROUP_ID });
    says({
      type: "RECEIPT_CHANGED",
      body: {
        receipt: {
          conversationId: GROUP_ID,
          userId: ME.userId,
          deliveredNumber: 1,
          readNumber: 1,
        },
      },
    });
    await notices.settled();
    expect(notices.shown().map(({ body }) => body)).toEqual(["Later"]);
  });

  it("at the logout, and nothing comes after it", async () => {
    server.use(http.post("*/api/auth/sign-out", () => HttpResponse.json({})));
    const { notices, user, address } = await behind();
    writes(2);
    await waitFor(() => {
      expect(notices.shown()).toHaveLength(1);
    });
    await user.click(screen.getByRole("button", { name: /Account menu/ }));
    await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => {
      expect(address()).toBe("/sign-in");
    });
    expect(notices.shown()).toEqual([]);
    writes(3);
    await notices.settled();
    expect(notices.pops).toHaveLength(1);
  });
});
