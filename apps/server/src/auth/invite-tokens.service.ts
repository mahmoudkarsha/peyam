import { Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash, randomBytes } from 'node:crypto';
import type { Model } from 'mongoose';
import { ENV, type Env } from '../config/env.js';
import { MODELS } from '../db/schemas.js';

interface InviteTokenDoc {
  tokenHash: string;
  invitationId: string;
  expiresAt: Date;
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * Better Auth invitation ids are Mongo ObjectIds (partly predictable), so invitation
 * links carry a random 256-bit token instead; only its hash is stored.
 */
@Injectable()
export class InviteTokensService {
  constructor(
    @InjectModel(MODELS.InviteToken) private readonly model: Model<InviteTokenDoc>,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async createUrl(invitationId: string, expiresAt: Date): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.model.create({ tokenHash: sha256(token), invitationId, expiresAt });
    return `${this.env.APP_URL}/invite/${token}`;
  }

  async resolve(token: string): Promise<string | null> {
    const doc = await this.model.findOne({ tokenHash: sha256(token) }).lean();
    if (!doc || doc.expiresAt.getTime() < Date.now()) return null;
    return doc.invitationId;
  }

  async revokeForInvitation(invitationId: string): Promise<void> {
    await this.model.deleteMany({ invitationId });
  }
}
