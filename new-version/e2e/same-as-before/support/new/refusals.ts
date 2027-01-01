// The new version's ways of saying no, renamed into the words of the tests.
import { createHash } from "node:crypto";
import { Refused, type Why } from "../world.ts";

/** Codes that mean something of their own in one place. */
export type Words = Readonly<Record<string, Why>>;

const BY_CODE: Words = {
  VALIDATION_FAILED: "invalid",
  UNAUTHENTICATED: "not-signed-in",
  FORBIDDEN: "not-allowed",
  // The old version had two codes for it, NO_ACTIVE_ORG and NOT_MEMBER.
  NO_ORGANIZATION: "not-a-member",
  RATE_LIMITED: "too-many",
  FILE_STORAGE_UNAVAILABLE: "unavailable",
  REGISTRATION_DISABLED: "invalid",
  ACCOUNT_EXISTS: "account-exists",
  ORGANIZATION_SUSPENDED: "organization-suspended",
  ORGANIZATION_NOT_FOUND: "not-found",
  ORGANIZATION_SLUG_TAKEN: "taken",
  ORGANIZATION_LAST_OWNER: "not-allowed",
  ORGANIZATION_INVITATION_NOT_FOUND: "not-found",
  ORGANIZATION_INVITATION_NOT_PENDING: "no-longer-valid",
  ORGANIZATION_INVITATION_FOR_OTHER_ADDRESS: "other-email",
  ORGANIZATION_UPLOAD_LIMIT_TOO_HIGH: "invalid",
  CUSTOMER_NOT_FOUND: "not-found",
  CUSTOMER_DELETED: "not-found",
  PLATFORM_USER_NOT_FOUND: "not-found",
  MEMBER_NOT_FOUND: "not-found",
  MEMBER_EXISTS: "invalid",
  MEMBER_IS_SELF: "invalid",
  MEMBER_HANDLE_TAKEN: "taken",
  CONVERSATION_NOT_FOUND: "not-found",
  CONVERSATION_MEMBER_NOT_FOUND: "not-found",
  CONVERSATION_IS_DIRECT: "invalid",
  CONVERSATION_WITH_SELF: "invalid",
  CONVERSATION_LAST_ADMIN: "invalid",
  CONVERSATION_READ_ONLY: "channel-read-only",
  MESSAGE_NOT_FOUND: "not-found",
  MESSAGE_NOT_EDITABLE: "invalid",
  MESSAGE_CLIENT_ID_TAKEN: "invalid",
  MESSAGE_QUOTE_NOT_FOUND: "invalid",
  FILE_NOT_FOUND: "not-found",
  FILE_TOO_LARGE: "too-large",
  REQUEST_TOO_LARGE: "too-large",
  FILE_TYPE_NOT_SUPPORTED: "unsupported-file",
  FILE_NOT_USABLE: "invalid",
  PUSH_SUBSCRIPTION_NOT_FOUND: "not-found",
  PUSH_DEVICE_NOT_FOUND: "not-found",
  LIVE_TICKET_INVALID: "not-signed-in",
  CALL_DISABLED: "calls-disabled",
  CALL_VIDEO_DISABLED: "video-disabled",
  CALL_GROUP_DISABLED: "group-calls-disabled",
  CALL_SCREEN_SHARING_DISABLED: "screen-share-disabled",
  CALL_NOT_SUPPORTED: "calls-not-in-channels",
  CALL_NOT_FOUND: "no-such-call",
  CALL_IN_PROGRESS: "call-running",
  CALL_ALREADY_JOINED: "already-in-call",
  CALL_BUSY: "busy",
  CALL_FULL: "call-full",
  CALL_REMOVED: "removed-from-call",
  CALL_NEEDS_MEDIA_SERVER: "must-go-through-server",
  CALL_NOT_RINGING: "no-longer-valid",
  CALL_NOT_JOINED: "not-in-call",
  CALL_PARTICIPANT_NOT_FOUND: "not-in-call",
  // The old version said FORBIDDEN to who mutes or removes themselves.
  CALL_PARTICIPANT_IS_SELF: "not-allowed",
  MEDIA_SERVER_UNAVAILABLE: "unavailable",
  MEDIA_SERVER_SIGNATURE_INVALID: "not-allowed",
  MEDIA_SERVER_EVENT_MISMATCH: "not-allowed",
  RECORDING_UNAVAILABLE: "recording-unavailable",
  RECORDING_NOT_FOUND: "not-found",
  // Those of the login, which are the library's own.
  INVALID_EMAIL_OR_PASSWORD: "not-signed-in",
  INVALID_TOKEN: "invalid",
  PASSWORD_TOO_SHORT: "invalid",
  BANNED_USER: "not-allowed",
  USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: "not-allowed",
};

interface Problem {
  code?: unknown;
  title?: unknown;
  errors?: unknown;
  callId?: unknown;
}

/** The refusal behind an answer of the new API, over HTTP and over the live connection. */
export function refusal(
  status: number,
  body: unknown,
  words: Words = {},
): Error {
  const problem = (
    typeof body === "object" && body !== null ? body : {}
  ) as Problem;
  const { code, title, errors, callId } = problem;
  const said = `${String(status)} ${String(code)} ${String(title)} ${JSON.stringify(errors ?? [])}`;
  // A crash is no refusal: no test may take it for one.
  if (status === 500) return new Error(`the new version failed: ${said}`);
  const why = words[String(code)] ?? BY_CODE[String(code)];
  // A code that fits none is a difference to decide, not to hide.
  if (why === undefined)
    return new Error(`a code without a word of the tests: ${said}`);
  return new Refused(
    why,
    said,
    typeof callId === "string" ? callId : undefined,
  );
}

/**
 * An identifier as the new version has them, a UUID. What a test makes up (`no-such-call`, the key of its app) becomes
 * always the same one: another form would be refused before anybody looks whether it exists.
 */
export function idOf(text: string): string {
  if (/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(text)) return text;
  const hash = createHash("sha256").update(text).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}
