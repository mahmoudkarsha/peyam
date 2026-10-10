import { Body, Controller, Delete, Get, HttpCode, Inject, Module, Post } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import type { Model } from 'mongoose';
import { PushSubscriptionBody } from '@messenger/shared';
import { z } from 'zod';
import { CurrentSession, type RequestSession } from '../auth/org-context.js';
import { ApiZodBody, ZBody, ZodPipe } from '../common/zod.js';
import { ENV, type Env } from '../config/env.js';
import { MODELS, type PushSubscriptionDoc } from '../db/schemas.js';

const UnsubscribeBody = z.object({ endpoint: z.string().url() });

@ApiTags('push')
@Controller('push')
class PushController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @InjectModel(MODELS.PushSubscription) private readonly subs: Model<PushSubscriptionDoc>,
  ) {}

  @Get('config')
  config() {
    return { webPush: { enabled: Boolean(this.env.VAPID_PUBLIC_KEY), publicKey: this.env.VAPID_PUBLIC_KEY || null } };
  }

  /** Registers a Web Push subscription for the signed-in user (one per browser). */
  @Post('subscriptions')
  @HttpCode(204)
  @ApiZodBody(PushSubscriptionBody)
  async subscribe(@CurrentSession() s: RequestSession, @ZBody(PushSubscriptionBody) body: z.infer<typeof PushSubscriptionBody>) {
    await this.subs.updateOne(
      { endpoint: body.endpoint },
      { $set: { userId: s.user.id, p256dh: body.keys.p256dh, auth: body.keys.auth } },
      { upsert: true },
    );
  }

  @Delete('subscriptions')
  @HttpCode(204)
  async unsubscribe(@CurrentSession() s: RequestSession, @Body(new ZodPipe(UnsubscribeBody)) body: z.infer<typeof UnsubscribeBody>) {
    await this.subs.deleteOne({ endpoint: body.endpoint, userId: s.user.id });
  }
}

@Module({ controllers: [PushController] })
export class PushModule {}
