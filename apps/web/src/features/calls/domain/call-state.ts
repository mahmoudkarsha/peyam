import type { CallPerson, CallRoute, CallTarget, KnownCall } from "./call";

/** Why a call is over, in the words of the contract (`CALL_ENDED`). */
export type ServerReason =
  | "ENDED"
  | "REJECTED"
  | "NO_ANSWER"
  | "ANSWERED_ELSEWHERE"
  | "FAILED"
  | "ENDED_BY_MODERATOR"
  | "REMOVED";

/** Why there is no call: a reason of the server, one of this browser, or the code of a refusal. */
export type CallEnd =
  | { kind: "over"; reason: ServerReason | "MOVED" }
  | {
      kind: "media";
      problem: "BLOCKED" | "MISSING" | "IN_USE" | "UNSUPPORTED" | "FAILED";
    }
  | { kind: "refused"; code: string };

/**
 * `asking`: it will be recorded, and the person hasn't said yes. `starting`: microphone and server are asked. `calling`: it
 * rings there. `incoming`: it rings here. `connecting`: answered or joined, without sound yet.
 */
export type CallPhase =
  | "asking"
  | "starting"
  | "calling"
  | "incoming"
  | "connecting"
  | "active"
  | "reconnecting"
  | "ended";

/** The one call of this tab. */
export interface CallState {
  phase: CallPhase;
  /** `OUT`: started here. `IN`: it rang here. `JOIN`: it went on already. */
  way: "OUT" | "IN" | "JOIN";
  me: CallPerson;
  target: CallTarget;
  video: boolean;
  recorded: boolean;
  callId?: string;
  route?: CallRoute;
  startedByUserId?: string;
  participants: readonly CallPerson[];
  screenSharedByUserId?: string;
  /** When sound began, in milliseconds: the clock counts from it. */
  connectedAt?: number;
  end?: CallEnd;
}

/** What happens to a call. */
export type CallEvent =
  | {
      type: "START";
      me: CallPerson;
      target: CallTarget;
      video: boolean;
      isRecorded: boolean;
    }
  | { type: "JOIN"; me: CallPerson; target: CallTarget; call: KnownCall }
  | { type: "RING"; me: CallPerson; target: CallTarget; call: KnownCall }
  | { type: "AGREED" }
  | { type: "MUST_ASK" }
  | {
      type: "PLACED";
      callId: string;
      route: CallRoute;
      recorded: boolean;
    }
  | { type: "ACCEPTED" }
  | { type: "ANSWERED"; callId: string }
  | { type: "CONNECTED"; at: number }
  | { type: "INTERRUPTED" }
  | { type: "PEOPLE"; callId: string; participants: readonly CallPerson[] }
  | { type: "PERSON_CAME"; at: number }
  | { type: "SCREEN"; callId: string; userId: string; active: boolean }
  | { type: "RECORDING"; callId: string; active: boolean }
  | { type: "ENDED"; callId?: string; end: CallEnd }
  | { type: "CLOSED" };

/** Whether the person is busy with this call, so that no other one can begin. */
export function isBusy(call: CallState | undefined): call is CallState {
  return (
    call !== undefined && call.phase !== "ended" && call.phase !== "incoming"
  );
}

/** Whether microphone and camera may be on. */
export function isRunning(call: CallState | undefined): call is CallState {
  return isBusy(call) && call.phase !== "asking";
}

/** Whether the person may enter the same call again: it goes on without them. */
export function canRejoin(call: CallState): boolean {
  return (
    call.phase === "ended" &&
    call.route === "MEDIA_SERVER" &&
    call.callId !== undefined &&
    call.end?.kind === "over" &&
    (call.end.reason === "FAILED" || call.end.reason === "MOVED")
  );
}

/** The call after something happened. The same object when it changes nothing. */
export function nextCall(
  call: CallState | undefined,
  event: CallEvent,
): CallState | undefined {
  if (event.type === "START") return isBusy(call) ? call : started(event);
  if (event.type === "JOIN") return isBusy(call) ? call : joined(event);
  if (event.type === "RING") return rings(call, event) ? ringing(event) : call;
  if (event.type === "CLOSED") return undefined;
  if (!call) return call;
  // The server speaks of a call by its ID, and may mean another one.
  const { callId } = { callId: undefined, ...event };
  if (event.type !== "PLACED" && callId !== undefined && callId !== call.callId)
    return call;
  return told(call, event) ?? moved(call, event);
}

type Of<Type extends CallEvent["type"]> = Extract<CallEvent, { type: Type }>;

function started({ me, target, video, isRecorded }: Of<"START">): CallState {
  return {
    phase: isRecorded ? "asking" : "starting",
    way: "OUT",
    me,
    target,
    video,
    recorded: isRecorded,
    startedByUserId: me.userId,
    participants: target.other ? [me, target.other] : [me],
  };
}

function known(
  { me, target, call }: Of<"JOIN"> | Of<"RING">,
  way: CallState["way"],
  phase: CallPhase,
): CallState {
  return {
    phase,
    way,
    me,
    target,
    video: call.video,
    recorded: call.recorded,
    callId: call.id,
    route: call.route,
    startedByUserId: call.startedBy.userId,
    participants: withPerson(
      call.participants,
      way === "IN" ? call.startedBy : me,
    ),
    ...(call.screenSharedByUserId !== undefined && {
      screenSharedByUserId: call.screenSharedByUserId,
    }),
  };
}

