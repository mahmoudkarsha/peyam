import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import type { Model } from 'mongoose';
import {
  MemberProfile,
  OrgSettings,
  UpdateMemberBody,
  UpdateOrgSettingsBody,
  VerifyContactQuery,
  rooms,
} from '@messenger/shared';
import { z } from 'zod';
import type { Auth } from '../auth/auth.factory.js';
import { AuthDbService } from '../auth/auth-db.service.js';
import { AuthHooks } from '../auth/auth.hooks.js';
import { OrgSettingsUpdater } from '../calls/recording-settings.service.js';
import {
  Org,
  OrgAdminOnly,
  type OrgContext,
  OrgPermission,
  UseOrg,
} from '../auth/org-context.js';
import { ApiZodBody, ApiZodOk, ApiZodQuery, ZBody, ZQuery } from '../common/zod.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { type ConversationDoc, MODELS, type MessageDoc } from '../db/schemas.js';
import { PresenceService } from '../presence/presence.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { MemberProfilesService } from './member-profiles.service.js';
import { MembersService } from './members.service.js';
import { OrgSettingsService } from './org-settings.service.js';

const UpdateMemberAdminBody = UpdateMemberBody.extend({ canCreateGroups: z.boolean().optional() });
type UpdateMemberAdminBody = z.infer<typeof UpdateMemberAdminBody>;
const LookupQuery = z.object({ ids: z.string().min(1).max(25 * 600) });

@ApiTags('members')
@Controller()
export class MembersController {
  constructor(
    private readonly auth: AuthService<Auth>,
    private readonly authDb: AuthDbService,
    private readonly members: MembersService,
    private readonly profiles: MemberProfilesService,
    private readonly orgSettings: OrgSettingsService,
    private readonly presence: PresenceService,
    private readonly realtime: RealtimeService,
    private readonly convs: ConversationsService,
    private readonly hooks: AuthHooks,
    private readonly settingsUpdater: OrgSettingsUpdater,
    @InjectModel(MODELS.Conversation) private readonly conversations: Model<ConversationDoc>,
    @InjectModel(MODELS.Message) private readonly messages: Model<MessageDoc>,
  ) {}

  /** Contacts are local on the client; this verifies a handle exists in the active org. */
  @Get('contacts/verify')
  @UseOrg()
  @ApiZodQuery(VerifyContactQuery)
  @ApiZodOk(MemberProfile)
  verify(@Org() org: OrgContext, @ZQuery(VerifyContactQuery) q: z.infer<typeof VerifyContactQuery>) {
    return this.members.byHandle(org.orgId, q.handle);
  }

  /** Resolve profiles for user ids seen in conversations (comma-separated, max 500). */
  @Get('members/lookup')
  @UseOrg()
  @ApiZodOk(z.array(MemberProfile))
  lookup(@Org() org: OrgContext, @ZQuery(LookupQuery) q: z.infer<typeof LookupQuery>) {
    const ids = q.ids.split(',').filter(Boolean).slice(0, 500);
    return this.members.lookup(org.orgId, ids);
  }

  /** Full member directory with status (admin console). */
  @Get('members')
  @OrgAdminOnly()
  async list(@Org() org: OrgContext) {
    const list = await this.members.list(org.orgId, true);
    const status = await this.presence.status(list.map((m) => m.userId));
    const profiles = await this.profiles.getMany(org.orgId, list.map((m) => m.userId));
    return list.map((m, i) => ({
      ...m,
      online: status[i]?.online ?? false,
      lastSeen: status[i]?.lastSeen ?? profiles.get(m.userId)?.lastSeen?.toISOString() ?? null,
      canCreateGroups: profiles.get(m.userId)?.canCreateGroups ?? false,
    }));
  }

  @Patch('members/:userId')
  @OrgAdminOnly()
  @ApiZodBody(UpdateMemberAdminBody)
  async update(
    @Org() org: OrgContext,
    @Req() req: Request,
    @Param('userId') userId: string,
    @ZBody(UpdateMemberAdminBody) body: z.infer<typeof UpdateMemberAdminBody>,
  ) {
    const member = await this.authDb.findMember(org.orgId, userId);
    if (!member) throw new BadRequestException('Not a member');
    if (body.role !== undefined && body.role !== member.role) {
      // Better Auth enforces who may assign which role (e.g. only owners create owners).
      await this.auth.api.updateMemberRole({
        headers: fromNodeHeaders(req.headers),
        body: { memberId: member.id, role: body.role as 'member', organizationId: org.orgId },
      });
    }
    const patch: { handle?: string | null; canCreateGroups?: boolean } = {};
    if (body.handle !== undefined) patch.handle = body.handle;
    if (body.canCreateGroups !== undefined) patch.canCreateGroups = body.canCreateGroups;
    if (Object.keys(patch).length) await this.profiles.update(org.orgId, userId, patch);
    return this.members.one(org.orgId, userId, true);
  }

