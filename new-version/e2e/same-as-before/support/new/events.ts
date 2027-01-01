// What the new live connection tells, renamed.
import type * as W from "../world.ts";
import { idsOf, type NewCall, ringing } from "./calls.ts";
import * as shape from "./shapes.ts";

/** What a device knows from its connection: whose organization it is in. */
export interface Place {
  organization: string;
}

type Read = (from: never, place: Place) => W.Heard;

const REASONS: Record<string, W.EndReason> = {
  ENDED: "ended",
  REJECTED: "rejected",
  NO_ANSWER: "no-answer",
  ANSWERED_ELSEWHERE: "answered-elsewhere",
  FAILED: "failed",
  ENDED_BY_MODERATOR: "ended-for-all",
  REMOVED: "removed",
};

type SignedOut = Extract<W.Heard, { type: "signed-out" }>["why"];

const SIGN_OUTS: Record<string, SignedOut> = {
  SIGNED_IN_ELSEWHERE: "one-device",
  SIGNED_OUT: "revoked",
  ACCOUNT_BLOCKED: "blocked",
  ORGANIZATION_SUSPENDED: "suspended",
  SIGNED_OUT_BY_ADMIN: "by-admin",
};

const MESSAGES: Record<string, Read> = {
  messageCreated: ({ message }: { message: shape.NewMessage }) => ({
    type: "message",
    message: shape.message(message),
  }),
  messageChanged: ({ message }: { message: shape.NewMessage }) => ({
    type: "message-changed",
    message: shape.message(message),
  }),
  receiptChanged: ({
    receipt,
  }: {
    receipt: {
      conversationId: string;
      userId: string;
      deliveredNumber: number;
      readNumber: number;
    };
  }) => ({
    type: "receipt",
    conversation: receipt.conversationId,
    person: receipt.userId,
    delivered: receipt.deliveredNumber,
    read: receipt.readNumber,
  }),
  conversationChanged: (from: { conversation: shape.NewConversation }) => ({
    type: "conversation",
    conversation: shape.conversation(from.conversation),
  }),
  conversationRemoved: (from: { conversationId: string }) => ({
    type: "conversation-gone",
    conversation: from.conversationId,
  }),
  typingChanged: (from: {
    conversationId: string;
    person: shape.NewPerson;
    typing: boolean;
  }) => ({
    type: "typing",
    conversation: from.conversationId,
    person: from.person.userId,
    typing: from.typing,
  }),
  poked: (from: { conversationId: string; person: shape.NewPerson }) => ({
    type: "nudge",
    conversation: from.conversationId,
    from: from.person.userId,
  }),
  presenceChanged: ({
    presence,
  }: {
    presence: { userId: string; online: boolean; lastSeenAt?: string };
  }) => ({
    type: "presence",
    person: presence.userId,
    online: presence.online,
    lastSeen: presence.lastSeenAt ?? null,
  }),
};

const CALLS: Record<string, Read> = {
  callRinging: ({ call }: { call: NewCall }) => ({
    type: "ringing",
    ...ringing(call),
    way: shape.way(call.route),
    recorded: call.recorded,
  }),
  callStarted: ({ call }: { call: NewCall }) => ({
    type: "call-started",
    call: call.id,
    conversation: call.conversationId,
    startedBy: call.startedBy.userId,
    video: call.video,
    recorded: call.recorded,
  }),
  callAnswered: (from: { callId: string; answer: string }) => ({
    type: "answered",
    call: from.callId,
    answer: from.answer,
  }),
  iceCandidateAdded: (from: {
    callId: string;
    candidate: { candidate: string };
  }) => ({
    type: "route",
    call: from.callId,
    route: from.candidate.candidate,
  }),
  callEnded: callEnded,
  callParticipantsChanged: (from: {
    callId: string;
    conversationId: string;
    participants: shape.NewPerson[];
  }) => ({
    type: "call-people",
    call: from.callId,
    conversation: from.conversationId,
    people: idsOf(from.participants),
  }),
  callRecordingChanged: (from: { callId: string; active: boolean }) => ({
    type: "recording",
    call: from.callId,
    active: from.active,
  }),
  screenSharingChanged: (from: {
    callId: string;
    userId: string;
    active: boolean;
  }) => ({
    type: "screen",
    call: from.callId,
    person: from.userId,
    sharing: from.active,
  }),
  recordingFailed: (from: { callId: string; conversationId: string }) => ({
    type: "recording-failed",
    call: from.callId,
    conversation: from.conversationId,
  }),
};

/**
 * It always names the conversation. The old version did so only when a moderator ended the call, and the tests compare
 * the other ones without it (`decided.ts`, "other ways").
 */
function callEnded(from: {
  callId: string;
  conversationId: string;
  reason: string;
}): W.Heard {
  const reason = REASONS[from.reason];
  if (reason === undefined)
    throw new Error(`a reason without a word of the tests: ${from.reason}`);
  return {
    type: "call-ended",
    call: from.callId,
    reason,
    ...(reason === "ended-for-all"
      ? { conversation: from.conversationId }
      : {}),
  };
}

const EVENTS: Record<string, Read> = {
  ...MESSAGES,
  ...CALLS,
  recordingNoticeChanged: ({
    notice,
  }: {
    notice: { recordingEnabled: boolean; changedAt: string };
  }) => ({
    type: "recording-notice",
    recording: notice.recordingEnabled,
    changedAt: notice.changedAt,
  }),
  organizationSettingsChanged: (_: unknown, { organization }: Place) => ({
    type: "settings-changed",
    organization,
  }),
  ended: ({ reason }: { reason: string }) => ({
    type: "signed-out",
    why: SIGN_OUTS[reason] ?? shape.notSaid,
  }),
};

/** Renames a live message of the new version. One that the tests have no word for is `undefined`. */
export function heard(
  name: string,
  body: unknown,
  place: Place,
): W.Heard | undefined {
  // `MESSAGE_CREATED` is `messageCreated` in `contracts/asyncapi.yaml`.
  const key = name
    .toLowerCase()
    .replaceAll(/_(.)/g, (_, letter: string) => letter.toUpperCase());
  return EVENTS[key]?.(body as never, place);
}
