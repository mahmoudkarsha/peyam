import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect } from "vitest";
import { call, CALL_ID, DILAN, GROUP_ID, named, withLive } from "./calls";
import { FakeRoom, person } from "./media-server";
import { openApp } from "./open-app";
import { server } from "./server";

// A call of a group through the media server. The test takes `mediaServerLibrary` in place of `livekit-client`.

/** The way to the media server. */
export const ACCESS = { url: "wss://calls.test", token: "secret-token" };
const GROUP_CALL = {
  conversationId: GROUP_ID,
  conversationName: "Team",
  route: "MEDIA_SERVER",
  status: "ONGOING",
  myState: "NONE",
  offer: undefined,
};
/** The answer to who starts or joins the call. */
export const connection = (change: object = {}) => ({
  callId: CALL_ID,
  conversationId: GROUP_ID,
  route: "MEDIA_SERVER",
  video: false,
  recorded: false,
  mediaServer: ACCESS,
  ...change,
});

/** A call goes on in the group, and the user may enter it. */
export function withOngoing(change: object = {}) {
  const ongoing = call({ ...GROUP_CALL, ...change });
  server.use(
    http.get("*/v1/calls", () => HttpResponse.json({ items: [ongoing] })),
    http.get(`*/v1/calls/${CALL_ID}`, () => HttpResponse.json(ongoing)),
    http.post(`*/v1/calls/${CALL_ID}/join`, () =>
      HttpResponse.json(connection(change)),
    ),
  );
}

/** A button, when it is there. */
export const button = (name: string) =>
  screen.findByRole("button", { name: named(name) });

/** The user is in the call of the group, with Dilan. */
export async function inTheCall(change: object = {}) {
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
