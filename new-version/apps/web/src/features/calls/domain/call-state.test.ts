import { describe, expect, test } from "vitest";
import type { CallTarget, KnownCall } from "./call";
import {
  canRejoin,
  isBusy,
  isRunning,
  nextCall,
  type CallEvent,
  type CallState,
} from "./call-state";

const ME = { userId: "me", name: "Rojda" };
const DILAN = { userId: "dilan", name: "Dilan" };
const AZAD = { userId: "azad", name: "Azad" };
const PAIR: CallTarget = {
  conversationId: "pair",
  title: "Dilan",
  isGroup: false,
  other: DILAN,
};
const GROUP: CallTarget = {
  conversationId: "group",
  title: "Team",
  isGroup: true,
};

const ringing = (change: Partial<KnownCall> = {}): KnownCall => ({
  id: "c1",
  conversationId: "pair",
  route: "DIRECT",
  status: "RINGING",
  myState: "RINGING",
  video: false,
  recorded: false,
  startedBy: DILAN,
  participants: [DILAN],
  startedAt: "2026-12-31T10:00:00Z",
  ...change,
});

const after = (...events: CallEvent[]): CallState | undefined =>
  events.reduce<CallState | undefined>(nextCall, undefined);

const start = (target = PAIR, isRecorded = false): CallEvent => ({
  type: "START",
  me: ME,
  target,
  video: false,
  isRecorded,
});
const ring = (call = ringing(), target = PAIR): CallEvent => ({
  type: "RING",
  me: ME,
  target,
  call,
});
const join = (call: KnownCall): CallEvent => ({
  type: "JOIN",
  me: ME,
  target: GROUP,
  call,
});
const placed = (
  route: "DIRECT" | "MEDIA_SERVER",
  recorded = false,
): CallEvent => ({ type: "PLACED", callId: "c1", route, recorded });
const over = (
  reason: "ENDED" | "FAILED" | "REMOVED" | "ANSWERED_ELSEWHERE" | "MOVED",
  callId?: string,
): CallEvent => ({
  type: "ENDED",
  ...(callId !== undefined && { callId }),
  end: { kind: "over", reason },
});
const CONNECTED: CallEvent = { type: "CONNECTED", at: 1000 };
const ANSWERED: CallEvent = { type: "ANSWERED", callId: "c1" };
const ACCEPTED: CallEvent = { type: "ACCEPTED" };

const groupCall = (change: Partial<KnownCall> = {}) =>
  ringing({
    conversationId: "group",
    conversationName: "Team",
    route: "MEDIA_SERVER",
    status: "ONGOING",
    myState: "NONE",
    participants: [DILAN, AZAD],
    ...change,
  });

describe("calling somebody", () => {
  test("goes from starting over ringing to the talk", () => {
    expect(after(start())?.phase).toBe("starting");
    expect(after(start(), placed("DIRECT"))?.phase).toBe("calling");
    expect(after(start(), placed("DIRECT"), ANSWERED)?.phase).toBe(
      "connecting",
    );
    expect(after(start(), placed("DIRECT"), ANSWERED, CONNECTED)).toMatchObject(
      { phase: "active", connectedAt: 1000, callId: "c1" },
    );
  });

  test("asks first when it is recorded, and then goes on", () => {
    expect(after(start(PAIR, true))?.phase).toBe("asking");
    expect(after(start(PAIR, true), { type: "AGREED" })?.phase).toBe(
      "starting",
    );
  });

  test("asks anew when the server records it against what the app knew", () => {
    const call = after(start(), placed("MEDIA_SERVER"), { type: "MUST_ASK" });
    expect(call).toMatchObject({ phase: "asking", recorded: true });
    expect(call?.callId).toBeUndefined();
    expect(call?.route).toBeUndefined();
  });

  test("rings there through the media server until the other one comes", () => {
    const waiting = after(start(), placed("MEDIA_SERVER"), CONNECTED);
    expect(waiting).toMatchObject({ phase: "calling" });
    expect(waiting?.connectedAt).toBeUndefined();
    expect(nextCall(waiting, { type: "PERSON_CAME", at: 5000 })).toMatchObject({
      phase: "active",
      connectedAt: 5000,
    });
  });

  test("is at once in the call of a group", () => {
    expect(after(start(GROUP), placed("MEDIA_SERVER"), CONNECTED)?.phase).toBe(
      "active",
    );
  });

  test("is not undone by a second start", () => {
    const call = after(start(), placed("DIRECT"));
    expect(nextCall(call, start(GROUP))).toBe(call);
    expect(nextCall(call, join(groupCall()))).toBe(call);
  });

  test("an answer of the server after the end changes nothing", () => {
    const ended = after(start(), over("FAILED"));
    expect(nextCall(ended, placed("DIRECT"))).toBe(ended);
    expect(nextCall(ended, CONNECTED)).toBe(ended);
  });
});

