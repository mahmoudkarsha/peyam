import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stopAtOnce } from "../../../src/features/calls/data/call-actions";
import { rememberedCall } from "../../../src/features/calls/data/remembered-call";
import { liveState } from "../../../src/shared/live/live";
import { problem } from "../../support/answers";
import {
  call,
  CALL_ID,
  devices,
  DILAN,
  GROUP_ID,
  lights,
  ME,
  named,
  says,
  withConversations,
  withDevices,
  withLive,
} from "../../support/calls";
import { expectAccessible } from "../../support/expect-accessible";
import { FakeRoom, person } from "../../support/media-server";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser } from "../../support/world";

vi.mock(import("../../../src/shared/live/connection"), async (original) => ({
  ...(await original()),
  openLiveConnection: (await import("../../support/calls")).openFakeLive,
}));

vi.mock("livekit-client", async () => {
  const { mediaServerLibrary } = await import("../../support/media-server");
  return mediaServerLibrary;
});

const ACCESS = { url: "wss://calls.test", token: "secret-token" };
const GROUP_CALL = {
  conversationId: GROUP_ID,
  conversationName: "Team",
  route: "MEDIA_SERVER",
  status: "ONGOING",
  myState: "NONE",
  offer: undefined,
};
const connection = (change: object = {}) => ({
  callId: CALL_ID,
  conversationId: GROUP_ID,
  route: "MEDIA_SERVER",
  video: false,
  recorded: false,
  mediaServer: ACCESS,
  ...change,
});

/** A call goes on in the group, and the user may enter it. */
function withOngoing(change: object = {}) {
  const ongoing = call({ ...GROUP_CALL, ...change });
  server.use(
    http.get("*/v1/calls", () => HttpResponse.json({ items: [ongoing] })),
    http.get(`*/v1/calls/${CALL_ID}`, () => HttpResponse.json(ongoing)),
    http.post(`*/v1/calls/${CALL_ID}/join`, () =>
      HttpResponse.json(connection(change)),
    ),
  );
}

const button = (name: string) =>
  screen.findByRole("button", { name: named(name) });

/** The user is in the call of the group, with Dilan. */
async function inTheCall(change: object = {}) {
  const sent = withLive();
  withOngoing(change);
  const app = openApp("/calls");
  await app.user.click(await button("Join the call in Team"));
  await waitFor(() => {
    expect(FakeRoom.last.sent.has("microphone")).toBe(true);
  });
  const dilan = person(DILAN.userId);
  FakeRoom.last.tells("ParticipantConnected", dilan);
  return { ...app, sent, dilan, room: FakeRoom.last };
}

beforeEach(() => {
  withDevices();
  FakeRoom.all = [];
  FakeRoom.isReachable = true;
  asUser();
  withConversations();
});
afterEach(() => {
  act(stopAtOnce);
  rememberedCall.forget();
});

describe("calling a group", () => {
  it("is at once in the room, with the microphone alone", async () => {
    withLive({ CALL_START: { connection: connection({ video: true }) } });
    const { user } = openApp("/calls");
    await user.click(await button("Call Team"));
    await screen.findByRole("dialog", { name: "Team" });
    await waitFor(() => {
      expect(FakeRoom.last.sent.size).toBe(2);
    });
    expect(FakeRoom.last.access).toEqual([ACCESS.url, ACCESS.token]);
    await screen.findByText("Nobody else is here yet");
  });

  it("enters the call of somebody who was quicker", async () => {
    const sent = withLive({ CALL_START: "CALL_IN_PROGRESS" });
    const { user } = openApp("/calls");
    const callBack = await button("Call Team");
    withOngoing();
    await user.click(callBack);
    await waitFor(() => {
      expect(FakeRoom.last.sent.has("microphone")).toBe(true);
    });
    expect(sent.map(({ type }) => type)).toEqual(["CALL_START"]);
  });

  it("says when the media server can't be reached, without its address", async () => {
    FakeRoom.isReachable = false;
    const sent = withLive({ CALL_START: { connection: connection() } });
    const { user } = openApp("/calls");
    await user.click(await button("Call Team"));
    await screen.findByRole("region", { name: named("Call with Team") });
    expect(lights()).toBe(0);
    expect(FakeRoom.last.isLeft).toBe(true);
    expect(sent.at(-1)?.type).toBe("CALL_HANG_UP");
    expect(document.body).not.toHaveTextContent("calls.test");
  });
});