  @Delete('members/:userId')
  @OrgAdminOnly()
  @HttpCode(204)
  async remove(@Org() org: OrgContext, @Req() req: Request, @Param('userId') userId: string) {
    if (userId === org.userId) throw new BadRequestException('Use "leave organization" instead');
    const member = await this.authDb.findMember(org.orgId, userId);
    if (!member) throw new BadRequestException('Not a member');
    await this.auth.api.removeMember({
      headers: fromNodeHeaders(req.headers),
      body: { memberIdOrEmail: member.id, organizationId: org.orgId },
    });
    await this.convs.removeUserFromOrg(org.orgId, userId);
    await this.profiles.remove(org.orgId, userId);
    // Their sockets for this org are dropped on every replica; the client reconnects
    // and is told it has no access.
    this.realtime.disconnect(rooms.orgUser(org.orgId, userId));
  }

  @Post('members/:userId/revoke-sessions')
  @OrgAdminOnly()
  async revokeSessions(@Org() org: OrgContext, @Param('userId') userId: string) {
    if (!(await this.authDb.findMember(org.orgId, userId))) throw new BadRequestException('Not a member');
    return { revoked: await this.hooks.revokeOtherSessions(userId, null, 'admin') };
  }

  /** Signs every member except the caller out of every device (replaces legacy "close all"). */
  @Post('org/force-logout-all')
  @OrgAdminOnly()
  async forceLogoutAll(@Org() org: OrgContext) {
    const all = await this.authDb.listMembers(org.orgId);
    let revoked = 0;
    for (const m of all) {
      if (m.userId === org.userId) continue;
      revoked += await this.hooks.revokeOtherSessions(m.userId, null, 'admin');
    }
    return { revoked };
  }

  @Get('org/settings')
  @UseOrg()
  @ApiZodOk(OrgSettings)
  async settings(@Org() org: OrgContext) {
    const { suspended: _, ...settings } = await this.orgSettings.get(org.orgId);
    return settings;
  }

  /**
   * Owners (orgSettings:update) change org policies such as single-device login.
   * recordCalls / recordingRetentionDays are owner-only (OWNER_ONLY) and turning recording on
   * needs Egress (RECORDING_UNAVAILABLE); a recording change alerts every member.
   */
  @Patch('org/settings')
  @OrgPermission({ orgSettings: ['update'] })
  @ApiZodBody(UpdateOrgSettingsBody)
  @ApiZodOk(OrgSettings)
  async updateSettings(@Org() org: OrgContext, @ZBody(UpdateOrgSettingsBody) body: z.infer<typeof UpdateOrgSettingsBody>) {
    const { suspended: _, ...settings } = await this.settingsUpdater.apply(org.orgId, body, { kind: 'member', role: org.role });
    this.realtime.toOrg(org.orgId, 'org:settings', { orgId: org.orgId });
    return settings;
  }

  @Get('org/stats')
  @OrgPermission({ orgStats: ['view'] })
  async stats(@Org() org: OrgContext) {
    const members = await this.authDb.listMembers(org.orgId);
    const since = new Date(Date.now() - 24 * 3600 * 1000);
    const [online, conversations, messages24h] = await Promise.all([
      this.presence.onlineCount(members.map((m) => m.userId)),
      this.conversations.countDocuments({ orgId: org.orgId }),
      this.messages.countDocuments({ orgId: org.orgId, createdAt: { $gte: since } }),
    ]);
    return { members: members.length, online, conversations, messages24h };
  }

  /**
   * Streams the organization's data as NDJSON (one JSON record per line): org, members,
   * conversations and messages. Owners only. Uses cursors, so memory stays flat.
   */
  @Get('org/export')
  @OrgPermission({ orgSettings: ['update'] })
  async export(@Org() org: OrgContext, @Res() res: Response) {
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="messenger-export-${stamp}.ndjson"`);
    const write = (record: unknown) => res.write(JSON.stringify(record) + '\n');
    write({ type: 'org', exportedAt: new Date().toISOString(), org: await this.authDb.findOrg(org.orgId) });
    for (const m of await this.members.list(org.orgId, true)) write({ type: 'member', member: m });
    for await (const c of this.conversations.find({ orgId: org.orgId }).lean().cursor()) {
      write({ type: 'conversation', conversation: c });
    }
    for await (const m of this.messages.find({ orgId: org.orgId }).sort({ conversationId: 1, seq: 1 }).lean().cursor()) {
      write({ type: 'message', message: m });
    }
    res.end();
  }

  /** Leave the active organization (owners must transfer ownership first). */
  @Post('org/leave')
  @UseOrg()
  async leave(@Org() org: OrgContext, @Req() req: Request, @Query('confirm') confirm?: string) {
    if (confirm !== 'yes') throw new BadRequestException('Pass ?confirm=yes');
    await this.auth.api.leaveOrganization({
      headers: fromNodeHeaders(req.headers),
      body: { organizationId: org.orgId },
    });
    await this.convs.removeUserFromOrg(org.orgId, org.userId);
    await this.profiles.remove(org.orgId, org.userId);
    this.realtime.disconnect(rooms.orgUser(org.orgId, org.userId));
    return { ok: true };
  }
}
