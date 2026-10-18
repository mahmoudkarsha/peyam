import { Module } from '@nestjs/common';
import { CallsCoreModule } from './calls-core.module.js';
import { CallsController } from './calls.controller.js';
import { LiveKitWebhookController } from './livekit/livekit-webhook.controller.js';
import { OrgRecordingsController, PlatformRecordingsController } from './recordings.controller.js';

/** api: calls REST, the LiveKit webhook and the recordings pages. */
@Module({
  imports: [CallsCoreModule],
  controllers: [CallsController, LiveKitWebhookController, OrgRecordingsController, PlatformRecordingsController],
  exports: [CallsCoreModule],
})
export class CallsModule {}
