import type { ConversationDto, ConversationMemberDto, MessageDto } from '@messenger/shared';

/* eslint-disable @typescript-eslint/no-explicit-any */
const iso = (d: any): string | null => (d ? new Date(d).toISOString() : null);

export function toMessageDto(m: any, replyTo?: any | null): MessageDto {
  const deleted = Boolean(m.deletedAt);
  return {
    id: String(m._id),
    uid: m.uid,
    conversationId: m.conversationId,
    seq: m.seq,
    senderId: m.senderId,
    type: m.type,
    text: deleted ? null : (m.text ?? null),
    file:
      deleted || !m.file?.fileId
        ? null
        : { fileId: m.file.fileId, name: m.file.name, mime: m.file.mime, size: m.file.size },
    ...(m.type === 'call' && m.call
      ? {
          call: {
            callId: m.call.callId,
            mode: m.call.mode,
            video: Boolean(m.call.video),
            status: m.call.status,
            durationSec: m.call.durationSec ?? 0,
            recorded: Boolean(m.call.recorded),
          },
        }
      : {}),
    replyTo: replyTo
      ? {
          id: String(replyTo._id),
          senderId: replyTo.senderId,
          type: replyTo.type,
          text: replyTo.deletedAt ? null : (replyTo.text ?? null),
        }
      : null,
    createdAt: iso(m.createdAt)!,
    updatedAt: iso(m.updatedAt)!,
    editedAt: iso(m.editedAt),
    deletedAt: iso(m.deletedAt),
  };
}

export function toMemberDto(cm: any): ConversationMemberDto {
  return {
    userId: cm.userId,
    role: cm.role,
    deliveredSeq: cm.deliveredSeq ?? 0,
    readSeq: cm.readSeq ?? 0,
  };
}

export function toConversationDto(
  c: any,
  me: any,
  members: any[],
  lastMessage: MessageDto | null,
): ConversationDto {
  return {
    id: String(c._id),
    type: c.type,
    name: c.name ?? null,
    avatarFileId: c.avatarFileId ?? null,
    createdBy: c.createdBy,
    lastSeq: c.lastSeq ?? 0,
    lastMessage,
    lastMessageAt: iso(c.lastMessageAt),
    myRole: me?.role ?? 'member',
    unreadCount: Math.max(0, (c.lastSeq ?? 0) - Math.max(me?.readSeq ?? 0, me?.joinedSeq ?? 0)),
    members: members.map(toMemberDto),
    memberCount: c.memberCount ?? members.length,
    createdAt: iso(c.createdAt)!,
    updatedAt: iso(c.updatedAt)!,
  };
}
