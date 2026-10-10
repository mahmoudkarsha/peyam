import { describe, expect, it } from 'vitest';
import { toConversationDto, toMessageDto } from './mappers.js';

const now = new Date('2026-10-10T10:00:00Z');
const baseMsg = {
  _id: 'm1',
  uid: 'u1',
  conversationId: 'c1',
  seq: 5,
  senderId: 'a',
  type: 'text',
  text: 'secret',
  file: { fileId: 'f1', name: 'x.png', mime: 'image/png', size: 3 },
  replyToId: null,
  createdAt: now,
  updatedAt: now,
  editedAt: null,
  deletedAt: null,
};

describe('toMessageDto', () => {
  it('maps a message', () => {
    const dto = toMessageDto(baseMsg);
    expect(dto).toMatchObject({ id: 'm1', seq: 5, text: 'secret', file: { fileId: 'f1' } });
  });

  it('strips content from deleted messages', () => {
    const dto = toMessageDto({ ...baseMsg, deletedAt: now });
    expect(dto.text).toBeNull();
    expect(dto.file).toBeNull();
    expect(dto.deletedAt).toBe(now.toISOString());
  });
});

describe('toConversationDto', () => {
  const conv = { _id: 'c1', type: 'group', name: 'G', createdBy: 'a', lastSeq: 10, memberCount: 3, createdAt: now, updatedAt: now };

  it('computes unread from the read watermark', () => {
    const dto = toConversationDto(conv, { userId: 'b', role: 'member', readSeq: 7, joinedSeq: 0 }, [], null);
    expect(dto.unreadCount).toBe(3);
  });

  it('does not count history from before the member joined', () => {
    const dto = toConversationDto(conv, { userId: 'b', role: 'member', readSeq: 0, joinedSeq: 9 }, [], null);
    expect(dto.unreadCount).toBe(1);
  });
});
