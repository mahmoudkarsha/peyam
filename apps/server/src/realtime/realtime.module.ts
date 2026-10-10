import { Controller, Get, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TurnCredentials } from '@messenger/shared';
import { Org, type OrgContext, UseOrg } from '../auth/org-context.js';
import { CallsService } from '../calls/calls.service.js';
import { ApiZodOk } from '../common/zod.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { ChatGateway } from './chat.gateway.js';

@ApiTags('calls')
@Controller('calls')
@UseOrg()
class CallsController {
  constructor(private readonly calls: CallsService) {}

  /** Short-lived STUN/TURN credentials for WebRTC (coturn REST API). */
  @Get('turn-credentials')
  @ApiZodOk(TurnCredentials)
  turn(@Org() org: OrgContext) {
    return this.calls.turnCredentials(org.userId);
  }

  /** The ringing incoming call (with the caller's SDP offer), or null. */
  @Get('pending')
  pending(@Org() org: OrgContext) {
    return this.calls.pending(org).then((c) => c ?? {});
  }
}

@Module({
  imports: [ConversationsModule],
  controllers: [CallsController],
  providers: [ChatGateway, CallsService],
  exports: [CallsService],
})
export class RealtimeModule {}
