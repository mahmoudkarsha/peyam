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

const CACHE_TTL = 30;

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
      singleDevice: doc?.singleDevice ?? DEFAULT_ORG_SETTINGS.singleDevice,
      maxUploadMB: doc?.maxUploadMB ?? DEFAULT_ORG_SETTINGS.maxUploadMB,
      allowCalls: doc?.allowCalls ?? DEFAULT_ORG_SETTINGS.allowCalls,
      allowVideo: doc?.allowVideo ?? DEFAULT_ORG_SETTINGS.allowVideo,
      suspended: doc?.suspended ?? false,
    };
    await this.redis.set(this.key(orgId), JSON.stringify(state), 'EX', CACHE_TTL);
    return state;
  }

  async update(orgId: string, patch: Partial<OrgState>): Promise<OrgState> {
    await this.model.updateOne({ orgId }, { $set: patch, $setOnInsert: { orgId } }, { upsert: true });
    await this.redis.del(this.key(orgId));
    return this.get(orgId);
  }

  async ensure(orgId: string, initial: Partial<OrgState> = {}): Promise<void> {
    await this.model.updateOne(
      { orgId },
      { $setOnInsert: { orgId, ...initial } },
      { upsert: true },
    );
  }

  async remove(orgId: string): Promise<void> {
    await this.model.deleteOne({ orgId });
    await this.redis.del(this.key(orgId));
  }
}
