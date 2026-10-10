import { Controller, Get, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiConsumes, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { Readable } from 'node:stream';
import { FileDto } from '@messenger/shared';
import { Org, type OrgContext, UseOrg } from '../auth/org-context.js';
import { ApiZodOk } from '../common/zod.js';
import { FilesService } from './files.service.js';

const INLINE = /^(image|audio|video)\/|^application\/pdf$/;

@ApiTags('files')
@Controller()
@UseOrg()
export class FilesController {
  constructor(private readonly files: FilesService) {}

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

  private async stream(
    f: { key: string; mime: string; name: string; size: number },
    req: Request,
    res: Response,
    cache = 'private, max-age=86400, immutable',
  ) {
    const range = typeof req.headers.range === 'string' ? req.headers.range : undefined;
    const obj = await this.files.open(f.key, range);
    res.status(range && obj.ContentRange ? 206 : 200);
    res.setHeader('Content-Type', f.mime);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', cache);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (obj.ContentLength !== undefined) res.setHeader('Content-Length', String(obj.ContentLength));
    if (obj.ContentRange) res.setHeader('Content-Range', obj.ContentRange);
    const disposition = INLINE.test(f.mime) ? 'inline' : 'attachment';
    res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(f.name)}`);
    (obj.Body as Readable).pipe(res);
  }
}
