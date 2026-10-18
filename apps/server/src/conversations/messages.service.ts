import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import type { Model } from 'mongoose';
import type {
  CallSummary,
  EditMessagePayload,
  MessageDto,
  MessagesQuery,
  SendMessagePayload,
} from '@messenger/shared';
import {
  type ConversationDoc,
  type ConversationMemberDoc,
  type FileDoc,
  MODELS,
  type MessageDoc,
} from '../db/schemas.js';
import { QUEUES } from '../infra/tokens.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { Actor } from './actor.js';
import { ConversationsService } from './conversations.service.js';
import { toMessageDto } from './mappers.js';

/** Receipts are broadcast to the whole conversation only up to this size. */
const RECEIPT_BROADCAST_LIMIT = 256;

export interface PushJob {
  orgId: string;
  conversationId: string;
  messageId: string;
}

@Injectable()
export class MessagesService {
  constructor(
    @InjectModel(MODELS.Conversation) private readonly conversations: Model<ConversationDoc>,
    @InjectModel(MODELS.ConversationMember) private readonly members: Model<ConversationMemberDoc>,
    @InjectModel(MODELS.Message) private readonly messages: Model<MessageDoc>,
    @InjectModel(MODELS.File) private readonly files: Model<FileDoc>,
    @InjectQueue(QUEUES.push) private readonly pushQueue: Queue<PushJob>,
    private readonly convs: ConversationsService,
    private readonly realtime: RealtimeService,
  ) {}

  private async withReplies(docs: Record<string, any>[]): Promise<MessageDto[]> { // eslint-disable-line @typescript-eslint/no-explicit-any
    const replyIds = [...new Set(docs.map((d) => d.replyToId).filter(Boolean))] as string[];
    const replies = replyIds.length
      ? await this.messages.find({ _id: { $in: replyIds } }).lean()
      : [];
    const byId = new Map(replies.map((r) => [String(r._id), r]));
    return docs.map((d) => toMessageDto(d, d.replyToId ? byId.get(d.replyToId) : null));
  }

  async send(actor: Actor, p: SendMessagePayload): Promise<MessageDto> {
    // Idempotency: a retry (possibly on another replica) returns the stored message.
    const existing = await this.messages.findOne({ orgId: actor.orgId, uid: p.uid }).lean();
    if (existing) {
      if (existing.senderId !== actor.userId) throw new BadRequestException('Duplicate uid');
      return (await this.withReplies([existing]))[0]!;
    }

    const { conv, me } = await this.convs.requireMembership(actor, p.conversationId);
    if (conv.type === 'channel' && me.role !== 'admin') {
      throw new ForbiddenException({ message: 'Only channel admins can post', code: 'CHANNEL_READ_ONLY' });
    }

    let file: { fileId: string; name: string; mime: string; size: number } | null = null;
    if (p.fileId) {
      const f = await this.files.findOne({ _id: p.fileId, orgId: actor.orgId }).lean();
      if (!f || f.uploaderId !== actor.userId || f.purpose !== 'message') {
        throw new BadRequestException('Invalid file');
      }
      file = { fileId: String(f._id), name: f.name, mime: f.mime, size: f.size };
    }

    let replyToId: string | null = null;
    if (p.replyToId) {
      const r = await this.messages
        .findOne({ _id: p.replyToId, orgId: actor.orgId, conversationId: p.conversationId })
        .lean();
      if (!r) throw new BadRequestException('Invalid reply target');
      replyToId = String(r._id);
    }

    const now = new Date();
    const counter = await this.conversations
      .findOneAndUpdate(
        { _id: p.conversationId, orgId: actor.orgId },
        { $inc: { lastSeq: 1 }, $set: { lastMessageAt: now } },
        { new: true, projection: { lastSeq: 1 } },
      )
      .lean();
    if (!counter) throw new NotFoundException('Conversation not found');
    const seq = counter.lastSeq;

    let doc;
    try {
      doc = (
        await this.messages.create({
          orgId: actor.orgId,
          conversationId: p.conversationId,
          seq,
          uid: p.uid,
          senderId: actor.userId,
          type: p.type,
          text: p.text?.trim() ? p.text : null,
          file,
          replyToId,
        })
      ).toObject();
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        const dup = await this.messages.findOne({ orgId: actor.orgId, uid: p.uid }).lean();
        if (dup) return (await this.withReplies([dup]))[0]!;
      }
      throw err;
    }