describe("a call that rings", () => {
  test("shows who calls, and is answered", () => {
    const call = after(ring(ringing({ participants: [] })));
    expect(call).toMatchObject({
      phase: "incoming",
      way: "IN",
      participants: [DILAN],
    });
    expect(nextCall(call, ACCEPTED)).toMatchObject({
      phase: "connecting",
      participants: [DILAN, ME],
    });
  });

  test("takes the place of a question or of the last message", () => {
    expect(after(start(GROUP, true), ring())?.phase).toBe("incoming");
    expect(after(start(), over("FAILED"), ring())?.phase).toBe("incoming");
  });

  test("wins when two call each other at once, but only then", () => {
    expect(after(start(), ring())?.phase).toBe("incoming");
    expect(after(start(GROUP), ring())?.phase).toBe("starting");
    expect(after(start(), placed("DIRECT"), ring())?.phase).toBe("calling");
  });

  test("doesn't disturb a call, nor another one that rings", () => {
    const talking = after(start(), placed("DIRECT"), ANSWERED, CONNECTED);
    expect(nextCall(talking, ring(ringing({ id: "c2" })))).toBe(talking);
    const first = after(ring());
    expect(nextCall(first, ring(ringing({ id: "c2" })))).toBe(first);
  });

  test("stops when another device answers", () => {
    expect(after(ring(), over("ANSWERED_ELSEWHERE", "c1"))?.end).toEqual({
      kind: "over",
      reason: "ANSWERED_ELSEWHERE",
    });
  });

  test("stops when another tab answers, which only the list of people says", () => {
    const people: CallEvent = {
      type: "PEOPLE",
      callId: "c1",
      participants: [DILAN, ME],
    };
    expect(after(ring(), people)?.end).toMatchObject({
      reason: "ANSWERED_ELSEWHERE",
    });
  });

  test("goes on in the tab that answered", () => {
    const answered = after(ring(), ACCEPTED);
    expect(nextCall(answered, over("ANSWERED_ELSEWHERE", "c1"))).toBe(answered);
  });

  test("can't be accepted twice, or when it is gone", () => {
    const answered = after(ring(), ACCEPTED);
    expect(nextCall(answered, ACCEPTED)).toBe(answered);
    expect(nextCall(undefined, ACCEPTED)).toBeUndefined();
  });
});

describe("joining a call that goes on", () => {
  test("connects at once, or asks when it is recorded", () => {
    expect(after(join(groupCall()))?.phase).toBe("connecting");
    const asked = after(join(groupCall({ recorded: true })));
    expect(asked?.phase).toBe("asking");
    expect(nextCall(asked, { type: "AGREED" })?.phase).toBe("connecting");
  });

  test("shows the screen that is shared already", () => {
    expect(
      after(join(groupCall({ screenSharedByUserId: "azad" })))
        ?.screenSharedByUserId,
    ).toBe("azad");
  });

  test("keeps the user in the list that doesn't have them yet", () => {
    const call = after(join(groupCall()), {
      type: "PEOPLE",
      callId: "c1",
      participants: [AZAD],
    });
    expect(call?.participants).toEqual([AZAD, ME]);
  });
});

