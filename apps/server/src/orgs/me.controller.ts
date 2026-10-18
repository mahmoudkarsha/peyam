import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Patch, Post, Put, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request } from 'express';
import { AckRecordingNoticeBody, RecordingNotice, UpdateMyProfileBody } from '@messenger/shared';
import { z } from 'zod';
import type { Auth } from '../auth/auth.factory.js';
import { avatarUrl } from './avatar-url.js';
import { AuthDbService } from '../auth/auth-db.service.js';
import {
  CurrentSession,
  Org,
  type OrgContext,
  type RequestSession,
  UseOrg,
} from '../auth/org-context.js';
import { recordingNoticeFor } from '../calls/call-policy.js';
import { ApiZodBody, ApiZodOk, ZBody, ZodPipe } from '../common/zod.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { FilesService } from '../files/files.service.js';
import { MemberProfilesService } from './member-profiles.service.js';
import { MembersService } from './members.service.js';
import { OrgSettingsService } from './org-settings.service.js';

const SetAvatarBody = z.object({ fileId: z.string().min(1) });

@ApiTags('me')
@Controller('me')
export class MeController {
  constructor(
    private readonly auth: AuthService<Auth>,
    private readonly authDb: AuthDbService,
    private readonly members: MembersService,
    private readonly profiles: MemberProfilesService,
    private readonly orgSettings: OrgSettingsService,
    private readonly convs: ConversationsService,
    private readonly files: FilesService,
  ) {}

  /**
   * Everything the client needs after login: user, memberships (org switcher),
   * the active org with its settings and the caller's permissions in it.
   */
  @Get()
  async me(@CurrentSession() s: RequestSession) {
    const memberships = await this.authDb.listUserMemberships(s.user.id);
    const orgs = await this.authDb.findOrgs(memberships.map((m) => m.organizationId));
    const orgById = new Map(orgs.map((o) => [o.id, o]));
    const activeOrgId = s.session.activeOrganizationId ?? null;
    const activeMember = memberships.find((m) => m.organizationId === activeOrgId) ?? null;

    let active = null;
    if (activeMember && activeOrgId) {
      const settings = await this.orgSettings.get(activeOrgId);
      const profile = await this.members.one(activeOrgId, s.user.id, true);
      const actor = {
        userId: s.user.id,
        orgId: activeOrgId,
        role: activeMember.role,
        isOrgAdmin: ['owner', 'admin'].some((r) => activeMember.role.split(',').includes(r)),
      };
      active = {
        org: orgById.get(activeOrgId) ?? null,
        role: activeMember.role,
        settings,
        profile,
        permissions: {
          isOrgAdmin: actor.isOrgAdmin,
          isOwner: activeMember.role.split(',').includes('owner'),
          canCreateGroups: await this.convs.canCreateGroups(actor),
        },
        /** Non-null until the member acknowledges the current recording setting (POST /me/recording-notice/ack). */
        recordingNotice: recordingNoticeFor(
          settings,
          await this.profiles.recordingNoticeAckAt(activeOrgId, s.user.id),
          activeMember.createdAt ? new Date(activeMember.createdAt) : null,
        ),
      };
    }

    const user = await this.authDb.findUser(s.user.id);
    return {
      user: {
        id: s.user.id,
        name: s.user.name,
        email: s.user.email,
        image: avatarUrl(s.user.id, user?.image ?? null),
        locale: user?.locale ?? 'ku',
        isPlatformAdmin: Boolean(s.user.role?.split(',').includes('admin')),
      },
      sessionId: s.session.id,
      impersonatedBy: (s.session as { impersonatedBy?: string | null }).impersonatedBy ?? null,
      memberships: memberships
        .filter((m) => orgById.has(m.organizationId))
        .map((m) => ({
          orgId: m.organizationId,
          name: orgById.get(m.organizationId)!.name,
          slug: orgById.get(m.organizationId)!.slug,
          role: m.role,
        })),
      active,
    };
  }

  /** Acknowledges the org's recording notice (the `changedAt` the member saw). Returns what is still pending. */
  @Post('recording-notice/ack')
  @HttpCode(200)
  @UseOrg()
  @ApiZodBody(AckRecordingNoticeBody)
  @ApiZodOk(z.object({ recordingNotice: RecordingNotice.nullable() }))
  async ackRecordingNotice(@Org() org: OrgContext, @ZBody(AckRecordingNoticeBody) body: z.infer<typeof AckRecordingNoticeBody>) {
    const at = new Date(body.changedAt);
    if (Number.isNaN(at.getTime())) throw new BadRequestException('Invalid changedAt');
    const current = org.settings.recordCallsChangedAt ? new Date(org.settings.recordCallsChangedAt) : null;
    // Never acknowledge ahead of the current change.
    await this.profiles.ackRecordingNotice(org.orgId, org.userId, current && at > current ? current : at);
    const member = await this.authDb.findMember(org.orgId, org.userId);
    return {
      recordingNotice: recordingNoticeFor(
        org.settings,
        await this.profiles.recordingNoticeAckAt(org.orgId, org.userId),
        member?.createdAt ? new Date(member.createdAt) : null,
      ),
    };
  }

  @Patch('profile')
  @UseOrg()
  @ApiZodBody(UpdateMyProfileBody)
  async updateProfile(
    @Org() org: OrgContext,
    @Req() req: Request,
    @ZBody(UpdateMyProfileBody) body: z.infer<typeof UpdateMyProfileBody>,
  ) {
    if (body.name !== undefined) {
      await this.auth.api.updateUser({ headers: fromNodeHeaders(req.headers), body: { name: body.name } });
    }
    if (body.bio !== undefined) await this.profiles.update(org.orgId, org.userId, { bio: body.bio || null });
    return this.members.one(org.orgId, org.userId, true);
  }

  /** Sets the avatar to an uploaded image (POST /files?purpose=avatar first). */
  @Put('avatar')
  @UseOrg()
  @ApiZodBody(SetAvatarBody)
  async setAvatar(@Org() org: OrgContext, @Req() req: Request, @Body(new ZodPipe(SetAvatarBody)) body: z.infer<typeof SetAvatarBody>) {
    const f = await this.files.findOwnAvatarFile(org, body.fileId);
    await this.auth.api.updateUser({
      headers: fromNodeHeaders(req.headers),
      body: { image: `file:${String(f._id)}` },
    });
    return { image: avatarUrl(org.userId, `file:${String(f._id)}`) };
  }

  @Delete('avatar')
  @HttpCode(204)
  async removeAvatar(@Req() req: Request) {
    await this.auth.api.updateUser({ headers: fromNodeHeaders(req.headers), body: { image: null } });
  }
}
