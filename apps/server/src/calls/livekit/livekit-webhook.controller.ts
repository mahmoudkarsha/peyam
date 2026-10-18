import { Controller, Headers, HttpCode, PayloadTooLargeException, Post, Req } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import type { Request } from 'express';
import { LiveKitWebhookService } from './livekit-webhook.service.js';

const MAX_BODY = 1024 * 1024;

/** The exact bytes LiveKit signed (sha256 in the Authorization JWT). */
async function rawBody(req: Request): Promise<string> {
  const pre = (req as Request & { rawBody?: Buffer }).rawBody;
  if (pre) return pre.toString('utf8');
  // application/webhook+json is not parsed by the JSON body parser: read the stream.
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) throw new PayloadTooLargeException();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** POST /api/calls/livekit/webhook: LiveKit server events (signed with the API key/secret). */
@ApiExcludeController()
@Controller('calls/livekit')
@AllowAnonymous()
export class LiveKitWebhookController {
  constructor(private readonly hooks: LiveKitWebhookService) {}

  @Post('webhook')
  @HttpCode(200)
  async webhook(@Req() req: Request, @Headers('authorization') authorization?: string) {
    return this.hooks.handle(await rawBody(req), authorization);
  }
}