describe("during a call", () => {
  const talking = after(start(GROUP), placed("MEDIA_SERVER"), CONNECTED);

  test("an interruption passes, and the clock goes on", () => {
    const interrupted = nextCall(talking, { type: "INTERRUPTED" });
    expect(interrupted?.phase).toBe("reconnecting");
    expect(
      nextCall(interrupted, { type: "CONNECTED", at: 9000 }),
    ).toMatchObject({ phase: "active", connectedAt: 1000 });
  });

  test("one screen is shared at a time", () => {
    const screen = (userId: string, active: boolean): CallEvent => ({
      type: "SCREEN",
      callId: "c1",
      userId,
      active,
    });
    const dilan = nextCall(talking, screen("dilan", true));
    const azad = nextCall(dilan, screen("azad", true));
    expect(azad?.screenSharedByUserId).toBe("azad");
    expect(nextCall(azad, screen("dilan", false))).toBe(azad);
    expect(
      nextCall(azad, screen("azad", false))?.screenSharedByUserId,
    ).toBeUndefined();
  });

  test("the sign of a recording comes, and stays when the recording stops", () => {
    const recording = (active: boolean): CallEvent => ({
      type: "RECORDING",
      callId: "c1",
      active,
    });
    const recorded = nextCall(talking, recording(true));
    expect(recorded?.recorded).toBe(true);
    expect(nextCall(recorded, recording(false))?.recorded).toBe(true);
    expect(nextCall(talking, recording(false))).toBe(talking);
  });

  test.each<CallEvent>([
    { type: "PEOPLE", callId: "other", participants: [] },
    { type: "SCREEN", callId: "other", userId: "dilan", active: true },
    { type: "RECORDING", callId: "other", active: true },
    { type: "ANSWERED", callId: "other" },
    over("ENDED", "other"),
  ])("what is said about another call changes nothing: $type", (event) => {
    expect(nextCall(talking, event)).toBe(talking);
  });
});

describe("the end", () => {
  const ended = after(start(GROUP), placed("MEDIA_SERVER"), over("ENDED"));

  test("keeps the first reason, unless a clearer one follows", () => {
    expect(nextCall(ended, over("FAILED", "c1"))).toBe(ended);
    expect(nextCall(ended, over("REMOVED", "c1"))?.end).toMatchObject({
      reason: "REMOVED",
    });
    const removed = nextCall(ended, over("REMOVED", "c1"));
    expect(nextCall(removed, over("ENDED", "c1"))).toBe(removed);
  });

  test("closes, and then nothing of it is left", () => {
    expect(nextCall(ended, { type: "CLOSED" })).toBeUndefined();
    expect(nextCall(undefined, over("ENDED", "c1"))).toBeUndefined();
  });

  test("the list of people doesn't wake it", () => {
    expect(
      nextCall(ended, { type: "PEOPLE", callId: "c1", participants: [] }),
    ).toBe(ended);
  });

  test.each([
    ["MEDIA_SERVER", "FAILED", true],
    ["MEDIA_SERVER", "MOVED", true],
    ["MEDIA_SERVER", "REMOVED", false],
    ["MEDIA_SERVER", "ENDED", false],
    ["DIRECT", "FAILED", false],
  ] as const)("%s and %s: rejoining is %s", (route, reason, expected) => {
    const call = after(start(GROUP), placed(route), over(reason));
    expect(call && canRejoin(call)).toBe(expected);
  });

  test("a refusal is no call to go back to", () => {
    const call = after(start(GROUP), placed("MEDIA_SERVER"), {
      type: "ENDED",
      end: { kind: "refused", code: "CALL_FULL" },
    });
    expect(call && canRejoin(call)).toBe(false);
  });
});

test("only from the yes on may a microphone be open", () => {
  const phases = [
    [undefined, false, false],
    [after(start(PAIR, true)), true, false],
    [after(ring()), false, false],
    [after(start()), true, true],
    [after(start(), placed("DIRECT")), true, true],
    [after(ring(), ACCEPTED), true, true],
    [after(start(), over("ENDED")), false, false],
  ] as const;
  for (const [call, busy, running] of phases) {
    expect(isBusy(call)).toBe(busy);
    expect(isRunning(call)).toBe(running);
  }
});
