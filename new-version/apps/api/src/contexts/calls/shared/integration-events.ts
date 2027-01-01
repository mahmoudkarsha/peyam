import type { CallRoute } from "./call-route.js";

/** Which call it is, and who started it. */
export interface StartedCall {
  readonly callId: string;
  readonly conversationId: string;
  readonly callerUserId: string;
}

/** A call rings for these people: whoever isn't connected needs a notification. */
export class CallRinging {
  constructor(
    readonly organizationId: string,
    readonly call: StartedCall & {
      readonly route: CallRoute;
      readonly video: boolean;
      readonly recorded: boolean;
    },
    readonly calledUserIds: readonly string[],
    /** ISO 8601: an event travels as a job, and a `Date` would arrive as a text. It rings for 45 seconds from then on. */
    readonly rangAt: string,
  ) {}
}

/** It doesn't ring for these people any more, whatever the reason: a notification goes away. */
export class CallStoppedRinging {
  constructor(
    readonly organizationId: string,
    readonly callId: string,
    readonly userIds: readonly string[],
  ) {}
}

/** A call began in a group that is too large to ring. */
export class LargeCallStarted {
  constructor(
    readonly organizationId: string,
    readonly call: StartedCall,
    /** Everybody in the group but who started it. */
    readonly userIds: readonly string[],
    readonly startedAt: string,
  ) {}
}
