import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from '@thallesp/nestjs-better-auth';
import type { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import type { Model } from 'mongoose';
import { CreateOrgBody, OrgSummary, UpdateOrgSettingsBody, rooms } from '@messenger/shared';
import { z } from 'zod';
import type { Auth } from '../auth/auth.factory.js';
import { AuthDbService } from '../auth/auth-db.service.js';
import { PlatformAdmin } from '../auth/org-context.js';
import { ApiZodBody, ApiZodOk, ZBody } from '../common/zod.js';
import { ENV, type Env } from '../config/env.js';
import { MODELS, type MessageDoc } from '../db/schemas.js';
import { QUEUES, REDIS } from '../infra/tokens.js';
import { OrgSettingsUpdater } from '../calls/recording-settings.service.js';
import { MemberProfilesService } from '../orgs/member-profiles.service.js';
import { OrgSettingsService } from '../orgs/org-settings.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';

const UpdateOrgAdminBody = UpdateOrgSettingsBody.extend({
  suspended: z.boolean().optional(),
  name: z.string().trim().min(2).max(80).optional(),
});
type UpdateOrgAdminBody = z.infer<typeof UpdateOrgAdminBody>;

/** System-admin console API. User management uses Better Auth's admin plugin endpoints. */
@ApiTags('platform')
@Controller('platform')
@PlatformAdmin()
export class PlatformController {
  constructor(
    private readonly auth: AuthService<Auth>,
    private readonly authDb: AuthDbService,
    private readonly orgSettings: OrgSettingsService,
    private readonly profiles: MemberProfilesService,
    private readonly realtime: RealtimeService,
    private readonly settingsUpdater: OrgSettingsUpdater,
    @Inject(ENV) private readonly env: Env,
    @Inject(REDIS) private readonly redis: Redis,
    @InjectQueue(QUEUES.maintenance) private readonly maintenance: Queue,
    @InjectModel(MODELS.Message) private readonly messages: Model<MessageDoc>,
  ) {}

  private async summary(orgId: string): Promise<OrgSummary> {
    const org = await this.authDb.findOrg(orgId);
    if (!org) throw new NotFoundException('Organization not found');
    const { suspended, ...settings } = await this.orgSettings.get(orgId);
    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      suspended,
      settings,
      memberCount: await this.authDb.countMembers(orgId),
      createdAt: new Date(org.createdAt).toISOString(),
    };
  }

  @Get('orgs')
  @ApiZodOk(z.array(OrgSummary))
  async list() {
    const orgs = await this.authDb.listOrgs();
    return Promise.all(orgs.map((o) => this.summary(o.id)));
  }

  /**
   * Creates an organization and its owner. A new owner account gets a "set your password"
   * email; an existing user simply gains the org (multi-org).
   */
  @Post('orgs')
  @ApiZodBody(CreateOrgBody)
  @ApiZodOk(OrgSummary)
  async create(@ZBody(CreateOrgBody) body: z.infer<typeof CreateOrgBody>) {
    const email = body.ownerEmail.toLowerCase();
    const ctx = await this.auth.instance.$context;
    let owner = await this.authDb.findUserByEmail(email);
    let isNewUser = false;
    if (!owner) {
      const created = await ctx.internalAdapter.createUser(
        { email, name: body.ownerName, emailVerified: true },
        { method: 'admin' },
      );
      owner = await this.authDb.findUser(created.id);
      isNewUser = true;
    }
    if (!owner) throw new BadRequestException('Could not create owner');

    // Server-side call with userId and no headers = "system action" (allowed even though
    // users cannot create organizations themselves).
    const org = await this.auth.api.createOrganization({
      body: { name: body.name, slug: body.slug, userId: owner.id },
    });
    if (!org) throw new BadRequestException('Could not create organization');
    const orgId = String(org.id);
    await this.orgSettings.ensure(orgId, { maxUploadMB: this.env.DEFAULT_MAX_UPLOAD_MB });
    await this.profiles.assignDefaultHandle(orgId, owner.id, email);

    if (isNewUser) {
      await this.auth.api.requestPasswordReset({
        body: { email, redirectTo: `${this.env.APP_URL}/reset-password` },
      });
    }
    return this.summary(orgId);
  }

  @Get('orgs/:id')
  @ApiZodOk(OrgSummary)
  get(@Param('id') id: string) {
    return this.summary(id);
  }

  @Patch('orgs/:id')
  @ApiZodBody(UpdateOrgAdminBody)
  @ApiZodOk(OrgSummary)
  async update(@Param('id') id: string, @ZBody(UpdateOrgAdminBody) body: z.infer<typeof UpdateOrgAdminBody>) {
    const org = await this.authDb.findOrg(id);
    if (!org) throw new NotFoundException('Organization not found');
    const { name, ...state } = body;
    if (name) {
      const ctx = await this.auth.instance.$context;
      await ctx.adapter.update({ model: 'organization', where: [{ field: 'id', value: id }], update: { name } });
    }
    // The platform admin may also change owner-only settings (recording), for support.
    if (Object.keys(state).length) await this.settingsUpdater.apply(id, state, { kind: 'platform-admin' });
    if (state.suspended) this.realtime.disconnect(rooms.org(id));
    else this.realtime.toOrg(id, 'org:settings', { orgId: id });
    return this.summary(id);
  }

  /** Deletes the org; its data (messages, files, ...) is purged by the worker. */
  @Delete('orgs/:id')
  @HttpCode(204)
  async remove(@Param('id') id: string) {
    const org = await this.authDb.findOrg(id);
    if (!org) throw new NotFoundException('Organization not found');
    await this.orgSettings.update(id, { suspended: true });
    this.realtime.disconnect(rooms.org(id));
    const ctx = await this.auth.instance.$context;
    for (const model of ['invitation', 'member']) {
      await ctx.adapter.deleteMany({ model, where: [{ field: 'organizationId', value: id }] });
    }
    await ctx.adapter.delete({ model: 'organization', where: [{ field: 'id', value: id }] });
    await this.maintenance.add('purge-org', { orgId: id }, { attempts: 5, backoff: { type: 'exponential', delay: 10_000 } });
  }

  @Get('stats')
  async stats() {
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const [orgs, users, online, messages24h] = await Promise.all([
      this.authDb.listOrgs().then((o) => o.length),
      this.authDb.countUsers(),
      this.redis.zcount('presence:online', Date.now(), '+inf'),
      this.messages.countDocuments({ createdAt: { $gte: since } }),
    ]);
    return { orgs, users, online, messages24h };
  }
}
