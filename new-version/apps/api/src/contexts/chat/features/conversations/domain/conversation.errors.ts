import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is none with this ID, or the person isn't in it: nobody hears which of both. */
export class ConversationNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.CONVERSATION_NOT_FOUND, "There is no such conversation.");
  }
}

/** It belongs to two people, and stays as it is. */
export class ConversationIsDirectError extends DomainError {
  constructor() {
    super(
      ErrorCode.CONVERSATION_IS_DIRECT,
      "This isn't possible in a direct conversation.",
    );
  }
}

/** Nobody writes to themselves. */
export class ConversationWithSelfError extends DomainError {
  constructor() {
    super(ErrorCode.CONVERSATION_WITH_SELF, "This is yourself.");
  }
}

/** The person isn't in the conversation. */
export class ConversationMemberNotFoundError extends DomainError {
  constructor() {
    super(
      ErrorCode.CONVERSATION_MEMBER_NOT_FOUND,
      "This person isn't in the conversation.",
    );
  }
}

/** Nobody would be its admin any more. */
export class ConversationLastAdminError extends DomainError {
  constructor() {
    super(
      ErrorCode.CONVERSATION_LAST_ADMIN,
      "This is the last admin. Make somebody else an admin first.",
    );
  }
}

/** There is no such person in the organization. */
export class MemberNotFoundError extends DomainError {
  constructor() {
    super(
      ErrorCode.MEMBER_NOT_FOUND,
      "There is no such person in this organization.",
    );
  }
}
