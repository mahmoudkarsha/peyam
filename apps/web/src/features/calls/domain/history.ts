import type { CallPerson, CallTarget } from "./call";

/** A call that is over. */
export interface PastCall {
  /** The ID of its message. */
  id: string;
  target: CallTarget;
  video: boolean;
  isMissed: boolean;
  recorded: boolean;
  durationSeconds: number;
  /** Whether the user started it. */
  isOwn: boolean;
  startedBy: CallPerson;
  endedAt: string;
}

/** A call that is over, as the server lists it. */
export interface PastCallItem {
  id: string;
  endedAt: string;
  startedBy: CallPerson;
  call: {
    video: boolean;
    outcome: "COMPLETED" | "MISSED";
    durationSeconds: number;
    recorded: boolean;
  };
  conversation: {
    id: string;
    type: "DIRECT" | "GROUP" | "CHANNEL";
    name?: string;
    otherMember?: CallPerson;
  };
}

/** A row of the list. Somebody whose account was erased has no name any more. */
export function pastCallOf(
  { id, endedAt, startedBy, call, conversation }: PastCallItem,
  me: string,
  unknownName: string,
): PastCall {
  const { type, name, otherMember } = conversation;
  return {
    id,
    target: {
      conversationId: conversation.id,
      title: name || otherMember?.name || unknownName,
      isGroup: type !== "DIRECT",
      ...(otherMember && { other: otherMember }),
    },
    video: call.video,
    isMissed: call.outcome === "MISSED",
    recorded: call.recorded,
    durationSeconds: call.durationSeconds,
    isOwn: startedBy.userId === me,
    startedBy,
    endedAt,
  };
}

/** The key of what a past call is called, below `calls.log`. */
export function logKey(call: {
  video: boolean;
  isMissed: boolean;
  isOwn: boolean;
}) {
  const kind = call.video ? "Video" : "Voice";
  if (!call.isMissed) return `done${kind}` as const;
  return call.isOwn ? (`noAnswer${kind}` as const) : (`missed${kind}` as const);
}
