import { Module } from '@nestjs/common';
import { CallsModule } from '../calls/calls.module.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { ChatGateway } from './chat.gateway.js';

@Module({
  imports: [ConversationsModule, CallsModule],
  providers: [ChatGateway],
})
export class RealtimeModule {}
