import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is none with this ID, or the person may not see it: nobody hears which of both. */
export class MessageNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.MESSAGE_NOT_FOUND, "There is no such message.");
  }
}

/** It has no text of its own, or was deleted. */
export class MessageNotEditableError extends DomainError {
  constructor() {
    super(ErrorCode.MESSAGE_NOT_EDITABLE, "This message can't be edited.");
  }
}

/** Another message has this ID. */
export class MessageClientIdTakenError extends DomainError {
  constructor() {
    super(
      ErrorCode.MESSAGE_CLIENT_ID_TAKEN,
      "Another message has this clientMessageId.",
    );
  }
}

/** The message to answer isn't in this conversation, or the person may not see it. */
export class MessageQuoteNotFoundError extends DomainError {
  constructor() {
    super(
      ErrorCode.MESSAGE_QUOTE_NOT_FOUND,
      "The message to answer isn't in this conversation.",
    );
  }
}

/** In a channel, only its admins write. */
export class ConversationReadOnlyError extends DomainError {
  constructor() {
    super(
      ErrorCode.CONVERSATION_READ_ONLY,
      "Only admins write in this channel.",
      { isDenied: true },
    );
  }
}
