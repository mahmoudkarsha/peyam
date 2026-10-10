import { z } from 'zod';
import {
  BadRequestException,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  GoneException,
  NotFoundException,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AllowAnonymous, AuthService } from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import { AcceptInviteNewUserBody, InvitationInfo } from '@messenger/shared';
import type { Auth } from '../auth/auth.factory.js';
import { AuthDbService } from '../auth/auth-db.service.js';
import { InviteTokensService } from '../auth/invite-tokens.service.js';
import { CurrentSession, type RequestSession } from '../auth/org-context.js';
import { RateLimitService } from '../common/rate-limit.service.js';
import { ApiZodBody, ApiZodOk, ZBody } from '../common/zod.js';
import { MemberProfilesService } from './member-profiles.service.js';

/**
 * Invitation links: `${APP_URL}/invite/<token>`. Public sign-up is disabled, so a new
 * user's account is created here, from a valid pending invitation only.
 */
@ApiTags('invitations')
@Controller('invitations')
export class InvitationsController {
  constructor(
    private readonly auth: AuthService<Auth>,
    private readonly authDb: AuthDbService,
    private readonly tokens: InviteTokensService,
    private readonly profiles: MemberProfilesService,
    private readonly rateLimit: RateLimitService,
  ) {}

  private async load(token: string, req: Request) {
    if (!(await this.rateLimit.hit(`invite:${req.ip}`, 30, 60))) {
      throw new BadRequestException('Too many requests');
    }
    const id = await this.tokens.resolve(token);
    const inv = id ? await this.authDb.findInvitation(id) : null;
    if (!inv) throw new NotFoundException({ message: 'Invitation not found', code: 'INVITE_NOT_FOUND' });
    if (inv.status !== 'pending' || new Date(inv.expiresAt).getTime() < Date.now()) {
      throw new GoneException({ message: 'Invitation is no longer valid', code: 'INVITE_INVALID' });
    }
    return inv;
  }

  @Get(':token')
  @AllowAnonymous()
  @ApiZodOk(InvitationInfo)
  async info(@Param('token') token: string, @Req() req: Request): Promise<InvitationInfo> {
    const inv = await this.load(token, req);
    const org = await this.authDb.findOrg(inv.organizationId);
    return {
      id: inv.id,
      email: inv.email,
      orgName: org?.name ?? '',
      role: inv.role,
      status: inv.status,
      expiresAt: new Date(inv.expiresAt).toISOString(),
      userExists: Boolean(await this.authDb.findUserByEmail(inv.email)),
    };
  }

  /** New user: creates the account, signs in (cookie + bearer token) and joins the org. */
  @Post(':token/register')
  @AllowAnonymous()
  @ApiZodBody(AcceptInviteNewUserBody)
  async register(
    @Param('token') token: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @ZBody(AcceptInviteNewUserBody) body: z.infer<typeof AcceptInviteNewUserBody>,
  ) {
    const inv = await this.load(token, req);
    const email = inv.email.toLowerCase();
    if (await this.authDb.findUserByEmail(email)) {
      throw new ConflictException({ message: 'Account exists, sign in to accept', code: 'ACCOUNT_EXISTS' });
    }

    const ctx = await this.auth.instance.$context;
    const user = await ctx.internalAdapter.createUser(
      { email, name: body.name, emailVerified: true },
      { method: 'email-password' },
    );
    await ctx.internalAdapter.createAccount({
      userId: user.id,
      providerId: 'credential',
      accountId: user.id,
      password: await ctx.password.hash(body.password),
    });

    const signIn = await this.auth.api.signInEmail({
      body: { email, password: body.password },
      headers: fromNodeHeaders(req.headers),
      asResponse: true,
    });
    if (!signIn.ok) throw new BadRequestException('Could not sign in');
    const setCookies = signIn.headers.getSetCookie();
    const cookie = setCookies.map((c) => c.split(';')[0]).join('; ');

    await this.auth.api.acceptInvitation({
      body: { invitationId: inv.id },
      headers: new Headers({ cookie, 'user-agent': req.headers['user-agent'] ?? '' }),
    });
    await this.tokens.revokeForInvitation(inv.id);
    await this.profiles.assignDefaultHandle(inv.organizationId, user.id, email);

    res.setHeader('set-cookie', setCookies);
    const bearer = signIn.headers.get('set-auth-token');
    if (bearer) res.setHeader('set-auth-token', bearer);
    return { ok: true, orgId: inv.organizationId, token: bearer };
  }

  /** Existing user (signed in with the invited email) joins the org. */
  @Post(':token/accept')
  async accept(@Param('token') token: string, @Req() req: Request, @CurrentSession() s: RequestSession) {
    const inv = await this.load(token, req);
    if (inv.email.toLowerCase() !== s.user.email.toLowerCase()) {
      throw new ForbiddenException({ message: 'Invitation is for another email', code: 'INVITE_EMAIL_MISMATCH' });
    }
    await this.auth.api.acceptInvitation({
      body: { invitationId: inv.id },
      headers: fromNodeHeaders(req.headers),
    });
    await this.tokens.revokeForInvitation(inv.id);
    await this.profiles.assignDefaultHandle(inv.organizationId, s.user.id, s.user.email);
    return { ok: true, orgId: inv.organizationId };
  }
}
