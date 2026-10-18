import { Controller, Delete, Get, HttpCode, NotFoundException, Param, Query, Req, Res } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { RecordingAccessDto, RecordingsPage, RecordingsQuery } from '@messenger/shared';
import { z } from 'zod';
import { AuthDbService } from '../auth/auth-db.service.js';
import { CurrentSession, Org, type OrgContext, OrgOwnerOnly, PlatformAdmin, type RequestSession } from '../auth/org-context.js';
import { ApiZodOk, ApiZodQuery, ZQuery } from '../common/zod.js';
import { sendStoredFile } from '../files/stream.js';
import { StorageService } from '../infra/storage.service.js';
import { type RecordingActorKind, RecordingsService } from './recordings.service.js';

const AccessLogQuery = z.object({ callId: z.string().min(1).max(64).optional() });

async function stream(
  recordings: RecordingsService,
  storage: StorageService,
  orgId: string,
  callId: string,
  actor: { id: string; kind: RecordingActorKind },
  download: boolean,
  req: Request,
  res: Response,
) {
  const f = await recordings.file(orgId, callId);
  await recordings.audit(orgId, callId, actor.id, actor.kind, download ? 'download' : 'play');
  await sendStoredFile(storage, f, req, res, { cache: 'private, no-store', attachment: download });
}

/** The org owner's Recordings page (/admin). Org admins and members get 403. */
@ApiTags('recordings')
@Controller('org/recordings')
@OrgOwnerOnly()
export class OrgRecordingsController {
  constructor(
    private readonly recordings: RecordingsService,
    private readonly storage: StorageService,
  ) {}

  @Get()
  @ApiZodQuery(RecordingsQuery)
  @ApiZodOk(RecordingsPage)
  list(@Org() org: OrgContext, @ZQuery(RecordingsQuery) q: z.infer<typeof RecordingsQuery>) {
    return this.recordings.list(org.orgId, q);
  }

  /** Who played, downloaded or deleted recordings (owners and the platform admin). */
  @Get('access-log')
  @ApiZodQuery(AccessLogQuery)
  @ApiZodOk(z.array(RecordingAccessDto))
  accessLog(@Org() org: OrgContext, @ZQuery(AccessLogQuery) q: z.infer<typeof AccessLogQuery>) {
    return this.recordings.accessLog(org.orgId, q.callId);
  }

  /** Streams the mp4 (HTTP Range). `?download=1` saves it as an attachment. Audited. */
  @Get(':callId/file')
  @ApiQuery({ name: 'download', required: false, enum: ['1'] })
  file(
    @Org() org: OrgContext,
    @Param('callId') callId: string,
    @Query('download') download: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    return stream(this.recordings, this.storage, org.orgId, callId, { id: org.userId, kind: 'owner' }, download === '1', req, res);
  }

  @Delete(':callId')
  @HttpCode(204)
  remove(@Org() org: OrgContext, @Param('callId') callId: string) {
    return this.recordings.remove(org.orgId, callId, org.userId, 'owner');
  }
}

/**
 * Platform admin access for support and legal requests. The org id comes from the path
 * (the platform admin isn't a member); every query filters by it, and every access is
 * visible to the org owner in the access log.
 */
@ApiTags('platform')
@Controller('platform/orgs/:orgId/recordings')
@PlatformAdmin()
export class PlatformRecordingsController {
  constructor(
    private readonly recordings: RecordingsService,
    private readonly storage: StorageService,
    private readonly authDb: AuthDbService,
  ) {}

  private async org(orgId: string) {
    if (!(await this.authDb.findOrg(orgId))) throw new NotFoundException('Organization not found');
    return orgId;
  }

  @Get()
  @ApiZodQuery(RecordingsQuery)
  @ApiZodOk(RecordingsPage)
  async list(@Param('orgId') orgId: string, @ZQuery(RecordingsQuery) q: z.infer<typeof RecordingsQuery>) {
    return this.recordings.list(await this.org(orgId), q);
  }

  @Get('access-log')
  @ApiZodQuery(AccessLogQuery)
  @ApiZodOk(z.array(RecordingAccessDto))
  async accessLog(@Param('orgId') orgId: string, @ZQuery(AccessLogQuery) q: z.infer<typeof AccessLogQuery>) {
    return this.recordings.accessLog(await this.org(orgId), q.callId);
  }

  @Get(':callId/file')
  @ApiQuery({ name: 'download', required: false, enum: ['1'] })
  async file(
    @CurrentSession() s: RequestSession,
    @Param('orgId') orgId: string,
    @Param('callId') callId: string,
    @Query('download') download: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    await this.org(orgId);
    return stream(this.recordings, this.storage, orgId, callId, { id: s.user.id, kind: 'platform-admin' }, download === '1', req, res);
  }

  @Delete(':callId')
  @HttpCode(204)
  async remove(@CurrentSession() s: RequestSession, @Param('orgId') orgId: string, @Param('callId') callId: string) {
    await this.recordings.remove(await this.org(orgId), callId, s.user.id, 'platform-admin');
  }
}
