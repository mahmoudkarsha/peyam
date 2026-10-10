import { z } from 'zod';
import { MessageType } from './enums.js';
import { ConversationDto, MessageDto } from './schemas.js';

/**
 * Socket.IO event contract (documented in docs/api/asyncapi.yaml).
 * Identity (sender, org) is NEVER part of a client payload: the server derives it
 * from the authenticated session.
 */

const id = z.string().min(1).max(64);

// ---------------------------------------------------------------------------
// Client -> server payloads
// ---------------------------------------------------------------------------

export const SendMessagePayload = z
  .object({
    /** Client-generated id (UUID). Makes retries idempotent. */
    uid: z.string().min(8).max(64),
    conversationId: id,
    type: MessageType.exclude(['system']),
    text: z.string().max(10_000).optional(),
    fileId: id.optional(),
    replyToId: id.optional(),
  })
  .refine((p) => (p.text && p.text.trim().length > 0) || p.fileId || p.type === 'like', {
    message: 'message needs text, a file, or type "like"',
  });
export type SendMessagePayload = z.infer<typeof SendMessagePayload>;

export const SendMessageAck = z.union([
  z.object({ ok: z.literal(true), message: MessageDto }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);
export type SendMessageAck = z.infer<typeof SendMessageAck>;

export const ReceiptPayload = z.object({ conversationId: id, seq: z.number().int().nonnegative() });
export type ReceiptPayload = z.infer<typeof ReceiptPayload>;

export const DeleteMessagePayload = z.object({ messageId: id });
export type DeleteMessagePayload = z.infer<typeof DeleteMessagePayload>;

export const EditMessagePayload = z.object({ messageId: id, text: z.string().trim().min(1).max(10_000) });
export type EditMessagePayload = z.infer<typeof EditMessagePayload>;

export const TypingPayload = z.object({ conversationId: id, typing: z.boolean() });
export type TypingPayload = z.infer<typeof TypingPayload>;

export const PokePayload = z.object({ conversationId: id });
export type PokePayload = z.infer<typeof PokePayload>;

export const PresenceQueryPayload = z.object({ userIds: z.array(id).max(500) });
export type PresenceQueryPayload = z.infer<typeof PresenceQueryPayload>;

// Calls (1:1, WebRTC signaling)
export const CallInvitePayload = z.object({
  conversationId: id,
  video: z.boolean(),
  sdp: z.string().max(100_000),
});
export type CallInvitePayload = z.infer<typeof CallInvitePayload>;

export const CallAnswerPayload = z.object({ callId: id, sdp: z.string().max(100_000) });
export type CallAnswerPayload = z.infer<typeof CallAnswerPayload>;

export const CallIdPayload = z.object({ callId: id });
export type CallIdPayload = z.infer<typeof CallIdPayload>;

export const CallIcePayload = z.object({
  callId: id,
  candidate: z.object({
    candidate: z.string().max(2_000),
    sdpMid: z.string().nullable().optional(),
    sdpMLineIndex: z.number().int().nullable().optional(),
  }),
});
export type CallIcePayload = z.infer<typeof CallIcePayload>;

// ---------------------------------------------------------------------------
// Server -> client payloads
// ---------------------------------------------------------------------------

export interface ReceiptUpdate {
  conversationId: string;
  userId: string;
  deliveredSeq: number;
  readSeq: number;
}

export interface TypingEvent {
  conversationId: string;
  userId: string;
  typing: boolean;
}

export interface PresenceEvent {
  userId: string;
  online: boolean;
  /** ISO time the user was last seen (only when offline). */
  lastSeen: string | null;
}

export interface CallIncomingEvent {
  callId: string;
  conversationId: string;
  fromUserId: string;
  video: boolean;
  sdp: string;
}

export interface CallAnsweredEvent {
  callId: string;
  sdp: string;
}

export interface CallEndedEvent {
  callId: string;
  reason: 'ended' | 'rejected' | 'busy' | 'timeout' | 'answered-elsewhere' | 'failed';
}

export interface CallIceEvent {
  callId: string;
  candidate: { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null };
}

export interface ForceLogoutEvent {
  reason: 'single-device' | 'revoked' | 'banned' | 'org-suspended' | 'admin';
}

export type Ack<T = unknown> = (res: { ok: true; data?: T } | { ok: false; error: string }) => void;

export interface ServerToClientEvents {
  'message:new': (m: MessageDto) => void;
  'message:updated': (m: MessageDto) => void;
  'receipt:update': (r: ReceiptUpdate) => void;
  'conversation:upsert': (c: ConversationDto) => void;
  'conversation:removed': (p: { conversationId: string }) => void;
  typing: (t: TypingEvent) => void;
  poke: (p: { conversationId: string; fromUserId: string }) => void;
  presence: (p: PresenceEvent) => void;
  'call:incoming': (c: CallIncomingEvent) => void;
  'call:ringing': (p: { callId: string }) => void;
  'call:answered': (c: CallAnsweredEvent) => void;
  'call:ice': (c: CallIceEvent) => void;
  'call:ended': (c: CallEndedEvent) => void;
  'session:force-logout': (p: ForceLogoutEvent) => void;
  'org:settings': (p: { orgId: string }) => void;
}

export interface ClientToServerEvents {
  'message:send': (p: SendMessagePayload, ack: (res: SendMessageAck) => void) => void;
  'message:delete': (p: DeleteMessagePayload, ack: Ack) => void;
  'message:edit': (p: EditMessagePayload, ack: Ack) => void;
  'receipt:delivered': (p: ReceiptPayload) => void;
  'receipt:read': (p: ReceiptPayload) => void;
  typing: (p: TypingPayload) => void;
  poke: (p: PokePayload, ack: Ack) => void;
  'presence:query': (p: PresenceQueryPayload, ack: Ack<PresenceEvent[]>) => void;
  'call:invite': (p: CallInvitePayload, ack: Ack<{ callId: string }>) => void;
  'call:answer': (p: CallAnswerPayload, ack: Ack) => void;
  'call:reject': (p: CallIdPayload) => void;
  'call:end': (p: CallIdPayload) => void;
  'call:ice': (p: CallIcePayload) => void;
}

/** Room naming, shared so server code never hand-builds strings. */
export const rooms = {
  org: (orgId: string) => `org:${orgId}`,
  user: (userId: string) => `user:${userId}`,
  orgUser: (orgId: string, userId: string) => `org:${orgId}:user:${userId}`,
  session: (sessionId: string) => `session:${sessionId}`,
  conversation: (conversationId: string) => `conv:${conversationId}`,
};
