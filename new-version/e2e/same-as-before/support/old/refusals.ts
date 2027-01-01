// The old version's ways of saying no, renamed into the words of the tests.
import { Refused, type Why } from "../world.ts";

const BY_CODE: Record<string, Why> = {
  NO_ACTIVE_ORG: "no-organization",
  NOT_MEMBER: "not-a-member",
  ORG_SUSPENDED: "organization-suspended",
  OWNER_ONLY: "owner-only",
  INVITE_NOT_FOUND: "not-found",
  INVITE_INVALID: "no-longer-valid",
  ACCOUNT_EXISTS: "account-exists",
  INVITE_EMAIL_MISMATCH: "other-email",
  HANDLE_NOT_FOUND: "not-found",
  HANDLE_TAKEN: "taken",
  CANNOT_CREATE_GROUPS: "cannot-create-groups",
  CHANNEL_READ_ONLY: "channel-read-only",
  UNSUPPORTED_TYPE: "unsupported-file",
  NOT_AN_IMAGE: "not-an-image",
  FILE_TOO_LARGE: "too-large",
  CALLS_DISABLED: "calls-disabled",
  VIDEO_DISABLED: "video-disabled",
  CALLS_NOT_ALLOWED: "calls-not-in-channels",
  GROUP_CALLS_DISABLED: "group-calls-disabled",
  SCREEN_SHARE_DISABLED: "screen-share-disabled",
  FORBIDDEN: "not-allowed",
  CALL_REMOVED: "removed-from-call",
  SFU_UNAVAILABLE: "unavailable",
  RECORDING_UNAVAILABLE: "recording-unavailable",
  SFU_REQUIRED: "must-go-through-server",
  CALL_IN_PROGRESS: "call-running",
  ALREADY_IN_CALL: "already-in-call",
  BUSY: "busy",
  CALL_FULL: "call-full",
  CALL_NOT_FOUND: "no-such-call",
  NOT_IN_CALL: "not-in-call",
  INVALID: "invalid",
  RATE_LIMITED: "too-many",
  INVALID_SIGNATURE: "not-allowed",
  TENANT_MISMATCH: "not-allowed",
  USERNAME_IS_ALREADY_TAKEN: "taken",
  ORGANIZATION_ALREADY_EXISTS: "taken",
};

const BY_STATUS: Record<number, Why> = {
  400: "invalid",
  401: "not-signed-in",
  403: "not-allowed",
  404: "not-found",
  409: "taken",
  410: "no-longer-valid",
  413: "too-large",
  429: "too-many",
  503: "unavailable",
};

/** Answers of the live connection that have only a sentence. */
const BY_SENTENCE: Record<string, Why> = {
  "Conversation not found": "not-found",
  "Message not found": "not-found",
  "Only the sender can delete this message": "not-allowed",
  "Only the sender can edit": "not-allowed",
  "Message cannot be edited": "invalid",
  "Invalid file": "invalid",
  "Invalid reply target": "invalid",
  "Duplicate uid": "invalid",
  "Call not found": "no-such-call",
  "Call already answered": "no-longer-valid",
  "Calls are 1:1 only": "invalid",
};

interface OldError {
  code?: unknown;
  message?: unknown;
  error?: unknown;
}

/** The refusal behind an answer of the old API. */
export function refusal(status: number, body: unknown): Error {
  // A crash is no refusal: no test may take it for one.
  if (status === 500)
    return new Error(`the old version failed: 500 ${JSON.stringify(body)}`);
  const { code, message } = (
    typeof body === "object" && body !== null ? body : {}
  ) as OldError;
  const why =
    (typeof code === "string" ? BY_CODE[code] : undefined) ??
    BY_STATUS[status] ??
    "invalid";
  return new Refused(
    why,
    `${String(status)} ${JSON.stringify(code)} ${JSON.stringify(message)}`,
  );
}

/** The refusal behind an answer of the old live connection. */
export function liveRefusal(answer: {
  error?: string;
  code?: string;
  callId?: string;
}): Error {
  const why = BY_CODE[answer.code ?? ""] ?? BY_SENTENCE[answer.error ?? ""];
  if (why === undefined)
    return new Error(
      `an answer without a known reason: ${JSON.stringify(answer)}`,
    );
  return new Refused(
    why,
    `${answer.code ?? ""} ${answer.error ?? ""}`,
    answer.callId,
  );
}
