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

  it("has the camera in the small window too, and gets large with a double click", async () => {
    const { user } = await talking();
    await user.click(await button("Make the call small"));
    const camera = await button("Camera");
    await user.click(camera);
    await waitFor(() => {
      expect(camera).toHaveAttribute("aria-pressed", "true");
    });
    expect(lights()).toBe(2);
    await user.dblClick(await button("Microphone"));
    await user.click(camera);
    await waitFor(() => {
      expect(lights()).toBe(1);
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.dblClick(
      within(screen.getByRole("region", { name: /Call with/ })).getByText(
        "Dilan Ferat",
      ),
    );
    expect(screen.getByRole("dialog")).toHaveFocus();
  });

  it("has no camera in the small window where video is switched off", async () => {
    withConversations({ videoEnabled: false });
    const { user } = await talking();
    await user.click(await button("Make the call small"));
    await button("Microphone");
    expect(screen.queryByRole("button", { name: "Camera" })).toBeNull();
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