describe("joining", () => {
  it("never starts the camera by itself", async () => {
    await inTheCall({ video: true });
    expect(devices.getUserMedia).toHaveBeenCalledTimes(1);
    expect(FakeRoom.last.sent.has("camera")).toBe(false);
  });

  it("listens without a microphone", async () => {
    withLive();
    withOngoing();
    devices.getUserMedia.mockRejectedValue(
      new DOMException("no", "NotFoundError"),
    );
    const { user } = openApp("/calls");
    await user.click(await button("Join the call in Team"));
    await screen.findByText("No microphone was found.");
    expect(FakeRoom.last.isLeft).toBe(false);
  });

  it.each([
    ["CALL_FULL", 409],
    ["CALL_NOT_FOUND", 404],
    ["CALL_REMOVED", 403],
  ])("says why it can't: %s", async (code, status) => {
    withLive();
    withOngoing();
    server.use(
      http.post(`*/v1/calls/${CALL_ID}/join`, () => problem(status, code)),
    );
    const { user } = openApp("/calls");
    await user.click(await button("Join the call in Team"));
    await screen.findByRole("region", { name: named("Call with Team") });
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
    expect(lights()).toBe(0);
    expect(FakeRoom.all).toEqual([]);
  });

  it("asks before a recorded one, which then always shows it", async () => {
    withLive();
    withOngoing({ recorded: true });
    const { user } = openApp("/calls");
    await user.click(await button("Join the call in Team"));
    await screen.findByRole("alertdialog", { name: "This call is recorded" });
    expect(devices.getUserMedia).not.toHaveBeenCalled();
    expect(FakeRoom.all).toEqual([]);
    await user.click(await button("Join the call"));
    const dialog = await screen.findByRole("dialog", { name: "Team" });
    expect(within(dialog).getByText("Recorded")).toBeVisible();
    await user.click(await button("Make the call small"));
    const small = screen.getByRole("region", { name: named("Call with Team") });
    expect(within(small).getByText("Recorded")).toBeVisible();
  });

  it("shows the sign as soon as a running call is recorded", async () => {
    await inTheCall();
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByText("Recorded")).toBeNull();
    says({
      type: "CALL_RECORDING_CHANGED",
      body: { callId: CALL_ID, active: true },
    });
    expect(within(dialog).getByText("Recorded")).toBeVisible();
  });
});

describe("in the room", () => {
  it("shows who is there, who speaks and whose camera is on", async () => {
    const { dilan, room } = await inTheCall();
    const dialog = screen.getByRole("dialog", { name: "Team" });
    const camera = dilan.sends("camera");
    room.tells("TrackSubscribed", camera, {}, dilan);
    await within(dialog).findByLabelText(named("Camera of Dilan Ferat"));
    room.tells("ActiveSpeakersChanged", [dilan]);
    await within(dialog).findByText("Is speaking");
    await expectAccessible();

    dilan.sends("camera", true);
    room.tells("TrackMuted", {}, dilan);
    await waitFor(() => {
      expect(
        within(dialog).queryByLabelText(named("Camera of Dilan Ferat")),
      ).toBeNull();
    });
  });

  it("doesn't show the recorder as a person", async () => {
    const { room } = await inTheCall();
    room.tells("ParticipantConnected", person("recorder", 2));
    await button("People in the call: 2 people");
  });

  it("comes back after an interruption", async () => {
    const { room } = await inTheCall();
    room.tells("Reconnecting");
    expect(
      await screen.findAllByText("Connection lost, trying again…"),
    ).not.toHaveLength(0);
    room.tells("Reconnected");
    await screen.findByRole("timer");
    expect(lights()).toBe(1);
  });

  it("goes on without the live connection", async () => {
    const { room } = await inTheCall();
    act(() => {
      liveState.set({ status: "offline" });
    });
    expect(room.isLeft).toBe(false);
    expect(lights()).toBe(1);
  });

  it("offers the way back after it broke", async () => {
    const { user, room } = await inTheCall();
    room.tells("Disconnected");
    expect(lights()).toBe(0);
    await user.click(await button("Join again"));
    await waitFor(() => {
      expect(FakeRoom.all).toHaveLength(2);
    });
  });

  it.each([
    [2, "You joined this call on another device", true],
    [4, "You were removed from the call", false],
    [5, "The call has ended", false],
  ])("is over for the reason %s", async (reason, text, isBackPossible) => {
    const { room } = await inTheCall();
    room.tells("Disconnected", reason);
    expect(await screen.findAllByText(text)).not.toHaveLength(0);
    expect(lights()).toBe(0);
    expect(screen.queryByRole("button", { name: "Join again" }) !== null).toBe(
      isBackPossible,
    );
  });

  it("says when somebody muted the user or stopped their camera", async () => {
    const { user, room } = await inTheCall();
    await user.click(await button("Camera"));
    await waitFor(() => {
      expect(lights()).toBe(2);
    });
    room.tells(
      "TrackMuted",
      { source: "camera", isMuted: true },
      { isLocal: true },
    );
    await screen.findByText(/switched your camera off/);
    expect(lights()).toBe(1);
    room.tells(
      "TrackMuted",
      { source: "microphone", isMuted: true },
      { isLocal: true },
    );
    await screen.findByText("Somebody who runs the call muted you.");
    expect(await button("Microphone")).toHaveAttribute("aria-pressed", "false");
  });
});

