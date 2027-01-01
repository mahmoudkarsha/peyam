import { afterEach, describe, expect, it } from "vitest";
import { showRinging } from "../../../src/features/notifications";
import { withNotices } from "../../support/notices";
import { noBrowser } from "../../support/push";
import { me } from "../../support/world";

afterEach(() => {
  noBrowser();
  localStorage.clear();
});

const CALL = {
  callId: "k",
  conversationId: "c",
  title: "Dilan",
  body: "Incoming voice call",
};
const rings = () => showRinging(me().user.id, CALL);

describe("a call that rings on a hidden page", () => {
  it("stays on the screen until it is over", async () => {
    const notices = await withNotices();
    const stop = rings();
    await notices.settled();
    expect(notices.shown()).toMatchObject([
      { ...SHOWN, requireInteraction: true },
    ]);
    stop();
    await notices.settled();
    expect(notices.shown()).toEqual([]);
  });

  it("is there once when two tabs ring, and gone when both stop", async () => {
    const notices = await withNotices();
    const stops = [rings(), rings()];
    await notices.settled();
    expect(notices.shown()).toHaveLength(1);
    for (const stop of stops) stop();
    await notices.settled();
    expect(notices.shown()).toEqual([]);
  });

  it("never stays behind when it ends while it is still on its way", async () => {
    const notices = await withNotices();
    rings()();
    await notices.settled();
    expect(notices.pops).toEqual([]);

    const stop = rings();
    // The worker has heard of it and hasn't shown it yet.
    while (notices.told.length === 0) await Promise.resolve();
    expect(notices.shown()).toEqual([]);
    stop();
    await notices.settled();
    expect(notices.pops).toHaveLength(1);
    expect(notices.shown()).toEqual([]);
  });

  it("isn't shown when the person signed out on the way", async () => {
    const notices = await withNotices();
    rings();
    while (notices.told.length === 0) await Promise.resolve();
    await notices.unsubscribe();
    await notices.settled();
    expect(notices.pops).toEqual([]);
  });
});

const SHOWN = {
  title: "Dilan",
  body: "Incoming voice call",
  tag: "call-k",
  data: { path: "/chats/c" },
};
