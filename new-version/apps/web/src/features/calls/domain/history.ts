import type { CallPerson, CallTarget } from "./call";

/** A call that is over, from its message in a conversation. */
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

/** What of a message matters here. */
export interface CallMessageLike {
  id: string;
  sender: CallPerson;
  createdAt: string;
  call?: {
    video: boolean;
    outcome: "COMPLETED" | "MISSED";
    durationSeconds: number;
    recorded: boolean;
  };
}

/** The calls among the messages of a conversation. */
export function callsOf(
  target: CallTarget,
  messages: readonly CallMessageLike[],
  me: string,
): PastCall[] {
  return messages.flatMap(({ id, sender, createdAt, call }) =>
    call === undefined
      ? []
      : [
          {
            id,
            target,
            video: call.video,
            isMissed: call.outcome === "MISSED",
            recorded: call.recorded,
            durationSeconds: call.durationSeconds,
            isOwn: sender.userId === me,
            startedBy: sender,
            endedAt: createdAt,
          },
        ],
  );
}

/** The newest first, and only missed ones of others when asked for. */
export function sortCalls(
  calls: readonly PastCall[],
  onlyMissed: boolean,
): PastCall[] {
  return calls
    .filter(({ isMissed, isOwn }) => !onlyMissed || (isMissed && !isOwn))
    .toSorted((one, other) => other.endedAt.localeCompare(one.endedAt));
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
