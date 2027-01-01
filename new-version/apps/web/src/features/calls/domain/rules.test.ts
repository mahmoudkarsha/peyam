import { describe, expect, test } from "vitest";
import { mayModerate, otherOf, targetOf, type KnownCall } from "./call";
import { CandidateQueue, toCandidate } from "./candidates";
import { clock } from "./clock";
import { endText, goesAway, isWorthAnotherTry } from "./end-text";
import { columnsFor, CORNERS, nextCorner } from "./grid";
import { logKey, pastCallOf } from "./history";
import { MediaProblem, problemOf } from "./media-problem";
import { joinable, withCall, withoutCall, withParticipants } from "./ongoing";
import { readStatistics } from "./statistics";

const ME = { userId: "me", name: "Rojda" };
const DILAN = { userId: "dilan", name: "Dilan" };
const CALL: KnownCall = {
  id: "c1",
  conversationId: "pair",
  route: "MEDIA_SERVER",
  status: "ONGOING",
  myState: "NONE",
  video: true,
  recorded: false,
  startedBy: ME,
  participants: [ME, DILAN],
  startedAt: "2026-12-31T10:00:00Z",
};
const NOBODY = {
  userId: "me",
  isGroupAdmin: false,
  isOrganizationAdmin: false,
};

describe("who may mute, remove and end", () => {
  const call = { route: "MEDIA_SERVER", startedByUserId: "dilan" } as const;
  test.each([
    ["nobody in particular", NOBODY, false],
    ["who started it", { ...NOBODY, userId: "dilan" }, true],
    ["an admin of the group", { ...NOBODY, isGroupAdmin: true }, true],
    [
      "an admin of the organization",
      { ...NOBODY, isOrganizationAdmin: true },
      true,
    ],
  ])("%s: %s", (_, person, expected) => {
    expect(mayModerate(call, person)).toBe(expected);
  });

  test("nobody in a direct call", () => {
    const person = { ...NOBODY, userId: "dilan", isOrganizationAdmin: true };
    expect(mayModerate({ ...call, route: "DIRECT" }, person)).toBe(false);
  });
});

test("a call between two is named after the other one, a group by its name", () => {
  expect(otherOf(CALL, "me")).toBe(DILAN);
  expect(targetOf(CALL, "me", "?")).toMatchObject({
    title: "Dilan",
    isGroup: false,
    other: DILAN,
  });
  expect(targetOf({ ...CALL, conversationName: "Team" }, "me", "?")).toEqual({
    conversationId: "pair",
    title: "Team",
    isGroup: true,
  });
  expect(targetOf({ ...CALL, participants: [ME] }, "me", "?").title).toBe("?");
});

test("the list of calls follows what the server says", () => {
  const other = { ...CALL, id: "c2", route: "DIRECT" as const };
  const calls = withCall([CALL], other);
  expect(calls.map(({ id }) => id)).toEqual(["c2", "c1"]);
  expect(withCall(calls, { ...CALL, recorded: true })).toHaveLength(2);
  expect(withParticipants(calls, "c1", [DILAN])[1]?.participants).toEqual([
    DILAN,
  ]);
  expect(withoutCall(calls, "c1")).toEqual([other]);
  expect(joinable(calls)).toEqual([CALL]);
  expect(joinable(calls, "elsewhere")).toEqual([]);
});

describe("past calls", () => {
  const item = {
    id: "1",
    endedAt: "2026-12-01T00:00:00Z",
    startedBy: DILAN,
    call: {
      video: false,
      outcome: "MISSED" as const,
      durationSeconds: 0,
      recorded: false,
    },
    conversation: { id: "c", type: "DIRECT" as const, otherMember: DILAN },
  };

  test("are named after the other person of two", () => {
    expect(pastCallOf(item, "me", "?")).toMatchObject({
      isMissed: true,
      isOwn: false,
      target: { title: DILAN.name, isGroup: false, other: DILAN },
    });
  });
  test("without a name when the account was erased", () => {
    const gone = { userId: "x", name: "" };
    const conversation = { ...item.conversation, otherMember: gone };
    expect(pastCallOf({ ...item, conversation }, "me", "?").target.title).toBe(
      "?",
    );
  });
  test.each([
    [false, true, true, "noAnswerVoice"],
    [true, true, false, "missedVideo"],
    [true, false, true, "doneVideo"],
  ])("video %s, missed %s, own %s: %s", (video, isMissed, isOwn, expected) => {
    expect(logKey({ video, isMissed, isOwn })).toBe(expected);
  });
});

