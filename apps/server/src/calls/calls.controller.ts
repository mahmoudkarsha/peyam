import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  ActiveCallDto,
  CALL_PROTOCOL_VERSION,
  CallJoinResponse,
  CallMutePayload,
  CallRemovePayload,
  TurnCredentials,
} from '@messenger/shared';
import { z } from 'zod';
import { Org, type OrgContext, UseOrg } from '../auth/org-context.js';
import { ApiZodBody, ApiZodOk, ZBody } from '../common/zod.js';
import { CallsService } from './calls.service.js';
import { SfuCallsService } from './sfu-calls.service.js';

const MuteBody = CallMutePayload.omit({ callId: true });
const RemoveBody = CallRemovePayload.omit({ callId: true });

/** REST side of calls (mobile apps woken by a push have no socket yet). */
@ApiTags('calls')
@Controller('calls')
@UseOrg()
export class CallsController {
  constructor(
    private readonly calls: CallsService,
    private readonly sfu: SfuCallsService,
  ) {}

  /** Short-lived STUN/TURN credentials for WebRTC (coturn REST API). */
  @Get('turn-credentials')
  @ApiZodOk(TurnCredentials)
  turn(@Org() org: OrgContext) {
    return this.calls.turnCredentials(org.userId);
  }

  /** The ringing incoming P2P call (with the caller's SDP offer), or {}. */
  @Get('pending')
  pending(@Org() org: OrgContext) {
    return this.calls.pending(org).then((c) => c ?? {});
  }

  /** SFU calls running in the caller's conversations (the "Join" banners). */
  @Get('active')
  @ApiZodOk(z.array(ActiveCallDto))
  active(@Org() org: OrgContext) {
    return this.calls.active(org);
  }

  /** Joins an SFU call: returns a LiveKit URL + token (same as the call:join socket event). */
  @Post(':id/join')
  @HttpCode(200)
  @ApiZodOk(CallJoinResponse)
  join(@Org() org: OrgContext, @Param('id') id: string) {
    return this.calls.join(org, { sessionId: org.sessionId, protocol: CALL_PROTOCOL_VERSION }, id);
  }

  /** Moderation: mute someone's mic, camera or screen share (they can unmute again). */
  @Post(':id/mute')
  @HttpCode(204)
  @ApiZodBody(MuteBody)
  async mute(@Org() org: OrgContext, @Param('id') id: string, @ZBody(MuteBody) body: z.infer<typeof MuteBody>) {
    await this.sfu.mute(org, { callId: id, ...body });
  }

  /** Moderation: remove someone from the call (they can't rejoin it for a few minutes). */
  @Post(':id/remove')
  @HttpCode(204)
  @ApiZodBody(RemoveBody)
  async remove(@Org() org: OrgContext, @Param('id') id: string, @ZBody(RemoveBody) body: z.infer<typeof RemoveBody>) {
    await this.sfu.remove(org, id, body.userId);
  }

  /** Moderation: end the call for everyone. */
  @Post(':id/end-all')
  @HttpCode(204)
  async endAll(@Org() org: OrgContext, @Param('id') id: string) {
    await this.sfu.endAll(org, id);
  }
}
