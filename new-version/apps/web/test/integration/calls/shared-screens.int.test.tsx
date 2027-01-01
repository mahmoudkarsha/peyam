import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stopAtOnce } from "../../../src/features/calls/data/call-actions";
import { rememberedCall } from "../../../src/features/calls/data/remembered-call";
import {
  call,
  CALL_ID,
  devices,
  DILAN,
  FakePeer,
  type FakeTrack,
  GROUP_ID,
  lights,
  ME,
  named,
  says,
  stream,
  withConversations,
  withDevices,
  withLive,
} from "../../support/calls";
import { button, inTheCall } from "../../support/group-call";
import { FakeRoom, track } from "../../support/media-server";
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

beforeEach(() => {
  withDevices();
  FakeRoom.all = [];
  asUser();
  withConversations();
});
afterEach(() => {
  act(stopAtOnce);
  rememberedCall.forget();
});

const screenOfDilan = () =>
  screen.queryByLabelText(named("Screen of Dilan Ferat"));

describe("a screen in a call through the media server", () => {
  /** The user shares a tab with its sound. */
  async function sharing() {
    devices.getDisplayMedia.mockImplementation(() =>
      Promise.resolve(stream("audio", "video")),
    );
    const app = await inTheCall();
    await app.user.click(await button("Share screen"));
    await screen.findByText(/sharing your screen and its sound/);
    const [voice, sound, picture] = devices.opened as [
      FakeTrack,
      FakeTrack,
      FakeTrack,
    ];
    return { ...app, voice, sound, picture };
  }

  it("is sent with its sound, sharp, and the app's own tab isn't offered", async () => {
    const { room, sound, picture } = await sharing();
    expect(devices.getDisplayMedia).toHaveBeenCalledWith({
      video: true,
      audio: { restrictOwnAudio: true },
      selfBrowserSurface: "exclude",
    });
    expect(picture.contentHint).toBe("detail");
    expect(room.sent.get("screen_share")).toBe(picture);
    expect(room.sent.get("screen_share_audio")).toBe(sound);
  });

  it("keeps its sound when the microphone is muted", async () => {
    const { user, room, sound } = await sharing();
    await user.click(await button("Microphone"));
    expect([...room.muted]).toEqual(["microphone"]);
    expect(sound).toMatchObject({ enabled: true, readyState: "live" });
  });

  it("goes with its sound when the user stops", async () => {
    const { user, room } = await sharing();
    await user.click(await button("Share screen"));
    await waitFor(() => {
      expect([...room.sent.keys()]).toEqual(["microphone"]);
    });
    expect(lights()).toBe(1);
  });

  it("goes with its sound when the browser's own button stops it", async () => {
    const { room, picture } = await sharing();
    act(() => {
      picture.stop();
      picture.dispatchEvent(new Event("ended"));
    });
    await waitFor(() => {
      expect([...room.sent.keys()]).toEqual(["microphone"]);
    });
    expect(lights()).toBe(1);
  });

  it("goes with its sound when somebody who runs the call stops it", async () => {
    const { room } = await sharing();
    room.tells(
      "TrackMuted",
      { source: "screen_share", isMuted: true },
      { isLocal: true },
    );
    await screen.findByText(/stopped sharing your screen/);
    await waitFor(() => {
      expect([...room.sent.keys()]).toEqual(["microphone"]);
    });
    expect(lights()).toBe(1);
  });

  it("keeps its sound when somebody who runs the call mutes the user", async () => {
    const { room, sound } = await sharing();
    room.tells(
      "TrackMuted",
      { source: "microphone", isMuted: true },
      { isLocal: true },
    );
    await screen.findByText("Somebody who runs the call muted you.");
    expect(room.sent.get("screen_share_audio")).toBe(sound);
    expect(sound.readyState).toBe("live");
  });

  it("is shared without sound when the person or the browser gives none", async () => {
    const { user, room } = await inTheCall();
    await user.click(await button("Share screen"));
    await screen.findByText(/You are sharing your screen\./);
    expect([...room.sent.keys()]).toEqual(["microphone", "screen_share"]);
  });

  it("leaves nothing behind when it can't be sent", async () => {
    devices.getDisplayMedia.mockImplementation(() =>
      Promise.resolve(stream("audio", "video")),
    );
    const { user, room } = await inTheCall();
    const { publishTrack } = room.localParticipant;
    room.localParticipant.publishTrack = (given, options) =>
      options.source === "screen_share_audio"
        ? Promise.reject(new Error("no"))
        : publishTrack(given, options);
    await user.click(await button("Share screen"));
    await screen.findByText("The screen could not be shared.");
    await waitFor(() => {
      expect([...room.sent.keys()]).toEqual(["microphone"]);
    });
    expect(lights()).toBe(1);
  });

  it("of somebody else is large while it is shared, and heard", async () => {
    const { dilan, room } = await inTheCall();
    room.tells("TrackSubscribed", dilan.sends("screen_share"), {}, dilan);
    const play = vi.fn(() => Promise.resolve());
    const pause = vi.fn();
    Object.assign(HTMLMediaElement.prototype, { play, pause });
    const sound = track("screen_share_audio");
    room.tells("TrackSubscribed", sound, {}, dilan);
    expect(screenOfDilan()).toBeInTheDocument();
    expect(play).toHaveBeenCalledTimes(1);

    dilan.stops("screen_share");
    room.tells("TrackUnsubscribed", sound, {}, dilan);
    room.tells("TrackUnpublished", {}, dilan);
    expect(screenOfDilan()).toBeNull();
    expect(pause).toHaveBeenCalledTimes(1);
  });
});

