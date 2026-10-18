import { Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Redis } from 'ioredis';
import type { Model } from 'mongoose';
import { DEFAULT_ORG_SETTINGS, type OrgSettings } from '@messenger/shared';
import { MODELS, type OrgSettingsDoc } from '../db/schemas.js';
import { REDIS } from '../infra/tokens.js';

export interface OrgState extends OrgSettings {
  suspended: boolean;
}

/** Fields stored in Mongo (recordCallsChangedAt is a Date there, an ISO string in OrgState). */
export type OrgStatePatch = Partial<Omit<OrgState, 'recordCallsChangedAt'>> & {
  recordCallsChangedAt?: Date | null;
};

const CACHE_TTL = 30;
const D = DEFAULT_ORG_SETTINGS;

/** Org policies. Read on hot paths, so cached in Redis (shared by all replicas). */
@Injectable()
export class OrgSettingsService {
  constructor(
    @InjectModel(MODELS.OrgSettings) private readonly model: Model<OrgSettingsDoc>,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  private key(orgId: string) {
    return `orgstate:${orgId}`;
  }

  async get(orgId: string): Promise<OrgState> {
    const cached = await this.redis.get(this.key(orgId));
    if (cached) return JSON.parse(cached) as OrgState;
    const doc = await this.model.findOne({ orgId }).lean();
    const state: OrgState = {
      singleDevice: doc?.singleDevice ?? D.singleDevice,
      maxUploadMB: doc?.maxUploadMB ?? D.maxUploadMB,
      allowCalls: doc?.allowCalls ?? D.allowCalls,
      allowVideo: doc?.allowVideo ?? D.allowVideo,
      allowGroupCalls: doc?.allowGroupCalls ?? D.allowGroupCalls,
      allowScreenShare: doc?.allowScreenShare ?? D.allowScreenShare,
      maxCallParticipants: doc?.maxCallParticipants ?? D.maxCallParticipants,
      recordCalls: doc?.recordCalls ?? D.recordCalls,
      recordCallsChangedAt: doc?.recordCallsChangedAt ? new Date(doc.recordCallsChangedAt).toISOString() : null,
      recordingRetentionDays: doc?.recordingRetentionDays ?? D.recordingRetentionDays,
      suspended: doc?.suspended ?? false,
    };
    await this.redis.set(this.key(orgId), JSON.stringify(state), 'EX', CACHE_TTL);
    return state;
  }

  async update(orgId: string, patch: OrgStatePatch): Promise<OrgState> {
    await this.model.updateOne({ orgId }, { $set: patch, $setOnInsert: { orgId } }, { upsert: true });
    await this.redis.del(this.key(orgId));
    return this.get(orgId);
  }

  async ensure(orgId: string, initial: OrgStatePatch = {}): Promise<void> {
    await this.model.updateOne(
      { orgId },
      { $setOnInsert: { orgId, ...initial } },
      { upsert: true },
    );
  }

  /** Orgs that delete recordings after a retention period (daily maintenance job). */
  async listRetention(): Promise<{ orgId: string; days: number }[]> {
    const docs = await this.model
      .find({ recordingRetentionDays: { $ne: null } }, { orgId: 1, recordingRetentionDays: 1 })
      .lean();
    return docs.map((d) => ({ orgId: d.orgId, days: d.recordingRetentionDays as number }));
  }

  async remove(orgId: string): Promise<void> {
    await this.model.deleteOne({ orgId });
    await this.redis.del(this.key(orgId));
  }
}