test.each([
  [0, "0:00"],
  [-5, "0:00"],
  [200.9, "3:20"],
  [3800, "1:03:20"],
])("%s seconds are %s", (seconds, expected) => {
  expect(clock(seconds)).toBe(expected);
});

test("every end has its text", () => {
  expect(endText({ kind: "over", reason: "REMOVED" })).toEqual({
    in: "ended",
    key: "REMOVED",
  });
  expect(endText({ kind: "media", problem: "BLOCKED" })).toEqual({
    in: "problem",
    key: "MICROPHONE_BLOCKED",
  });
  expect(endText({ kind: "refused", code: "CALL_FULL" })).toEqual({
    in: "errors",
    code: "CALL_FULL",
  });
  expect(endText({ kind: "refused", code: "RECORDING_UNAVAILABLE" })).toEqual({
    in: "ended",
    key: "RECORDING_UNAVAILABLE",
  });
});

test("only what needs no answer goes away by itself", () => {
  expect(goesAway({ kind: "over", reason: "ENDED" })).toBe(true);
  expect(goesAway({ kind: "over", reason: "REMOVED" })).toBe(false);
  expect(goesAway({ kind: "refused", code: "CALL_BUSY" })).toBe(false);
});

test("calling again is offered where it can help", () => {
  expect(isWorthAnotherTry({ kind: "over", reason: "NO_ANSWER" })).toBe(true);
  expect(isWorthAnotherTry({ kind: "refused", code: "CALL_BUSY" })).toBe(true);
  expect(isWorthAnotherTry({ kind: "media", problem: "BLOCKED" })).toBe(true);
  expect(
    isWorthAnotherTry({ kind: "refused", code: "RECORDING_SPACE_FULL" }),
  ).toBe(false);
});

test.each([
  ["CAMERA", "NotAllowedError", "BLOCKED"],
  ["MICROPHONE", "NotFoundError", "MISSING"],
  ["CAMERA", "NotReadableError", "IN_USE"],
  ["SCREEN", "NotAllowedError", "CANCELLED"],
  ["SCREEN", "WhateverError", "FAILED"],
] as const)("%s with %s is %s", (source, name, expected) => {
  const error = new DOMException("secret label", name);
  const problem = problemOf(source, error);
  expect(problem.trouble).toBe(expected);
  expect(problem.message).not.toContain("secret");
});

test("a problem stays what it is, and what is no error is a failure", () => {
  const problem = new MediaProblem("CAMERA", "CANCELLED");
  expect(problemOf("CAMERA", problem)).toBe(problem);
  expect(problemOf("CAMERA", "?").trouble).toBe("FAILED");
});

describe("candidates", () => {
  test("have only the fields of the contract", () => {
    const given = {
      candidate: "x",
      sdpMid: "0",
      sdpMLineIndex: 0,
      usernameFragment: "u",
    };
    expect(toCandidate(given)).toEqual({
      candidate: "x",
      sdpMid: "0",
      sdpMLineIndex: 0,
    });
    expect(toCandidate({ sdpMid: null, sdpMLineIndex: null })).toEqual({
      candidate: "",
    });
  });
  test("wait until the other side can take them, in their order", () => {
    const taken: string[] = [];
    const queue = new CandidateQueue(({ candidate }) => taken.push(candidate));
    queue.add({ candidate: "a" });
    queue.add({ candidate: "b" });
    expect(taken).toEqual([]);
    queue.open();
    queue.add({ candidate: "c" });
    queue.open();
    expect(taken).toEqual(["a", "b", "c"]);
  });
});

test("the statistics say who speaks and whether pictures come", () => {
  expect(readStatistics([])).toEqual({
    frames: 0,
    iSpeak: false,
    otherSpeaks: false,
  });
  expect(
    readStatistics([
      { type: "media-source", kind: "audio", audioLevel: 0.4 },
      { type: "inbound-rtp", kind: "audio", audioLevel: 0.001 },
      { type: "inbound-rtp", kind: "video", framesReceived: 12 },
    ]),
  ).toEqual({ frames: 12, iSpeak: true, otherSpeaks: false });
});

test("more people stand in more columns", () => {
  const wide = [1, 2, 4, 9, 20].map((count) => columnsFor(count).wide);
  expect(wide).toEqual([1, 2, 2, 3, 4]);
});

test("the small window comes back to its corner after all others", () => {
  let corner = nextCorner("top-end");
  const seen = [corner];
  while (corner !== "top-end") {
    corner = nextCorner(corner);
    seen.push(corner);
  }
  expect(new Set(seen)).toEqual(new Set(CORNERS));
});
