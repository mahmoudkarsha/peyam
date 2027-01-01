import { describe, expect, it } from "vitest";
import { actionOf, addressOf, type NoticeTexts } from "./notice";

const TEXTS: NoticeTexts = {
  newMessage: "New message",
  incomingVoice: "Incoming voice call",
  incomingVideo: "Incoming video call",
  callStarted: "A call started",
  recordingOn: "Calls are now recorded",
  recordingOff: "Calls are no longer recorded",
  other: "Something is new",
};

const shown = (payload: Parameters<typeof actionOf>[0]) => {
  const action = actionOf(payload, TEXTS, "Acme");
  if (!("show" in action)) throw new Error("nothing is shown");
  return action.show;
};

describe("a push message", () => {
  it("shows what the server wrote, and leads to the conversation", () => {
    const notice = shown({
      type: "MESSAGE_CREATED",
      organizationId: "o1",
      conversationId: "c1",
      title: "Dilan",
      body: "Silav",
    });
    expect(notice).toMatchObject({
      title: "Dilan",
      body: "Silav",
      tag: "conversation-c1",
      target: { path: "/chats/c1", organizationId: "o1" },
    });
    expect(addressOf(notice.target)).toBe("/chats/c1?organization=o1");
  });

  it("has the platform's name and a text of its own without one", () => {
    expect(shown({ type: "MESSAGE_CREATED" })).toMatchObject({
      title: "Acme",
      body: "New message",
    });
    expect(shown({}).body).toBe("Something is new");
    expect(shown({ type: "CALL_STARTED" }).body).toBe("A call started");
  });

  it("rings for a call with the caller's name, and takes it away at the end", () => {
    const call = { type: "CALL_RINGING", callId: "k", callerName: "Dilan" };
    expect(shown({ ...call, video: "1" })).toMatchObject({
      title: "Dilan",
      body: "Incoming video call",
      tag: "call-k",
      isUrgent: true,
    });
    expect(shown({ ...call, video: false }).body).toBe("Incoming voice call");
    expect(
      actionOf({ type: "CALL_ENDED", callId: "k" }, TEXTS, "Acme"),
    ).toEqual({ close: "call-k" });
  });

  it("says that recording was switched on or off", () => {
    const type = "RECORDING_NOTICE_CHANGED";
    expect(shown({ type, recordingEnabled: true }).body).toBe(
      TEXTS.recordingOn,
    );
    expect(shown({ type, recordingEnabled: "0" }).body).toBe(
      TEXTS.recordingOff,
    );
  });

  it("never builds an address from an ID that isn't one", () => {
    const { target } = shown({
      type: "MESSAGE_CREATED",
      conversationId: "../account",
      organizationId: "a&b",
    });
    expect(addressOf(target)).toBe("/chats");
  });
});
