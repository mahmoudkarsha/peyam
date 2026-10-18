import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Redis } from 'ioredis';
import { type Model, Types } from 'mongoose';
import type { RecordingAccessDto, RecordingDto, RecordingsPage, RecordingsQuery } from '@messenger/shared';
import { AuthDbService } from '../auth/auth-db.service.js';
import { MessagesService } from '../conversations/messages.service.js';
import {
  type CallDoc,
  type ConversationDoc,
  type FileDoc,
  MODELS,
  type RecordingAccessDoc,
} from '../db/schemas.js';
import { StorageService } from '../infra/storage.service.js';
import { REDIS } from '../infra/tokens.js';
import type { FinalizeRecordingJob } from './sfu-calls.service.js';

export type RecordingActorKind = 'owner' | 'platform-admin';
export type RecordingAction = 'play' | 'download' | 'delete';

const LISTED = ['active', 'ready', 'failed'];
/** Range requests during one playback are logged once. */
const PLAY_AUDIT_WINDOW_S = 10 * 60;

/* eslint-disable @typescript-eslint/no-explicit-any */
const iso = (d: any): string | null => (d ? new Date(d).toISOString() : null);

/**
 * Call recordings: the owner's Recordings page and the platform admin's support access.
 * Every caller passes the org id explicitly (from the session for owners, from the path
 * for the platform admin), and every query filters by it.
 */
@Injectable()
export class RecordingsService {
  private readonly logger = new Logger(RecordingsService.name);

  constructor(
    @InjectModel(MODELS.Call) private readonly calls: Model<CallDoc>,
    @InjectModel(MODELS.File) private readonly files: Model<FileDoc>,
    @InjectModel(MODELS.Conversation) private readonly conversations: Model<ConversationDoc>,
    @InjectModel(MODELS.RecordingAccess) private readonly access: Model<RecordingAccessDoc>,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly storage: StorageService,
    private readonly authDb: AuthDbService,
    private readonly messages: MessagesService,
  ) {}

  async list(orgId: string, q: RecordingsQuery): Promise<RecordingsPage> {
    const filter: Record<string, unknown> = { orgId, 'recording.status': { $in: LISTED } };
    const startedAt: Record<string, Date> = {};
    if (q.from) startedAt.$gte = new Date(q.from);
    if (q.to) startedAt.$lte = new Date(q.to);
    if (q.before) startedAt.$lt = new Date(q.before);
    for (const v of Object.values(startedAt)) if (Number.isNaN(v.getTime())) throw new BadRequestException('Invalid date');
    if (Object.keys(startedAt).length) filter.startedAt = startedAt;
    if (q.conversationId) filter.conversationId = q.conversationId;
    if (q.userId) filter['participants.userId'] = q.userId;

    const docs = await this.calls.find(filter).sort({ startedAt: -1 }).limit(q.limit + 1).lean();
    const page = docs.slice(0, q.limit);
    const fileIds = page.map((d) => d.recording?.fileId).filter((id): id is string => Boolean(id && Types.ObjectId.isValid(id)));
    const convIds = [...new Set(page.map((d) => d.conversationId))];
    const [files, convs] = await Promise.all([
      fileIds.length ? this.files.find({ orgId, _id: { $in: fileIds } }, { size: 1, mime: 1 }).lean() : [],
      convIds.length ? this.conversations.find({ orgId, _id: { $in: convIds } }, { name: 1, type: 1 }).lean() : [],
    ]);
    const fileById = new Map(files.map((f) => [String(f._id), f]));
    const convById = new Map(convs.map((c) => [String(c._id), c]));
    const items: RecordingDto[] = page.map((d) => {
      const f = d.recording?.fileId ? fileById.get(d.recording.fileId) : undefined;
      const conv = convById.get(d.conversationId);
      const started = d.answeredAt ?? d.startedAt;
      const fallback = d.endedAt ? Math.round((+new Date(d.endedAt) - +new Date(started)) / 1000) : 0;
      return {
        callId: String(d._id),
        conversationId: d.conversationId,
        conversationType: d.conversationType as RecordingDto['conversationType'],
        conversationName: conv?.type === 'direct' ? null : (conv?.name ?? null),
        mode: d.mode as RecordingDto['mode'],
        video: Boolean(d.video),
        startedBy: d.startedBy,
        participantIds: [...new Set((d.participants ?? []).map((p) => p.userId as string))],
        startedAt: iso(d.startedAt)!,
        endedAt: iso(d.endedAt),
        durationSec: Math.max(0, d.recording?.durationSec ?? fallback),
        status: d.recording!.status as RecordingDto['status'],
        size: f?.size ?? d.recording?.size ?? null,
        mime: f?.mime ?? null,
      };
    });
    return { items, nextBefore: docs.length > q.limit ? iso(page[page.length - 1]!.startedAt) : null };
  }

  /** The ready recording file of a call, or 404. */
  async file(orgId: string, callId: string) {
    const call = await this.calls.findOne({ _id: callId, orgId }).lean();
    const fileId = call?.recording?.status === 'ready' ? call.recording.fileId : null;
    if (!fileId || !Types.ObjectId.isValid(fileId)) throw new NotFoundException('Recording not found');
    const f = await this.files.findOne({ _id: fileId, orgId, purpose: 'recording' }).lean();
    if (!f) throw new NotFoundException('Recording not found');
    return f;
  }

