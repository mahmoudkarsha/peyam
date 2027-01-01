import { act, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stopAtOnce } from "../../../src/features/calls/data/call-actions";
import {
  call,
  CALL_ID,
  named,
  PAIR_ID,
  says,
  withConversations,
  withDevices,
  withLive,
} from "../../support/calls";
import { withNotices } from "../../support/notices";
import { openApp } from "../../support/open-app";
import { noBrowser } from "../../support/push";
import { server } from "../../support/server";
import { asUser, SAHEL } from "../../support/world";

vi.mock(import("../../../src/shared/live/connection"), async (original) => ({
  ...(await original()),
  openLiveConnection: (await import("../../support/calls")).openFakeLive,
}));

beforeEach(() => {
  withDevices();
  withLive();
  asUser();
  withConversations();
  server.use(
    http.get(`*/v1/calls/${CALL_ID}`, () => HttpResponse.json(call())),
  );
});
afterEach(() => {
  act(stopAtOnce);
  noBrowser();
  // What `noBrowser` takes away too, for the end of the call.
  withDevices();
});

/** Dilan calls while the app is behind other windows. */
async function ringing(change: object = {}) {
  const notices = await withNotices();
  const app = openApp("/calls");
  await screen.findByRole("button", { name: named("Call Dilan Ferat") });
  says({ type: "CALL_RINGING", body: { call: call(change) } });
  await waitFor(() => {
    expect(notices.shown()).toHaveLength(1);
  });
  return { ...app, notices };
}

const press = async (
  { user }: Pick<Awaited<ReturnType<typeof ringing>>, "user">,
  name: string,
) => {
  await user.click(await screen.findByRole("button", { name }));
};
const ends = (reason: "NO_ANSWER" | "ANSWERED_ELSEWHERE") => {
  says({
    type: "CALL_ENDED",
    body: { callId: CALL_ID, conversationId: PAIR_ID, reason },
  });
};

it("says who calls and how, and leads to the conversation", async () => {
  const { notices } = await ringing({ video: true });
  expect(notices.shown()[0]).toMatchObject({
    title: "Dilan Ferat",
    body: "Incoming video call",
    requireInteraction: true,
    data: { path: `/chats/${PAIR_ID}`, organizationId: SAHEL.id },
  });
});

it.each([
  [
    "is taken",
    (app: Awaited<ReturnType<typeof ringing>>) => press(app, "Accept"),
  ],
  [
    "is declined",
    (app: Awaited<ReturnType<typeof ringing>>) => press(app, "Decline"),
  ],
  [
    "isn't answered",
    () => {
      ends("NO_ANSWER");
    },
  ],
  [
    "is answered on another device",
    () => {
      ends("ANSWERED_ELSEWHERE");
    },
  ],
  [
    "rings on a page that closes",
    () => {
      act(() => {
        window.dispatchEvent(new Event("pagehide"));
      });
    },
  ],
])("goes when the call %s", async (_, over) => {
  const app = await ringing();
  await over(app);
  await waitFor(() => {
    expect(app.notices.shown()).toEqual([]);
  });
});

it("isn't shown while a window of the app is in front", async () => {
  const notices = await withNotices();
  notices.windows.push({ focused: true });
  openApp("/calls");
  await screen.findByRole("button", { name: named("Call Dilan Ferat") });
  says({ type: "CALL_RINGING", body: { call: call() } });
  await screen.findByRole("button", { name: "Accept" });
  await notices.settled();
  expect(notices.pops).toEqual([]);
});