describe("who runs the call", () => {
  it("mutes, removes and ends it for everybody, after a question", async () => {
    const asked: unknown[] = [];
    const note = async ({ request }: { request: Request }) => {
      asked.push([
        request.method,
        new URL(request.url).pathname.split(CALL_ID)[1],
        await request.text(),
      ]);
      return new HttpResponse(null, { status: 204 });
    };
    server.use(
      http.post(`*/v1/calls/${CALL_ID}/*`, note),
      http.delete(`*/v1/calls/${CALL_ID}/*`, note),
    );
    const { user } = await inTheCall();
    asked.length = 0;
    await user.click(await button("People in the call: 2 people"));
    await user.click(await button("What to do with Dilan Ferat"));
    await user.click(
      await screen.findByRole("menuitem", { name: named("Mute Dilan Ferat") }),
    );
    await waitFor(() => {
      expect(asked).toHaveLength(1);
    });
    expect(JSON.stringify(asked[0])).toContain("MICROPHONE");

    await user.click(await button("What to do with Dilan Ferat"));
    await user.click(
      await screen.findByRole("menuitem", {
        name: named("Remove Dilan Ferat from the call"),
      }),
    );
    expect(asked).toHaveLength(1);
    await user.click(await button("Remove"));
    await waitFor(() => {
      expect(asked).toHaveLength(2);
    });

    await user.click(await button("End the call for everybody"));
    expect(asked).toHaveLength(2);
    const question = await screen.findByRole("alertdialog");
    await user.click(
      within(question).getByRole("button", {
        name: "End the call for everybody",
      }),
    );
    await waitFor(() => {
      expect(asked).toHaveLength(3);
    });
  });

  it("is nobody who only takes part", async () => {
    asUser({ role: "MEMBER" });
    const { user } = await inTheCall();
    await user.click(await button("People in the call: 2 people"));
    await screen.findByRole("dialog", { name: "People in the call" });
    expect(
      screen.queryByRole("button", { name: "End the call for everybody" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: /What to do/ })).toBeNull();
  });
});

describe("after a reload", () => {
  it("offers the way back, and switches nothing on by itself", async () => {
    withLive();
    withOngoing();
    rememberedCall.set(ME.userId, CALL_ID);
    const { user } = openApp("/account");
    const back = await button("Join again");
    await expectAccessible();
    expect(devices.getUserMedia).not.toHaveBeenCalled();
    await user.click(back);
    await waitFor(() => {
      expect(FakeRoom.all).toHaveLength(1);
    });
  });

  it("offers nothing to the next person at this computer", async () => {
    withLive();
    withOngoing();
    rememberedCall.set(DILAN.userId, CALL_ID);
    openApp("/calls");
    await button("Join the call in Team");
    expect(screen.queryByRole("button", { name: "Join again" })).toBeNull();
  });
});
