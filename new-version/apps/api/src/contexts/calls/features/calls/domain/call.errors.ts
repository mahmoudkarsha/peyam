import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** It is over, never was, or belongs to a conversation that the person isn't in. */
export class CallNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.CALL_NOT_FOUND, "There is no such call going on.");
  }
}

/** There is none, also for somebody who isn't in it. */
export class ConversationNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.CONVERSATION_NOT_FOUND, "There is no such conversation.");
  }
}

/** Nobody calls everybody in a channel. */
export class CallNotSupportedError extends DomainError {
  constructor() {
    super(ErrorCode.CALL_NOT_SUPPORTED, "A channel has no calls.");
  }
}

/** The owners decided it. */
export class CallsDisabledError extends DomainError {
  constructor() {
    super(ErrorCode.CALL_DISABLED, "The organization switched calls off.");
  }
}

/** The owners decided it. */
export class VideoDisabledError extends DomainError {
  constructor() {
    super(
      ErrorCode.CALL_VIDEO_DISABLED,
      "The organization switched video off.",
    );
  }
}

/** The owners decided it, also for recorded calls. */
export class GroupCallsDisabledError extends DomainError {
  constructor() {
    super(
      ErrorCode.CALL_GROUP_DISABLED,
      "The organization switched group calls off.",
    );
  }
}

/** The owners decided it. */
export class ScreenSharingDisabledError extends DomainError {
  constructor() {
    super(
      ErrorCode.CALL_SCREEN_SHARING_DISABLED,
      "The organization switched sharing screens off.",
    );
  }
}

/** Removed means out for five minutes. */
export class CallRemovedError extends DomainError {
  constructor() {
    super(
      ErrorCode.CALL_REMOVED,
      "Somebody removed you. Try again in a few minutes.",
    );
  }
}

/** A person is in one call, over all their organizations. */
export class CallAlreadyJoinedError extends DomainError {
  constructor() {
    super(ErrorCode.CALL_ALREADY_JOINED, "You are in another call.");
  }
}

/** They are in a call, or one rings for them. */
export class CallBusyError extends DomainError {
  constructor() {
    super(ErrorCode.CALL_BUSY, "The other person is in another call.");
  }
}

/** The organization says how many. */
export class CallFullError extends DomainError {
  constructor() {
    super(ErrorCode.CALL_FULL, "No more people fit into this call.");
  }
}

/** The media server knows nothing of a direct call. */
export class CallIsDirectError extends DomainError {
  constructor() {
    super(
      ErrorCode.CALL_IS_DIRECT,
      "This call goes from one person to the other.",
    );
  }
}

/** Recording was switched on since the call was started, and a direct call can't be recorded. */
export class CallNeedsMediaServerError extends DomainError {
  constructor() {
    super(
      ErrorCode.CALL_NEEDS_MEDIA_SERVER,
      "Calls are recorded now. Start it again.",
    );
  }
}

/** Somebody else answered, or it stopped. */
export class CallNotRingingError extends DomainError {
  constructor() {
    super(ErrorCode.CALL_NOT_RINGING, "It doesn't ring for you.");
  }
}

/** Only who is in a call can do this. */
export class CallNotJoinedError extends DomainError {
  constructor() {
    super(ErrorCode.CALL_NOT_JOINED, "You aren't in this call.");
  }
}

/** They left, or never were in it. */
export class CallParticipantNotFoundError extends DomainError {
  constructor() {
    super(
      ErrorCode.CALL_PARTICIPANT_NOT_FOUND,
      "This person isn't in the call.",
    );
  }
}

/** Nobody removes themselves. */
export class CallParticipantIsSelfError extends DomainError {
  constructor() {
    super(ErrorCode.CALL_PARTICIPANT_IS_SELF, "Hang up instead.");
  }
}

/** A room names another organization than the one of its call. */
export class MediaServerEventMismatchError extends DomainError {
  constructor() {
    super(
      ErrorCode.MEDIA_SERVER_EVENT_MISMATCH,
      "The room and its call belong to different organizations.",
    );
  }
}

/** A conversation has one call. The answer says which, to join it. */
export class CallInProgressError extends DomainError {
  constructor(readonly callId: string) {
    super(ErrorCode.CALL_IN_PROGRESS, "This conversation has a call already.");
  }

  override get extensions(): Readonly<Record<string, unknown>> {
    return { callId: this.callId };
  }
}
