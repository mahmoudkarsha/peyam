import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { MODELS, type MemberProfileDoc } from '../db/schemas.js';

export interface MemberProfileData {
  handle: string | null;
  bio: string | null;
  canCreateGroups: boolean;
  lastSeen: Date | null;
}

/** Per-membership profile data (handle, bio, permissions) owned by Messenger. */
@Injectable()
export class MemberProfilesService {
  constructor(@InjectModel(MODELS.MemberProfile) private readonly model: Model<MemberProfileDoc>) {}

  async get(orgId: string, userId: string): Promise<MemberProfileData> {
    const p = await this.model.findOne({ orgId, userId }).lean();
    return {
      handle: p?.handle ?? null,
      bio: p?.bio ?? null,
      canCreateGroups: p?.canCreateGroups ?? false,
      lastSeen: p?.lastSeen ?? null,
    };
  }

  async getMany(orgId: string, userIds: string[]): Promise<Map<string, MemberProfileData>> {
    const docs = await this.model.find({ orgId, userId: { $in: userIds } }).lean();
    const map = new Map<string, MemberProfileData>();
    for (const p of docs) {
      map.set(p.userId, {
        handle: p.handle ?? null,
        bio: p.bio ?? null,
        canCreateGroups: p.canCreateGroups ?? false,
        lastSeen: p.lastSeen ?? null,
      });
    }
    return map;
  }

  async findByHandle(orgId: string, handle: string): Promise<{ userId: string } | null> {
    const p = await this.model.findOne({ orgId, handleKey: handle.trim().toLowerCase() }).lean();
    return p ? { userId: p.userId } : null;
  }

  async update(
    orgId: string,
    userId: string,
    patch: Partial<{ handle: string | null; bio: string | null; canCreateGroups: boolean }>,
  ): Promise<void> {
    const set: Record<string, unknown> = { ...patch };
    if (patch.handle !== undefined) {
      set.handleKey = patch.handle ? patch.handle.trim().toLowerCase() : null;
    }
    try {
      await this.model.updateOne(
        { orgId, userId },
        { $set: set, $setOnInsert: { orgId, userId } },
        { upsert: true },
      );
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        throw new ConflictException({ message: 'Handle already taken', code: 'HANDLE_TAKEN' });
      }
      throw err;
    }
  }

  /** Gives a new member a unique handle derived from their email (admins can change it). */
  async assignDefaultHandle(orgId: string, userId: string, email: string): Promise<void> {
    const existing = await this.model.findOne({ orgId, userId }).lean();
    if (existing?.handle) return;
    const base =
      email
        .split('@')[0]!
        .toLowerCase()
        .replace(/[^\p{L}\p{N}._-]/gu, '')
        .slice(0, 24) || 'user';
    for (let i = 0; i < 50; i++) {
      const candidate = i === 0 ? base : `${base}${i + 1}`;
      try {
        await this.update(orgId, userId, { handle: candidate });
        return;
      } catch (err) {
        if (!(err instanceof ConflictException)) throw err;
      }
    }
    await this.update(orgId, userId, { handle: `${base}-${userId.slice(-6)}` });
  }

  async recordingNoticeAckAt(orgId: string, userId: string): Promise<Date | null> {
    const p = await this.model.findOne({ orgId, userId }, { recordingNoticeAckAt: 1 }).lean();
    return p?.recordingNoticeAckAt ?? null;
  }

  /** Stores the acknowledged recordCallsChangedAt (monotonic). */
  async ackRecordingNotice(orgId: string, userId: string, changedAt: Date): Promise<void> {
    await this.model.updateOne(
      { orgId, userId },
      { $max: { recordingNoticeAckAt: changedAt }, $setOnInsert: { orgId, userId } },
      { upsert: true },
    );
  }

  async setLastSeen(userId: string, orgIds: string[], at: Date): Promise<void> {
    if (orgIds.length === 0) return;
    await this.model.updateMany({ userId, orgId: { $in: orgIds } }, { $set: { lastSeen: at } });
  }

  async remove(orgId: string, userId: string): Promise<void> {
    await this.model.deleteOne({ orgId, userId });
  }
}
