import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { CallMode, ConversationType } from '@messenger/shared';
import { MessagesService } from '../conversations/messages.service.js';
import { type CallDoc, MODELS } from '../db/schemas.js';

export interface NewCall {
  callId: string;
  orgId: string;
  conversationId: string;
  conversationType: ConversationType;
  mode: CallMode;
  video: boolean;
  startedBy: string;
  recorded: boolean;
  startedAt: Date;
}

/**
 * Call history in Mongo (`calls`): participants, screen shares, moderation audit and
 * recording state. Redis keeps the live state; this is the durable record.
 */
@Injectable()
export class CallRecordsService {
  constructor(
    @InjectModel(MODELS.Call) private readonly calls: Model<CallDoc>,
    private readonly messages: MessagesService,
  ) {}

  async create(c: NewCall): Promise<void> {
    await this.calls.updateOne(
      { _id: c.callId },
      {
        $setOnInsert: {
          _id: c.callId,
          orgId: c.orgId,
          conversationId: c.conversationId,
          conversationType: c.conversationType,
          mode: c.mode,
          video: c.video,
          startedBy: c.startedBy,
          recorded: c.recorded,
          startedAt: c.startedAt,
          status: 'ringing',
        },
      },
      { upsert: true },
    );
  }

  find(orgId: string, callId: string) {
    return this.calls.findOne({ _id: callId, orgId }).lean();
  }

  findById(callId: string) {
    return this.calls.findById(callId).lean();
  }

  findByEgress(orgId: string, egressId: string) {
    return this.calls.findOne({ orgId, 'recording.egressId': egressId }).lean();
  }

  /** Live SFU calls in these conversations (GET /calls/active). */
  findLive(orgId: string, conversationIds: string[]) {
    return this.calls
      .find({ orgId, conversationId: { $in: conversationIds }, mode: 'sfu', status: { $ne: 'ended' } })
      .sort({ startedAt: -1 })
      .limit(200)
      .lean();
  }

  async markAnswered(orgId: string, callId: string, at = new Date()): Promise<void> {
    await this.calls.updateOne({ _id: callId, orgId, answeredAt: null }, { $set: { answeredAt: at, status: 'active' } });
  }

  async participantJoined(orgId: string, callId: string, userId: string, at = new Date()): Promise<void> {
    // One open entry per user: a duplicate webhook doesn't add another.
    await this.calls.updateOne(
      { _id: callId, orgId, participants: { $not: { $elemMatch: { userId, leftAt: null } } } },
      { $push: { participants: { userId, joinedAt: at, leftAt: null } } },
    );
  }

  async participantLeft(orgId: string, callId: string, userId: string, at = new Date()): Promise<void> {
    await this.calls.updateOne(
      { _id: callId, orgId },
      { $set: { 'participants.$[p].leftAt': at } },
      { arrayFilters: [{ 'p.userId': userId, 'p.leftAt': null }] },
    );
  }

  async screenStarted(orgId: string, callId: string, userId: string, at = new Date()): Promise<void> {
    await this.calls.updateOne(
      { _id: callId, orgId, screenShares: { $not: { $elemMatch: { userId, endedAt: null } } } },
      { $push: { screenShares: { userId, startedAt: at, endedAt: null } } },
    );
  }

  async screenEnded(orgId: string, callId: string, userId: string, at = new Date()): Promise<void> {
    await this.calls.updateOne(
      { _id: callId, orgId },
      { $set: { 'screenShares.$[s].endedAt': at } },
      { arrayFilters: [{ 's.userId': userId, 's.endedAt': null }] },
    );
  }

  async moderation(orgId: string, callId: string, actorId: string, action: string, targetId: string | null): Promise<void> {
    await this.calls.updateOne(
      { _id: callId, orgId },
      { $push: { moderation: { actorId, action, targetId, at: new Date() } } },
    );
  }

  /** Claims the recording slot (once per call, across replicas). */
  async claimRecording(orgId: string, callId: string, key: string): Promise<boolean> {
    const r = await this.calls.updateOne(
      { _id: callId, orgId, recording: null },
      { $set: { recording: { egressId: null, key, startedAt: new Date(), status: 'active' } } },
    );
    return r.modifiedCount === 1;
  }

  async setRecording(orgId: string, callId: string, patch: Record<string, unknown>): Promise<void> {
    const set = Object.fromEntries(Object.entries(patch).map(([k, v]) => [`recording.${k}`, v]));
    await this.calls.updateOne({ _id: callId, orgId, recording: { $ne: null } }, { $set: set });
  }

  /**
   * Ends the record (idempotent) and posts the conversation's `call` message
   * (missed / ended with duration). Returns false if it had already ended.
   */
  async finish(orgId: string, callId: string, reason: string, at = new Date()): Promise<boolean> {
    const doc = await this.calls
      .findOneAndUpdate(
        { _id: callId, orgId, status: { $ne: 'ended' } },
        { $set: { status: 'ended', endedAt: at, endReason: reason, 'participants.$[p].leftAt': at, 'screenShares.$[s].endedAt': at } },
        { new: true, arrayFilters: [{ 'p.leftAt': null }, { 's.endedAt': null }] },
      )
      .lean();
    if (!doc) return false;
    const answered = doc.answeredAt ? new Date(doc.answeredAt) : null;
    await this.messages.postCallMessage(orgId, doc.conversationId, doc.startedBy, {
      callId,
      mode: doc.mode as CallMode,
      video: Boolean(doc.video),
      status: answered ? 'ended' : 'missed',
      durationSec: answered ? Math.max(0, Math.round((at.getTime() - answered.getTime()) / 1000)) : 0,
      recorded: doc.recording?.status === 'active' || doc.recording?.status === 'ready',
    });
    return true;
  }
}
