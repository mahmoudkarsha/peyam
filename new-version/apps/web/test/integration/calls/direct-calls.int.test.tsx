import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stopAtOnce } from "../../../src/features/calls/data/call-actions";
import { liveState } from "../../../src/shared/live/live";
import {
  call,
  CALL_ID,
  devices,
  FakePeer,
  lights,
  named,
  PAIR_ID,
  says,
  stream,
  withConversations,
  withDevices,
  withLive,
} from "../../support/calls";
import { expectAccessible } from "../../support/expect-accessible";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser } from "../../support/world";

vi.mock(import("../../../src/shared/live/connection"), async (original) => ({
  ...(await original()),
  openLiveConnection: (await import("../../support/calls")).openFakeLive,
}));

const DIRECT = {
  CALL_START: {
    connection: {
      callId: CALL_ID,
      conversationId: PAIR_ID,
      route: "DIRECT",
      video: false,
      recorded: false,
    },
  },
};

beforeEach(() => {
  withDevices();
  asUser();
  withConversations();
  server.use(
    http.get(`*/v1/calls/${CALL_ID}`, () => HttpResponse.json(call())),
  );
});
afterEach(() => {
  act(stopAtOnce);
});

const button = (name: string) =>
  screen.findByRole("button", { name: named(name) });
const rings = (change: object = {}) => {
  says({ type: "CALL_RINGING", body: { call: call(change) } });
};