  async audit(orgId: string, callId: string, actorId: string, actorKind: RecordingActorKind, action: RecordingAction) {
    if (action === 'play') {
      const fresh = await this.redis.set(`recaudit:${actorId}:${callId}`, '1', 'EX', PLAY_AUDIT_WINDOW_S, 'NX');
      if (!fresh) return;
    }
    await this.access.create({ orgId, callId, actorId, actorKind, action, at: new Date() });
  }

  async accessLog(orgId: string, callId?: string): Promise<RecordingAccessDto[]> {
    const rows = await this.access
      .find({ orgId, ...(callId ? { callId } : {}) })
      .sort({ at: -1 })
      .limit(500)
      .lean();
    const users = await this.authDb.findUsers([...new Set(rows.map((r) => r.actorId))]);
    const names = new Map(users.map((u) => [u.id, u.name]));
    return rows.map((r) => ({
      callId: r.callId,
      actorId: r.actorId,
      actorName: names.get(r.actorId) ?? '',
      actorKind: r.actorKind as RecordingAccessDto['actorKind'],
      action: r.action as RecordingAccessDto['action'],
      at: iso(r.at)!,
    }));
  }

  /** Deletes the recording file (S3 + FileDoc). The call stays in history as 'expired'. */
  async remove(orgId: string, callId: string, actorId: string | null, actorKind: RecordingActorKind | null): Promise<void> {
    const call = await this.calls.findOne({ _id: callId, orgId, recording: { $ne: null } }).lean();
    if (!call?.recording || call.recording.status === 'expired') throw new NotFoundException('Recording not found');
    const key = call.recording.key;
    if (key) await this.storage.delete(key).catch((err: Error) => this.logger.warn(`delete ${key}: ${err.message}`));
    if (call.recording.fileId && Types.ObjectId.isValid(call.recording.fileId)) {
      await this.files.deleteOne({ _id: call.recording.fileId, orgId, purpose: 'recording' });
    }
    await this.calls.updateOne({ _id: callId, orgId }, { $set: { 'recording.status': 'expired', 'recording.fileId': null } });
    if (actorId && actorKind) await this.audit(orgId, callId, actorId, actorKind, 'delete');
  }

  /** Retention: recordings older than `days` (maintenance job). Returns how many were deleted. */
  async expireOlderThan(orgId: string, days: number): Promise<number> {
    const before = new Date(Date.now() - days * 24 * 3600 * 1000);
    const old = await this.calls
      .find({ orgId, startedAt: { $lt: before }, 'recording.status': { $in: ['ready', 'failed'] } }, { _id: 1 })
      .limit(1000)
      .lean();
    for (const c of old) await this.remove(orgId, String(c._id), null, null);
    return old.length;
  }

  /** Worker: egress finished uploading; register the file (idempotent). Nothing is posted. */
  async finalize(job: FinalizeRecordingJob): Promise<void> {
    const call = await this.calls.findOne({ _id: job.callId, orgId: job.orgId }).lean();
    if (!call?.recording || call.recording.fileId || call.recording.status === 'expired') return;
    const size = (await this.storage.size(job.key)) ?? 0;
    if (size === 0) throw new Error(`recording ${job.key} is not in storage yet`); // retried with backoff
    const id = new Types.ObjectId();
    const day = new Date(call.startedAt).toISOString().slice(0, 10);
    await this.files.create({
      _id: id,
      orgId: job.orgId,
      uploaderId: call.startedBy,
      key: job.key,
      name: `call-${day}-${job.callId.slice(0, 8)}.mp4`,
      mime: 'video/mp4',
      ext: 'mp4',
      size,
      purpose: 'recording',
      conversationIds: [],
    });
    const r = await this.calls.updateOne(
      { _id: job.callId, orgId: job.orgId, 'recording.fileId': null },
      {
        $set: {
          'recording.fileId': String(id),
          'recording.status': 'ready',
          'recording.endedAt': new Date(),
          'recording.size': size,
          'recording.durationSec': job.durationSec,
          'recording.egressId': job.egressId,
        },
      },
    );
    if (r.modifiedCount === 0) {
      await this.files.deleteOne({ _id: id }); // another worker won
      return;
    }
    await this.messages.markCallRecorded(job.orgId, job.callId, true);
  }

  /** Org deleted: drop its call history and audit (files are purged with the org's files). */
  async purgeOrg(orgId: string): Promise<void> {
    // Objects without a FileDoc (failed/unfinished recordings) are not covered by the files purge.
    for await (const c of this.calls.find({ orgId, 'recording.key': { $ne: null }, 'recording.fileId': null }, { recording: 1 }).lean().cursor()) {
      if (c.recording?.key) await this.storage.delete(c.recording.key).catch(() => undefined);
    }
    await Promise.all([this.calls.deleteMany({ orgId }), this.access.deleteMany({ orgId })]);
  }
}
