import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** The most people in the contacts of one member. */
export const MAX_CONTACTS = 1000;

/** Somebody has as many contacts as anybody can have. */
export class ContactsFullError extends DomainError {
  constructor() {
    super(
      ErrorCode.CONTACTS_FULL,
      `There are ${MAX_CONTACTS} people in your contacts already.`,
    );
  }
}

/** Whoever isn't in the organization can't become a contact. */
export class ContactNotFoundError extends DomainError {
  constructor() {
    super(
      ErrorCode.MEMBER_NOT_FOUND,
      "There is no such person in this organization.",
    );
  }
}
