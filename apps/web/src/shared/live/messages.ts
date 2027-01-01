import type {
  Call,
  CallConnection,
  Conversation,
  ConversationReceipt,
  File as ApiFile,
  Message,
  NewMessage,
  OrganizationSettings,
  Person,
  Presence,
  Problem,
  Receipt,
  RecordingNotice,
} from "@/shared/http";

// The messages of `contracts/asyncapi.yaml`, which no client is generated from. Their parts are the contract's own types.

/** One side of a WebRTC connection, as an SDP (`schemas/calls.yaml`), which no client is generated for. */
export type SessionDescription = string;

/** `ENDED`: why the server closes the connection. */
export type EndReason =
  | "SIGNED_OUT"
  | "SIGNED_IN_ELSEWHERE"
  | "SIGNED_OUT_BY_ADMIN"
  | "ACCOUNT_BLOCKED"
  | "MEMBERSHIP_ENDED"
  | "ORGANIZATION_CHANGED"
  | "ORGANIZATION_SUSPENDED"
  | "SECOND_STEP_REQUIRED"
  | "TOO_MANY_MESSAGES"
  | "SERVER_STOPPING";

/** `CALL_ENDED`: why a call is over. */
export type CallEndReason =
  | "ENDED"
  | "REJECTED"
  | "NO_ANSWER"
  | "ANSWERED_ELSEWHERE"
  | "FAILED"
  | "ENDED_BY_MODERATOR"
  | "REMOVED";

/** What `RTCIceCandidate.toJSON()` gives. */
export interface IceCandidate {
  candidate: string;
  sdpMid?: string;
  sdpMLineIndex?: number;
}

/** What the server sends, by the name of the event. */
export interface ServerMessages {
  READY: { userId: string; organizationId: string };
  MESSAGE_CREATED: { message: Message };
  MESSAGE_CHANGED: { message: Message };
  RECEIPT_CHANGED: { receipt: ConversationReceipt };
  CONVERSATION_CHANGED: { conversation: Conversation };
  CONVERSATION_REMOVED: { conversationId: string };
  TYPING_CHANGED: { conversationId: string; person: Person; typing: boolean };
  POKED: { conversationId: string; person: Person };
  PRESENCE_CHANGED: { presence: Presence };
  FILE_CHECKED: { file: ApiFile };
  CALL_RINGING: { call: Call };
  CALL_STARTED: { call: Call };
  CALL_ANSWERED: { callId: string; answer: SessionDescription };
  ICE_CANDIDATE_ADDED: { callId: string; candidate: IceCandidate };
  CALL_PARTICIPANTS_CHANGED: {
    callId: string;
    conversationId: string;
    participants: Person[];
  };
  SCREEN_SHARING_CHANGED: { callId: string; userId: string; active: boolean };
  CALL_RECORDING_CHANGED: { callId: string; active: boolean };
  CALL_ENDED: {
    callId: string;
    conversationId: string;
    reason: CallEndReason;
  };
  RECORDING_FAILED: { callId: string; conversationId: string };
  RECORDING_NOTICE_CHANGED: { notice: RecordingNotice };
  ORGANIZATION_SETTINGS_CHANGED: { settings: OrganizationSettings };
  MANAGED_LIST_CHANGED: { list: "MEMBERS" | "INVITATIONS" };
  ENDED: { reason: EndReason };
}

/** One message of the server with its type. */
export type ServerEvent = {
  [Type in keyof ServerMessages]: { type: Type; body: ServerMessages[Type] };
}[keyof ServerMessages];

/** What an app sends, and what the server answers with. */
export interface ClientMessages {
  MESSAGE_SEND: {
    body: { conversationId: string; message: NewMessage };
    reply: { message?: Message };
  };
  RECEIPT_SEND: {
    body: { conversationId: string; receipt: Receipt };
    reply: object;
  };
  TYPING_SEND: {
    body: { conversationId: string; typing: boolean };
    reply: object;
  };
  POKE_SEND: { body: { conversationId: string }; reply: object };
  CALL_START: {
    body: { conversationId: string; video: boolean };
    reply: { connection?: CallConnection };
  };
  CALL_OFFER: {
    body: { callId: string; offer: SessionDescription };
    reply: object;
  };
  CALL_ANSWER: {
    body: { callId: string; answer: SessionDescription };
    reply: object;
  };
  ICE_CANDIDATE_SEND: {
    body: { callId: string; candidate: IceCandidate };
    reply: object;
  };
  CALL_REJECT: { body: { callId: string }; reply: object };
  CALL_HANG_UP: { body: { callId: string }; reply: object };
  SCREEN_SHARING_SEND: {
    body: { callId: string; active: boolean };
    reply: object;
  };
}

/** The acknowledgement of every message: done, or why not. */
export type Reply<Type extends keyof ClientMessages> =
  | ({ ok: true } & ClientMessages[Type]["reply"])
  | { ok: false; problem?: Problem };
