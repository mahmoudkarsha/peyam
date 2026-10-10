import { Body, Controller, Delete, Get, HttpCode, Inject, Module, Post } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import type { Model } from 'mongoose';
import { PushSubscriptionBody, RegisterDeviceBody } from '@messenger/shared';
import { z } from 'zod';
import { CurrentSession, type RequestSession } from '../auth/org-context.js';
import { ApiZodBody, ZBody, ZodPipe } from '../common/zod.js';
import { ENV, type Env } from '../config/env.js';
import { type DeviceTokenDoc, MODELS, type PushSubscriptionDoc } from '../db/schemas.js';
import { FcmService } from '../infra/fcm.service.js';

const UnsubscribeBody = z.object({ endpoint: z.string().url() });
const DeleteDeviceBody = z.object({ token: z.string().min(10).max(4096) });

@ApiTags('push')
@Controller('push')
class PushController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @InjectModel(MODELS.PushSubscription) private readonly subs: Model<PushSubscriptionDoc>,
    private readonly fcm: FcmService,
  ) {}

  @Get('config')
  config() {
    return {
      webPush: { enabled: Boolean(this.env.VAPID_PUBLIC_KEY), publicKey: this.env.VAPID_PUBLIC_KEY || null },
      fcm: { enabled: this.fcm.enabled },
    };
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

@ApiTags('push')
@Controller('push/devices')
class DevicesController {
  constructor(@InjectModel(MODELS.DeviceToken) private readonly devices: Model<DeviceTokenDoc>) {}

  /** Registers this phone's FCM token for the signed-in user (mobile apps). */
  @Post()
  @HttpCode(204)
  @ApiZodBody(RegisterDeviceBody)
  async register(@CurrentSession() s: RequestSession, @ZBody(RegisterDeviceBody) body: z.infer<typeof RegisterDeviceBody>) {
    await this.devices.updateOne(
      { token: body.token },
      { $set: { userId: s.user.id, platform: body.platform } },
      { upsert: true },
    );
  }

  /** Unregisters a token (sign-out). */
  @Delete()
  @HttpCode(204)
  async unregister(@CurrentSession() s: RequestSession, @Body(new ZodPipe(DeleteDeviceBody)) body: z.infer<typeof DeleteDeviceBody>) {
    await this.devices.deleteOne({ token: body.token, userId: s.user.id });
  }
}

@Module({ controllers: [PushController, DevicesController] })
export class PushModule {}