/** The list with somebody in it, once. */
function withPerson(
  people: readonly CallPerson[],
  person: CallPerson,
): readonly CallPerson[] {
  return people.some(({ userId }) => userId === person.userId)
    ? people
    : [...people, person];
}

const joined = (event: Of<"JOIN">) =>
  known(event, "JOIN", event.call.recorded ? "asking" : "connecting");
const ringing = (event: Of<"RING">) => known(event, "IN", "incoming");

/** A second call never covers the first. Two who call each other at once: the one that rings wins. */
function rings(call: CallState | undefined, event: Of<"RING">): boolean {
  if (!call || call.phase === "ended" || call.phase === "asking") return true;
  return (
    call.phase === "starting" &&
    call.callId === undefined &&
    call.target.conversationId === event.target.conversationId
  );
}

/** What the person, the browser or the media server did. */
function moved(call: CallState, event: CallEvent): CallState {
  switch (event.type) {
    case "AGREED":
      if (call.phase !== "asking") return call;
      return { ...call, phase: call.way === "OUT" ? "starting" : "connecting" };
    case "MUST_ASK":
      return { ...withoutCall(call), phase: "asking", recorded: true };
    case "PLACED":
      return placed(call, event);
    case "ACCEPTED":
      if (call.phase !== "incoming") return call;
      return {
        ...call,
        phase: "connecting",
        participants: withPerson(call.participants, call.me),
      };
    case "CONNECTED":
      return connected(call, event.at);
    case "PERSON_CAME":
      return call.phase === "calling" && call.route === "MEDIA_SERVER"
        ? { ...call, phase: "active", connectedAt: event.at }
        : call;
    case "INTERRUPTED":
      return call.phase === "active"
        ? { ...call, phase: "reconnecting" }
        : call;
    default:
      return call;
  }
}

function withoutCall(call: CallState): CallState {
  const { callId: _, route: __, ...rest } = call;
  return rest;
}

/** A direct call rings now. One through the media server is entered first. */
function placed(call: CallState, event: Of<"PLACED">): CallState {
  if (call.phase !== "starting") return call;
  return {
    ...call,
    callId: event.callId,
    route: event.route,
    recorded: event.recorded,
    phase: event.route === "DIRECT" ? "calling" : "connecting",
  };
}

const waitsForOther = (call: CallState): boolean =>
  call.way === "OUT" &&
  call.route === "MEDIA_SERVER" &&
  !call.target.isGroup &&
  call.connectedAt === undefined;

function connected(call: CallState, at: number): CallState {
  if (!isRunning(call) || call.phase === "starting") return call;
  // Who calls one person through the media server sits alone in the room until they answer.
  if (waitsForOther(call)) return { ...call, phase: "calling" };
  return { ...call, phase: "active", connectedAt: call.connectedAt ?? at };
}

/** What the server told about this call, or `undefined` when it isn't such an event. */
function told(call: CallState, event: CallEvent): CallState | undefined {
  switch (event.type) {
    case "ANSWERED":
      return call.phase === "calling" ? { ...call, phase: "connecting" } : call;
    case "PEOPLE":
      return withPeople(call, event.participants);
    case "SCREEN":
      return withScreen(call, event);
    case "RECORDING":
      // Once recorded, the sign stays: what was said before the end of the recording is in it.
      return event.active && !call.recorded
        ? { ...call, recorded: true }
        : call;
    case "ENDED":
      return ended(call, event.end);
    default:
      return undefined;
  }
}

function withPeople(
  call: CallState,
  participants: readonly CallPerson[],
): CallState {
  // Somebody else with this login answered in another tab, which the server tells only to other devices.
  if (
    call.phase === "incoming" &&
    participants.some(({ userId }) => userId === call.me.userId)
  )
    return ended(call, { kind: "over", reason: "ANSWERED_ELSEWHERE" });
  if (call.phase === "ended") return call;
  // The server may not have seen yet that the user is in it.
  return {
    ...call,
    participants:
      call.phase === "incoming"
        ? participants
        : withPerson(participants, call.me),
  };
}

function withScreen(call: CallState, event: Of<"SCREEN">): CallState {
  if (event.active) return { ...call, screenSharedByUserId: event.userId };
  // The end of an older one that a new one took the place of.
  if (call.screenSharedByUserId !== event.userId) return call;
  const { screenSharedByUserId: _, ...rest } = call;
  return rest;
}

function ended(call: CallState, end: CallEnd): CallState {
  const reason = end.kind === "over" ? end.reason : undefined;
  // This tab is the one that answered.
  if (reason === "ANSWERED_ELSEWHERE" && call.phase !== "incoming") return call;
  if (call.phase !== "ended") return { ...call, phase: "ended", end };
  // The media server closed the room first, and now comes the reason.
  const wasVague =
    call.end?.kind === "over" &&
    (call.end.reason === "ENDED" || call.end.reason === "FAILED");
  const isClearer = reason === "ENDED_BY_MODERATOR" || reason === "REMOVED";
  return wasVague && isClearer ? { ...call, end } : call;
}
