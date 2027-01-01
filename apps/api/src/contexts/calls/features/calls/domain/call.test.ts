import { describe, expect, it } from "vitest";
import { Call } from "./call.js";
import {
  REMOVED_MS,
  refuseConversation,
  ringsIn,
  routeOf,
} from "./call-rules.js";

const START = new Date("2027-01-01T10:00:00Z");
const later = (ms: number) => new Date(START.getTime() + ms);

/** A group call of Ana that rings for Ben and Cem. */
function ringing(conversationType: "DIRECT" | "GROUP" = "GROUP"): Call {
  const call = Call.prepare({
    id: "call",
    organizationId: "organization",
    conversationId: "conversation",
    conversationType,
    route: "MEDIA_SERVER",
    video: false,
    recorded: false,
    startedBy: "ana",
    startedAt: START,
  });
  call.ring(conversationType === "GROUP" ? ["ben", "cem"] : ["ben"]);
  call.takeChanges();
  return call;
}
const join = (call: Call, userId: string, at = START) => {
  call.join({ userId, at }, 8);
};
const kindsOf = (call: Call) => call.takeChanges().map(({ kind }) => kind);

describe("the way of a call", () => {
  it("is direct only between two, and only when it isn't recorded", () => {
    expect(routeOf("DIRECT", false)).toBe("DIRECT");
    expect(routeOf("DIRECT", true)).toBe("MEDIA_SERVER");
    expect(routeOf("GROUP", false)).toBe("MEDIA_SERVER");
  });

  it("rings for 16 people, and not for 17", () => {
    expect([ringsIn("GROUP", 16), ringsIn("GROUP", 17)]).toEqual([true, false]);
  });

  it("has group calls off also when they would be recorded", () => {
    const allowed = {
      callsEnabled: true,
      videoEnabled: true,
      groupCallsEnabled: false,
    };
    expect(() => {
      refuseConversation(allowed, "GROUP");
    }).toThrow(expect.objectContaining({ code: "CALL_GROUP_DISABLED" }));
    refuseConversation(allowed, "DIRECT");
  });
});

describe("who leaves", () => {
  it("ends a call between two, and a group only as the last one", () => {
    const two = ringing("DIRECT");
    join(two, "ben");
    two.leave("ben", later(1));
    expect(two.isOver).toBe(true);
    const group = ringing();
    join(group, "ben");
    group.leave("ana", later(1));
    expect(group.isOver).toBe(false);
    group.leave("ben", later(2));
    expect(group.isOver).toBe(true);
  });

  it("and only heard it ring, stops hearing it in a group", () => {
    const call = ringing();
    call.leave("cem", later(1));
    expect(kindsOf(call)).toEqual(["STOPPED_RINGING"]);
    call.leave("cem", later(2));
    call.leave("stranger", later(2));
    expect(kindsOf(call)).toEqual([]);
  });

  it("takes the shared screen along", () => {
    const call = ringing();
    join(call, "ben");
    call.shareScreen("ben", "track");
    call.takeChanges();
    call.leave("ben", later(1));
    expect(kindsOf(call)).toEqual(["SCREEN", "OUT", "PEOPLE"]);
    expect(call.state.screenSharedBy).toBeUndefined();
  });
});

it("lets somebody back 5 minutes after they were removed", () => {
  const call = ringing();
  join(call, "ben");
  join(call, "cem");
  call.remove("ben", "ana", later(0));
  expect(() => {
    join(call, "ben", later(REMOVED_MS - 1));
  }).toThrow(expect.objectContaining({ code: "CALL_REMOVED" }));
  join(call, "ben", later(REMOVED_MS));
  expect(call.isJoined("ben")).toBe(true);
});

it("doesn't stop a screen when an older one of the same person ends", () => {
  const call = ringing();
  call.shareScreen("ana", "first");
  call.shareScreen("ana", "second");
  call.stopSharing("ana", "first");
  expect(call.state.screenSharedBy).toBe("ana");
  call.stopSharing("ana", "second");
  expect(call.state.screenSharedBy).toBeUndefined();
});

it("gives somebody two minutes to connect", () => {
  const call = ringing();
  join(call, "ben", later(60_000));
  call.compareWithRoom(new Map([["ana", "PA_1"]]), later(120_000));
  expect(call.isJoined("ben")).toBe(true);
  call.compareWithRoom(new Map([["ana", "PA_1"]]), later(200_000));
  expect(call.isJoined("ben")).toBe(false);
  expect(call.isJoined("ana")).toBe(true);
});

it("isn't over twice, and nobody gets into one that is", () => {
  const call = ringing();
  call.stopWaiting(later(45_000));
  expect(kindsOf(call)).toEqual(["ENDED"]);
  call.end("FAILED", later(46_000));
  call.stopWaiting(later(46_000));
  expect(kindsOf(call)).toEqual([]);
  expect(call.state.people.every(({ state }) => state === "LEFT")).toBe(true);
});