    const messageId = String(doc._id);
    await Promise.all([
      this.conversations.updateOne(
        { _id: p.conversationId, orgId: actor.orgId, lastSeq: seq },
        { $set: { lastMessageId: messageId } },
      ),
      this.members.updateMany(
        { orgId: actor.orgId, conversationId: p.conversationId },
        { $set: { lastMessageAt: now } },
      ),
      this.members.updateOne(
        { orgId: actor.orgId, conversationId: p.conversationId, userId: actor.userId },
        { $max: { deliveredSeq: seq, readSeq: seq } },
      ),
      file
        ? this.files.updateOne({ _id: file.fileId }, { $addToSet: { conversationIds: p.conversationId } })
        : Promise.resolve(),
    ]);

    const dto = (await this.withReplies([doc]))[0]!;
    this.realtime.toConversation(p.conversationId, 'message:new', dto);
    await this.pushQueue.add(
      'message',
      { orgId: actor.orgId, conversationId: p.conversationId, messageId },
      { removeOnComplete: true, removeOnFail: 1000, attempts: 3, backoff: { type: 'exponential', delay: 2000 } },
    );
    return dto;
  }

  /**
   * Posts a `call` log entry (missed / ended) through the normal pipeline: per-conversation
   * seq, idempotent on uid `call:{callId}`, realtime fan-out. No push (the ring already was one).
   */
  async postCallMessage(orgId: string, conversationId: string, senderId: string, call: CallSummary): Promise<MessageDto | null> {
    const uid = `call:${call.callId}`;
    const existing = await this.messages.findOne({ orgId, uid }).lean();
    if (existing) return toMessageDto(existing);
    const now = new Date();
    const counter = await this.conversations
      .findOneAndUpdate(
        { _id: conversationId, orgId },
        { $inc: { lastSeq: 1 }, $set: { lastMessageAt: now } },
        { new: true, projection: { lastSeq: 1 } },
      )
      .lean();
    if (!counter) return null; // conversation deleted meanwhile
    const seq = counter.lastSeq;
    let doc;
    try {
      doc = (
        await this.messages.create({ orgId, conversationId, seq, uid, senderId, type: 'call', text: null, call })
      ).toObject();
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        const dup = await this.messages.findOne({ orgId, uid }).lean();
        if (dup) return toMessageDto(dup);
      }
      throw err;
    }
    const messageId = String(doc._id);
    await Promise.all([
      this.conversations.updateOne({ _id: conversationId, orgId, lastSeq: seq }, { $set: { lastMessageId: messageId } }),
      this.members.updateMany({ orgId, conversationId }, { $set: { lastMessageAt: now } }),
      this.members.updateOne({ orgId, conversationId, userId: senderId }, { $max: { deliveredSeq: seq, readSeq: seq } }),
    ]);
    const dto = toMessageDto(doc);
    this.realtime.toConversation(conversationId, 'message:new', dto);
    return dto;
  }

  /** Marks a call's log entry as recorded (after the recording was finalized). */
  async markCallRecorded(orgId: string, callId: string, recorded: boolean): Promise<void> {
    const updated = await this.messages
      .findOneAndUpdate({ orgId, uid: `call:${callId}`, 'call.recorded': { $ne: recorded } }, { $set: { 'call.recorded': recorded } }, { new: true })
      .lean();
    if (updated) this.realtime.toConversation(updated.conversationId, 'message:updated', toMessageDto(updated));
  }

  async history(actor: Actor, conversationId: string, q: MessagesQuery): Promise<MessageDto[]> {
    const { me } = await this.convs.requireMembership(actor, conversationId);
    const base = { orgId: actor.orgId, conversationId, seq: { $gt: me.joinedSeq ?? 0 } as Record<string, number> };

    if (q.updatedSince) {
      const since = new Date(q.updatedSince);
      if (Number.isNaN(since.getTime())) throw new BadRequestException('Invalid updatedSince');
      const docs = await this.messages
        .find({ ...base, updatedAt: { $gt: since } })
        .sort({ updatedAt: 1 })
        .limit(q.limit)
        .lean();
      return this.withReplies(docs);
    }

    if (q.beforeSeq !== undefined) base.seq.$lt = q.beforeSeq;
    const docs = await this.messages.find(base).sort({ seq: -1 }).limit(q.limit).lean();
    return this.withReplies(docs.reverse());
  }

  async remove(actor: Actor, messageId: string): Promise<MessageDto> {
    const msg = await this.messages.findOne({ _id: messageId, orgId: actor.orgId }).lean();
    if (!msg) throw new NotFoundException('Message not found');
    const { conv, me } = await this.convs.requireMembership(actor, msg.conversationId);
    const isAdminOfGroup = conv.type !== 'direct' && me.role === 'admin';
    if (msg.senderId !== actor.userId && !isAdminOfGroup) {
      throw new ForbiddenException('Only the sender can delete this message');
    }
    if (msg.deletedAt) return toMessageDto(msg);
    const updated = await this.messages
      .findOneAndUpdate(
        { _id: messageId },
        { $set: { deletedAt: new Date(), text: null, file: null } },
        { new: true },
      )
      .lean();
    const dto = toMessageDto(updated!);
    this.realtime.toConversation(msg.conversationId, 'message:updated', dto);
    return dto;
  }

  async edit(actor: Actor, p: EditMessagePayload): Promise<MessageDto> {
    const msg = await this.messages.findOne({ _id: p.messageId, orgId: actor.orgId }).lean();
    if (!msg) throw new NotFoundException('Message not found');
    await this.convs.requireMembership(actor, msg.conversationId);
    if (msg.senderId !== actor.userId) throw new ForbiddenException('Only the sender can edit');
    if (msg.deletedAt || msg.type !== 'text') throw new BadRequestException('Message cannot be edited');
    const updated = await this.messages
      .findOneAndUpdate({ _id: p.messageId }, { $set: { text: p.text, editedAt: new Date() } }, { new: true })
      .lean();
    const [dto] = await this.withReplies([updated!]);
    this.realtime.toConversation(msg.conversationId, 'message:updated', dto!);
    return dto!;
  }

  /** Advances delivered/read watermarks (monotonic, clamped to the conversation's last seq). */
  async receipt(actor: Actor, conversationId: string, seq: number, kind: 'delivered' | 'read') {
    const { conv } = await this.convs.requireMembership(actor, conversationId);
    const clamped = Math.min(seq, conv.lastSeq ?? 0);
    const update = kind === 'read' ? { readSeq: clamped, deliveredSeq: clamped } : { deliveredSeq: clamped };
    const updated = await this.members
      .findOneAndUpdate(
        { orgId: actor.orgId, conversationId, userId: actor.userId },
        { $max: update },
        { new: true },
      )
      .lean();
    if (!updated) return;
    const event = {
      conversationId,
      userId: actor.userId,
      deliveredSeq: updated.deliveredSeq,
      readSeq: updated.readSeq,
    };
    if ((conv.memberCount ?? 0) <= RECEIPT_BROADCAST_LIMIT) {
      this.realtime.toConversation(conversationId, 'receipt:update', event);
    } else {
      // Large channels: only sync the reader's own devices.
      this.realtime.toOrgUser(actor.orgId, actor.userId, 'receipt:update', event);
    }
  }

  async findForPush(orgId: string, messageId: string) {
    return this.messages.findOne({ _id: messageId, orgId }).lean();
  }
}
