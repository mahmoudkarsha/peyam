// What the old live connection tells, renamed.
import type * as W from "../world.ts";
import * as shape from "./shapes.ts";

type Read = (old: never) => W.Heard;

const REASONS: Record<string, W.EndReason> = {
  ended: "ended",
  rejected: "rejected",
  busy: "busy",
  timeout: "no-answer",
  "answered-elsewhere": "answered-elsewhere",
  failed: "failed",
  "ended-by-host": "ended-for-all",
  removed: "removed",
};

const SIGN_OUTS = {
  "single-device": "one-device",
  revoked: "revoked",
  banned: "blocked",
  "org-suspended": "suspended",
  admin: "by-admin",
} as const;

/** The live messages of the old version, renamed one by one. */
export const EVENTS: Record<string, Read> = {
  "message:new": (old: shape.OldMessage) => ({
    type: "message",
    message: shape.message(old),
  }),
  "message:updated": (old: shape.OldMessage) => ({
    type: "message-changed",
    message: shape.message(old),
  }),
  "receipt:update": (old: {
    conversationId: string;
    userId: string;
    deliveredSeq: number;
    readSeq: number;
  }) => ({
    type: "receipt",
    conversation: old.conversationId,
    person: old.userId,
    delivered: old.deliveredSeq,
    read: old.readSeq,
  }),
  "conversation:upsert": (old: shape.OldConversation) => ({
    type: "conversation",
    conversation: shape.conversation(old),
  }),
  "conversation:removed": (old: { conversationId: string }) => ({
    type: "conversation-gone",
    conversation: old.conversationId,
  }),
  typing: (old: {
    conversationId: string;
    userId: string;
    typing: boolean;
  }) => ({
    type: "typing",
    conversation: old.conversationId,
    person: old.userId,
    typing: old.typing,
  }),
  poke: (old: { conversationId: string; fromUserId: string }) => ({
    type: "nudge",
    conversation: old.conversationId,
    from: old.fromUserId,
  }),
  presence: (old: {
    userId: string;
    online: boolean;
    lastSeen: string | null;
  }) => ({
    type: "presence",
    person: old.userId,
    online: old.online,
    lastSeen: old.lastSeen,
  }),
  "call:incoming": (old: {
    callId: string;
    conversationId: string;
    fromUserId: string;
    video: boolean;
    sdp: string;
    mode?: string;
    recorded?: boolean;
  }) => ({
    type: "ringing",
    call: old.callId,
    conversation: old.conversationId,
    from: old.fromUserId,
    video: old.video,
    offer: old.sdp,
    way: shape.way(old.mode),
    recorded: old.recorded ?? false,
  }),
  "call:answered": (old: { callId: string; sdp: string }) => ({
    type: "answered",
    call: old.callId,
    answer: old.sdp,
  }),
  "call:ice": (old: { callId: string; candidate: { candidate: string } }) => ({
    type: "route",
    call: old.callId,
    route: old.candidate.candidate,
  }),
  "call:ended": (old: {
    callId: string;
    reason: string;
    conversationId?: string;
  }) => ({
    type: "call-ended",
    call: old.callId,
    reason: REASONS[old.reason] ?? "failed",
    ...(old.conversationId === undefined
      ? {}
      : { conversation: old.conversationId }),
  }),
  "call:started": (old: {
    callId: string;
    conversationId: string;
    startedBy: string;
    video: boolean;
    recorded: boolean;
  }) => ({
    type: "call-started",
    call: old.callId,
    conversation: old.conversationId,
    startedBy: old.startedBy,
    video: old.video,
    recorded: old.recorded,
  }),
  "call:participants": (old: {
    callId: string;
    conversationId: string;
    participantIds: string[];
  }) => ({
    type: "call-people",
    call: old.callId,
    conversation: old.conversationId,
    people: old.participantIds.toSorted(),
  }),
  "call:recording": (old: { callId: string; active: boolean }) => ({
    type: "recording",
    call: old.callId,
    active: old.active,
  }),
  "call:screen": (old: {
    callId: string;
    userId: string;
    active: boolean;
  }) => ({
    type: "screen",
    call: old.callId,
    person: old.userId,
    sharing: old.active,
  }),
  "call:recording-failed": (old: {
    callId: string;
    conversationId: string;
  }) => ({
    type: "recording-failed",
    call: old.callId,
    conversation: old.conversationId,
  }),
  "org:recording-notice": (old: {
    recordCalls: boolean;
    changedAt: string;
  }) => ({
    type: "recording-notice",
    recording: old.recordCalls,
    changedAt: old.changedAt,
  }),
  "session:force-logout": (old: { reason: keyof typeof SIGN_OUTS }) => ({
    type: "signed-out",
    why: SIGN_OUTS[old.reason],
  }),
  "org:settings": (old: { orgId: string }) => ({
    type: "settings-changed",
    organization: old.orgId,
  }),
};
