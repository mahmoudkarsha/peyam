import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { CallRecordsService } from './call-records.service.js';
import { CallsService } from './calls.service.js';
import { LiveKitWebhookService } from './livekit/livekit-webhook.service.js';
import { P2pCallsService } from './p2p-calls.service.js';
import { OrgSettingsUpdater } from './recording-settings.service.js';
import { RecordingsService } from './recordings.service.js';
import { SfuCallsService } from './sfu-calls.service.js';
import { SocketDirectory } from './socket-directory.js';

const providers = [
  CallRecordsService,
  P2pCallsService,
  SfuCallsService,
  CallsService,
  LiveKitWebhookService,
  RecordingsService,
  OrgSettingsUpdater,
  SocketDirectory,
];

/** Call services without HTTP controllers (shared by the api and the worker). */
@Module({ imports: [ConversationsModule], providers, exports: providers })
export class CallsCoreModule {}