describe("calling somebody", () => {
  it("opens the microphone, rings there, connects and switches everything off at the end", async () => {
    const sent = withLive(DIRECT);
    const { user } = openApp("/calls");
    await user.click(await button("Call Dilan Ferat"));

    const dialog = await screen.findByRole("dialog", {
      name: named("Dilan Ferat"),
    });
    await within(dialog).findByText("Ringing…");
    await expectAccessible();
    expect(sent.map(({ type }) => type)).toEqual([
      "CALL_START",
      "CALL_OFFER",
      "ICE_CANDIDATE_SEND",
    ]);
    expect(sent[1]?.body).toEqual({ callId: CALL_ID, offer: "my offer" });
    // Only the fields of the contract.
    expect(sent[2]?.body).toEqual({
      callId: CALL_ID,
      candidate: { candidate: "mine", sdpMid: "0" },
    });
    expect(FakePeer.last.configuration).toMatchObject({
      iceServers: [{ urls: ["turn:relay.test"], username: "u" }],
    });
    expect(FakePeer.last.sent.get("video")).toBeNull();

    says({
      type: "ICE_CANDIDATE_ADDED",
      body: { callId: CALL_ID, candidate: { candidate: "early" } },
    });
    expect(FakePeer.last.candidates).toEqual([]);
    says({
      type: "CALL_ANSWERED",
      body: { callId: CALL_ID, answer: "their answer" },
    });
    await waitFor(() => {
      expect(FakePeer.last.candidates).toEqual([{ candidate: "early" }]);
    });
    FakePeer.last.becomes("connected");
    await within(dialog).findByRole("timer", { name: "Length of the call" });
    expect(lights()).toBe(1);

    await user.click(
      within(dialog).getByRole("button", { name: "Leave the call" }),
    );
    expect(lights()).toBe(0);
    expect(FakePeer.last.connectionState).toBe("closed");
    expect(sent.at(-1)).toEqual({
      type: "CALL_HANG_UP",
      body: { callId: CALL_ID },
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each([
    ["CALL_BUSY", "The other person is in a call."],
    ["CALL_DISABLED", "Calls are switched off in this organization."],
    ["MEDIA_SERVER_UNAVAILABLE", /isn't possible right now/],
    ["RECORDING_SPACE_FULL", /there is no room for it/],
    ["RECORDING_UNAVAILABLE", /must be recorded, and that isn't possible/],
    ["NO_CONNECTION", /There is no connection/],
    ["SOMETHING_NEW", "Something went wrong. Please try again."],
  ])("says why it can't: %s", async (code, text) => {
    withLive({ CALL_START: code });
    const { user } = openApp("/calls");
    await user.click(await button("Call Dilan Ferat"));
    const card = await screen.findByRole("region", {
      name: named("Call with Dilan Ferat"),
    });
    expect(within(card).getByText(text)).toBeVisible();
    expect(lights()).toBe(0);
    await user.click(within(card).getByRole("button", { name: "Close" }));
    expect(card).not.toBeInTheDocument();
  });

  it("calls nobody without a microphone", async () => {
    const sent = withLive(DIRECT);
    devices.getUserMedia.mockRejectedValue(
      new DOMException("no", "NotAllowedError"),
    );
    const { user } = openApp("/calls");
    await user.click(await button("Call Dilan Ferat"));
    expect(
      await screen.findAllByText(/doesn't allow the microphone/),
    ).not.toHaveLength(0);
    expect(sent).toEqual([]);
  });

  it("closes a microphone that opens after the user hung up", async () => {
    const sent = withLive(DIRECT);
    let open: (given: MediaStream) => void = () => {};
    devices.getUserMedia.mockReturnValue(
      new Promise((resolve) => {
        open = resolve;
      }),
    );
    const { user } = openApp("/calls");
    await user.click(await button("Call Dilan Ferat"));
    await user.click(await button("Leave the call"));
    await act(async () => {
      open(stream("audio"));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(devices.opened).toHaveLength(1);
      expect(lights()).toBe(0);
    });
    expect(sent).toEqual([]);
  });

  it("asks before a recorded call, and does nothing before the yes", async () => {
    withConversations({ recordingEnabled: true });
    const sent = withLive(DIRECT);
    const { user } = openApp("/calls");
    await user.click(await button("Call Dilan Ferat"));
    const question = await screen.findByRole("alertdialog", {
      name: "This call is recorded",
    });
    await expectAccessible();
    expect(devices.getUserMedia).not.toHaveBeenCalled();
    expect(sent).toEqual([]);
    await user.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    await user.click(await button("Call Dilan Ferat"));
    await user.click(await button("Start the call"));
    await screen.findByRole("dialog", { name: named("Dilan Ferat") });
    await waitFor(() => {
      expect(sent[0]?.type).toBe("CALL_START");
    });
  });

  it("asks anew when the server records a call that the app thought it wouldn't", async () => {
    const sent = withLive({
      CALL_START: {
        connection: { ...DIRECT.CALL_START.connection, recorded: true },
      },
    });
    const { user } = openApp("/calls");
    await user.click(await button("Call Dilan Ferat"));
    await screen.findByRole("alertdialog", { name: "This call is recorded" });
    expect(lights()).toBe(0);
    expect(sent.map(({ type }) => type)).toEqual([
      "CALL_START",
      "CALL_HANG_UP",
    ]);
  });
});

describe("a call that rings", () => {
  it("is told at once, and opens nothing before it is accepted", async () => {
    const sent = withLive();
    const { user } = openApp("/account");
    await screen.findByRole("heading", { level: 1 });
    rings();
    const panel = await screen.findByRole("region", { name: /Dilan Ferat/ });
    expect(screen.getByText(/Press F6 to get to the call/)).toHaveAttribute(
      "role",
      "alert",
    );
    expect(panel).toHaveFocus();
    await expectAccessible();
    expect(devices.getUserMedia).not.toHaveBeenCalled();

    says({
      type: "ICE_CANDIDATE_ADDED",
      body: { callId: CALL_ID, candidate: { candidate: "theirs" } },
    });
    await user.click(within(panel).getByRole("button", { name: "Accept" }));
    await waitFor(() => {
      expect(sent[0]).toEqual({
        type: "CALL_ANSWER",
        body: { callId: CALL_ID, answer: "my answer" },
      });
    });
    expect(FakePeer.last.remote).toEqual({ type: "offer", sdp: "their offer" });
    expect(FakePeer.last.sent.get("audio")).toBe(devices.opened[0]);
    FakePeer.last.becomes("connected");
    await screen.findByRole("timer");
  });

  it("is declined on all devices", async () => {
    const sent = withLive();
    const { user } = openApp("/calls");
    await button("Call Dilan Ferat");
    rings();
    await user.click(await button("Decline"));
    expect(sent).toEqual([{ type: "CALL_REJECT", body: { callId: CALL_ID } }]);
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    expect(devices.getUserMedia).not.toHaveBeenCalled();
  });

  it("can be taken without the camera", async () => {
    withLive();
    const { user } = openApp("/calls");
    await button("Call Dilan Ferat");
    rings({ video: true });
    await user.click(await button("Without camera"));
    await waitFor(() => {
      expect(FakePeer.all).toHaveLength(1);
    });
    expect(devices.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("says that it is recorded before the answer", async () => {
    withLive();
    openApp("/calls");
    await button("Call Dilan Ferat");
    rings({ recorded: true, route: "MEDIA_SERVER", offer: undefined });
    const panel = await screen.findByRole("region", { name: /Incoming/ });
    expect(within(panel).getByText("This call is recorded")).toBeVisible();
  });

  it("stops when another device answers", async () => {
    withLive();
    openApp("/calls");
    await button("Call Dilan Ferat");
    rings();
    await button("Accept");
    says({
      type: "CALL_ENDED",
      body: {
        callId: CALL_ID,
        conversationId: PAIR_ID,
        reason: "ANSWERED_ELSEWHERE",
      },
    });
    expect(
      await screen.findAllByText("Answered on another device"),
    ).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
  });

  it("rings when the page is opened while it rings", async () => {
    withLive();
    server.use(
      http.get("*/v1/calls", () => HttpResponse.json({ items: [call()] })),
    );
    openApp("/account");
    await button("Accept");
  });
});

describe("no light stays on", () => {
  const talking = async () => {
    const sent = withLive();
    const app = openApp("/calls");
    await button("Call Dilan Ferat");
    rings({ video: true });
    await app.user.click(await button("Accept"));
    await waitFor(() => {
      expect(sent[0]?.type).toBe("CALL_ANSWER");
    });
    FakePeer.last.becomes("connected");
    expect(lights()).toBe(2);
    return { ...app, sent };
  };

  it("when the other one hangs up", async () => {
    await talking();
    says({
      type: "CALL_ENDED",
      body: { callId: CALL_ID, conversationId: PAIR_ID, reason: "ENDED" },
    });
    expect(lights()).toBe(0);
  });

  it("when the page is closed", async () => {
    await talking();
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(lights()).toBe(0);
  });

  it("when the user logs out", async () => {
    const { client } = await talking();
    act(() => {
      client.setQueryData(["user"], null);
    });
    await waitFor(() => {
      expect(lights()).toBe(0);
    });
  });

  it.each([
    { status: "ended", reason: "SIGNED_OUT_BY_ADMIN" },
    { status: "refused", code: "UNAUTHENTICATED" },
    { status: "offline" },
  ] as const)("when the connection is $status", async (state) => {
    await talking();
    act(() => {
      liveState.set(state);
    });
    expect(lights()).toBe(0);
  });

  it("when the direct connection breaks", async () => {
    await talking();
    FakePeer.last.becomes("failed");
    expect(lights()).toBe(0);
    expect(await screen.findAllByText("The call was cut off")).not.toHaveLength(
      0,
    );
  });

  it("when the camera alone is switched off", async () => {
    const { user } = await talking();
    await user.click(await button("Camera"));
    expect(lights()).toBe(1);
    expect(FakePeer.last.sent.get("video")).toBeNull();
    await user.click(await button("Camera"));
    await waitFor(() => {
      expect(lights()).toBe(2);
    });
  });

  it("when the microphone is muted, nothing of it is sent", async () => {
    const { user } = await talking();
    const microphone = await button("Microphone");
    await user.click(microphone);
    expect(devices.opened[0]?.enabled).toBe(false);
    expect(microphone).toHaveAttribute("aria-pressed", "false");
    await user.click(microphone);
    expect(devices.opened[0]?.enabled).toBe(true);
  });
});

describe("the windows of a call", () => {
  const talking = async () => {
    const sent = withLive({});
    const app = openApp("/calls");
    await button("Call Dilan Ferat");
    rings();
    await app.user.click(await button("Accept"));
    await waitFor(() => {
      expect(sent[0]?.type).toBe("CALL_ANSWER");
    });
    FakePeer.last.becomes("connected");
    return { ...app, sent };
  };

  it("is small while the user goes on, moves, and is reached with F6", async () => {
    const { user } = await talking();
    const page = screen.getByRole("heading", { level: 1, hidden: true });
    expect(page.closest("[inert]")).not.toBeNull();
    await user.click(await button("Make the call small"));
    const small = screen.getByRole("region", {
      name: named("Call with Dilan Ferat"),
    });
    expect(page.closest("[inert]")).toBeNull();
    await expectAccessible();
    await user.click(screen.getByRole("link", { name: "Calls" }));
    expect(small).not.toHaveFocus();
    await user.keyboard("{F6}");
    expect(small).toHaveFocus();
    expect(small).toHaveClass("top-16");
    await user.click(await button("Move to another corner"));
    expect(small).toHaveClass("bottom-20");
    await user.click(await button("Make the call large"));
    expect(
      screen.getByRole("dialog", { name: named("Dilan Ferat") }),
    ).toHaveFocus();
  });

  it("shares the screen in place of the camera, and says so to the other side", async () => {
    const { user, sent } = await talking();
    await user.click(await button("Share screen"));
    await screen.findByText(/You are sharing your screen/);
    expect(sent.at(-1)).toEqual({
      type: "SCREEN_SHARING_SEND",
      body: { callId: CALL_ID, active: true },
    });
    expect(FakePeer.last.sent.get("video")).toBe(devices.opened.at(-1));
    // The browser has a button of its own to stop.
    const track = devices.opened.at(-1);
    act(() => {
      track?.stop();
      track?.dispatchEvent(new Event("ended"));
    });
    await waitFor(() => {
      expect(screen.queryByText(/You are sharing your screen/)).toBeNull();
    });
    expect(sent.at(-1)?.body).toEqual({ callId: CALL_ID, active: false });
  });

  it("changes the microphone in the running call", async () => {
    const { user } = await talking();
    await user.click(await button("Choose devices"));
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Device 2" }),
    );
    await waitFor(() => {
      expect(devices.getUserMedia.mock.lastCall?.[0].audio).toMatchObject({
        deviceId: { exact: "m2" },
      });
    });
    await waitFor(() => {
      expect(lights()).toBe(1);
    });
  });

  it("offers a button when the browser holds the sound back", async () => {
    const { user } = await talking();
    const play = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new DOMException("no", "NotAllowedError"))
      .mockResolvedValue();
    HTMLMediaElement.prototype.play = play;
    act(() => {
      FakePeer.last.ontrack?.({
        track: stream("audio").getTracks()[0] as never,
      });
    });
    await user.click(await button("Turn on the sound"));
    expect(play).toHaveBeenCalledTimes(2);
  });
});
