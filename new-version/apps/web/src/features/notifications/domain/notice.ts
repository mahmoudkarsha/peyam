// What a push message becomes (contract-rules.md, "notifications"). No browser here: the worker does that.

/** A push message as the server sends it: what it wrote for the person, and what happened. */
export interface PushMessage {
  title?: string;
  body?: string;
  data?: Omit<PushPayload, "title" | "body">;
}

/** Both parts of a push message in one. */
export function payloadOf({ title, body, data }: PushMessage): PushPayload {
  return {
    ...data,
    ...(title === undefined ? {} : { title }),
    ...(body === undefined ? {} : { body }),
  };
}

/** What comes with a notification. Every field can be missing. */
export interface PushPayload {
  type?: string;
  organizationId?: string;
  conversationId?: string;
  callId?: string;
  video?: boolean | string;
  callerName?: string;
  recordingEnabled?: boolean | string;
  /** What the server wrote in the person's language, such as the sender and the start of a message. */
  title?: string;
  body?: string;
}

/** The texts of one language for what the server didn't write. */
export interface NoticeTexts {
  newMessage: string;
  incomingVoice: string;
  incomingVideo: string;
  callStarted: string;
  recordingOn: string;
  recordingOff: string;
  other: string;
}

/** Where a click leads. */
export interface Target {
  path: string;
  organizationId?: string;
}

/** What is put on the screen. */
export interface Notice {
  title: string;
  body: string;
  /** One with the same tag takes the place of the one before. */
  tag: string;
  /** It stays until the person does something: a call that rings. */
  isUrgent: boolean;
  target: Target;
}

/** Show one, or take one away. */
export type PushAction = { show: Notice } | { close: string };

/** What an open page asks the worker for: to treat something like a push, or to take away what was read. */
export type PageMessage =
  | { type: "NOTICE"; payload: PushPayload }
  | { type: "CONVERSATIONS_READ"; conversationIds: readonly string[] };

const ID = /^[\w-]+$/;

const isYes = (value: boolean | string | undefined) =>
  value === true || value === "true" || value === "1";

const idOf = (value: string | undefined) =>
  value !== undefined && ID.test(value) ? value : undefined;

const callTag = (payload: PushPayload) => `call-${payload.callId ?? ""}`;

/** The tag of everything that was written in a conversation. */
export const conversationTag = (id: string) => `conversation-${id}`;

/** The conversation when the message names one, which also shows its ringing call; else the chats. */
export function targetOf(payload: PushPayload): Target {
  const conversationId = idOf(payload.conversationId);
  const organizationId = idOf(payload.organizationId);
  return {
    path: conversationId === undefined ? "/chats" : `/chats/${conversationId}`,
    ...(organizationId === undefined ? {} : { organizationId }),
  };
}

/** The address for a window that is opened for a click. */
export function addressOf({ path, organizationId }: Target): string {
  return organizationId === undefined
    ? path
    : `${path}?organization=${encodeURIComponent(organizationId)}`;
}

function wordsOf(
  payload: PushPayload,
  texts: NoticeTexts,
): Pick<Notice, "body" | "tag" | "isUrgent"> & { title?: string } {
  const plain = { isUrgent: false };
  switch (payload.type) {
    case "MESSAGE_CREATED":
      return {
        ...plain,
        body: texts.newMessage,
        tag: conversationTag(payload.conversationId ?? ""),
      };
    case "CALL_RINGING":
      return {
        ...(payload.callerName ? { title: payload.callerName } : {}),
        body: isYes(payload.video) ? texts.incomingVideo : texts.incomingVoice,
        tag: callTag(payload),
        isUrgent: true,
      };
    case "CALL_STARTED":
      return { ...plain, body: texts.callStarted, tag: callTag(payload) };
    case "RECORDING_NOTICE_CHANGED":
      return {
        ...plain,
        body: isYes(payload.recordingEnabled)
          ? texts.recordingOn
          : texts.recordingOff,
        tag: "recording-notice",
      };
    default:
      return { ...plain, body: texts.other, tag: "other" };
  }
}

/**
 * What to do with a push message. The title is the platform's name where nothing else names it; what the server wrote goes
 * before what the app knows.
 */
export function actionOf(
  payload: PushPayload,
  texts: NoticeTexts,
  platformName: string,
): PushAction {
  if (payload.type === "CALL_ENDED") return { close: callTag(payload) };
  const words = wordsOf(payload, texts);
  return {
    show: {
      ...words,
      title: payload.title || words.title || platformName,
      body: payload.body || words.body,
      target: targetOf(payload),
    },
  };
}