describe("a large group", () => {
  it("shows who speaks large, and the others beside them", async () => {
    const people = [1, 2, 3, 4, 5, 6].map((number) => ({
      userId: `p${String(number)}`,
      name: `Person ${String(number)}`,
    }));
    const { room } = await inTheCall();
    const dialog = screen.getByRole("dialog", { name: "Team" });
    const tiles = () =>
      within(dialog)
        .getAllByRole("figure")
        .map((tile) => tile.textContent);
    const here = (participants: typeof people) => {
      says({
        type: "CALL_PARTICIPANTS_CHANGED",
        body: { callId: CALL_ID, conversationId: GROUP_ID, participants },
      });
    };
    here([ME, DILAN, ...people.slice(0, 4)]);
    expect(tiles()).toHaveLength(6);
    const first = within(dialog).getAllByRole("figure")[0];
    expect(first?.parentElement).toHaveClass("grid");

    here([ME, DILAN, ...people.slice(0, 5)]);
    expect(tiles()).toHaveLength(7);
    expect(tiles()[0]).toContain("Dilan Ferat");
    room.tells("ActiveSpeakersChanged", [{ identity: "p3" }]);
    await waitFor(() => {
      expect(tiles()[0]).toContain("Person 3");
    });
    expect(tiles()).toHaveLength(7);
  });
});

describe("a screen in a direct call", () => {
  async function talking() {
    const sent = withLive();
    server.use(
      http.get(`*/v1/calls/${CALL_ID}`, () => HttpResponse.json(call())),
    );
    const app = openApp("/calls");
    await button("Call Dilan Ferat");
    says({ type: "CALL_RINGING", body: { call: call() } });
    await app.user.click(await button("Accept"));
    await waitFor(() => {
      expect(sent[0]?.type).toBe("CALL_ANSWER");
    });
    FakePeer.last.becomes("connected");
    return { ...app, sent };
  }
  const shares = (active: boolean) => {
    says({
      type: "SCREEN_SHARING_CHANGED",
      body: { callId: CALL_ID, userId: DILAN.userId, active },
    });
  };

  it("takes the place of the camera without a new offer, and without sound", async () => {
    const { user, sent } = await talking();
    const before = sent.length;
    await user.click(await button("Share screen"));
    await screen.findByText(/You are sharing your screen\./);
    expect(devices.getDisplayMedia).toHaveBeenCalledWith({
      video: true,
      audio: false,
      selfBrowserSurface: "exclude",
    });
    const picture = devices.opened.at(-1);
    expect(picture?.contentHint).toBe("detail");
    expect(FakePeer.last.sent.get("video")).toBe(picture);
    await user.click(await button("Share screen"));
    await waitFor(() => {
      expect(FakePeer.last.sent.get("video")).toBeNull();
    });
    expect(FakePeer.all).toHaveLength(1);
    expect(sent.slice(before).map(({ type }) => type)).toEqual([
      "SCREEN_SHARING_SEND",
      "SCREEN_SHARING_SEND",
    ]);
  });

  it("of the other side comes and goes", async () => {
    await talking();
    act(() => {
      FakePeer.last.ontrack?.({
        track: stream("video").getTracks()[0] as never,
      });
    });
    shares(true);
    FakePeer.last.isFilmed = true;
    await screen.findByLabelText(named("Screen of Dilan Ferat"));
    expect(screen.getByText(/is sharing their screen/)).toHaveRole("status");

    FakePeer.last.isFilmed = false;
    shares(false);
    expect(screenOfDilan()).toBeNull();
    // Without a camera there, the last picture of the screen goes too.
    await waitFor(() => {
      expect(
        screen.queryByLabelText(named("Camera of Dilan Ferat")),
      ).toBeNull();
    });
  });
});
