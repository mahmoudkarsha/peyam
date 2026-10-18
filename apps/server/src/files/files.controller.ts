import { Controller, Get, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiConsumes, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { FileDto } from '@messenger/shared';
import { Org, type OrgContext, UseOrg } from '../auth/org-context.js';
import { ApiZodOk } from '../common/zod.js';
import { StorageService } from '../infra/storage.service.js';
import { FilesService } from './files.service.js';
import { sendStoredFile } from './stream.js';

@ApiTags('files')
@Controller()
@UseOrg()
export class FilesController {
  constructor(
    private readonly files: FilesService,
    private readonly storage: StorageService,
  ) {}

  /** Multipart upload (field `file`). Content type is verified by magic bytes. */
  @Post('files')
  @ApiConsumes('multipart/form-data')
  @ApiQuery({ name: 'purpose', required: false, enum: ['message', 'avatar', 'conversation-avatar'] })
  @ApiZodOk(FileDto)
  upload(@Org() org: OrgContext, @Req() req: Request, @Query('purpose') purpose?: string) {
    const p = purpose === 'avatar' || purpose === 'conversation-avatar' ? purpose : 'message';
    const maxMB = p === 'message' ? org.settings.maxUploadMB : 5;
    return this.files.upload(org, req, p, maxMB * 1024 * 1024);
  }

  /** Streams a file (supports HTTP Range for audio/video seeking). */
  @Get('files/:id')
  async download(@Org() org: OrgContext, @Param('id') id: string, @Req() req: Request, @Res() res: Response) {
    const f = await this.files.authorize(org, id);
    await this.stream(f, req, res);
  }

  @Get('avatars/:userId')
  async avatar(@Org() org: OrgContext, @Param('userId') userId: string, @Req() req: Request, @Res() res: Response) {
    const f = await this.files.avatarFor(org, userId);
    await this.stream(f, req, res, 'private, max-age=300');
  }

  private stream(f: { key: string; mime: string; name: string }, req: Request, res: Response, cache = 'private, max-age=86400, immutable') {
    return sendStoredFile(this.storage, f, req, res, { cache });
  }
}
