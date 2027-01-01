import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { type Page, pageOf } from "@/shared/http/page.js";
import { IdParam } from "@/shared/http/request-values.js";
import { CallClientMessages } from "../../../../../shared/client-messages.js";
import { CALL_LIMITS } from "../../../application/call-limits.js";
import { CallModeration } from "../../../application/call-moderation.service.js";
import { CallParticipation } from "../../../application/call-participation.service.js";
import { CallReader } from "../../../application/call-reader.service.js";
import { CallStarter } from "../../../application/call-starter.service.js";
import type {
  CallConnection,
  CallView,
} from "../../../application/call-views.js";
import {
  type RelayCredentials,
  RelayCredentialsService,
} from "../../../application/relay-credentials.service.js";
import {
  CallMuteRequest,
  ListCallsRequest,
  NewCallRequest,
} from "./call.requests.js";

/** Calls for apps. What belongs to one connection, such as an offer, goes over the live connection. */
@Controller("v1")
export class CallController {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly reader: CallReader,
    private readonly starter: CallStarter,
    private readonly participation: CallParticipation,
    private readonly moderation: CallModeration,
    private readonly relay: RelayCredentialsService,
    private readonly live: CallClientMessages,
  ) {}

  @Needs("call:read")
  @Get("calls")
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { myState, cursor, limit }: ListCallsRequest,
  ): Promise<Page<CallView>> {
    const found = await this.reader.list(caller, {
      myState,
      after: cursor,
      limit,
    });
    return pageOf(found, limit);
  }

  @Needs("call:create")
  @Post("calls")
  @LocationOf("/v1/calls", "callId")
  @Header("Cache-Control", "no-store")
  async start(
    @CurrentMember() caller: MemberCaller,
    @Body() { conversationId, video }: NewCallRequest,
  ): Promise<CallConnection & Record<string, unknown>> {
    await this.live.take(CALL_LIMITS.start, caller.id);
    return { ...(await this.starter.start(caller, { conversationId, video })) };
  }

  @Needs("call:read")
  @Get("calls/:callId")
  async get(
    @CurrentMember() caller: MemberCaller,
    @IdParam("callId") callId: string,
  ): Promise<CallView> {
    return this.reader.get(caller, callId);
  }

  @Needs("call:create")
  @Post("calls/:callId/join")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async join(
    @CurrentMember() caller: MemberCaller,
    @IdParam("callId") callId: string,
  ): Promise<CallConnection> {
    return this.participation.join(caller, callId);
  }

  @Needs("call:create")
  @Post("calls/:callId/reject")
  @HttpCode(HttpStatus.NO_CONTENT)
  async reject(
    @CurrentMember() caller: MemberCaller,
    @IdParam("callId") callId: string,
  ): Promise<void> {
    await this.live.take(CALL_LIMITS.reject, caller.id);
    await this.participation.reject(caller, callId);
  }

  @Needs("call:create")
  @Post("calls/:callId/mute")
  @HttpCode(HttpStatus.NO_CONTENT)
  async mute(
    @CurrentMember() caller: MemberCaller,
    @IdParam("callId") callId: string,
    @Body() { userId, source }: CallMuteRequest,
  ): Promise<void> {
    await this.moderation.mute(caller, callId, { userId, source });
  }

  @Needs("call:create")
  @Delete("calls/:callId/participants/:userId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentMember() caller: MemberCaller,
    @IdParam("callId") callId: string,
    @IdParam("userId") userId: string,
  ): Promise<void> {
    await this.moderation.remove(caller, callId, userId);
  }

  @Needs("call:create")
  @Post("calls/:callId/end")
  @HttpCode(HttpStatus.NO_CONTENT)
  async end(
    @CurrentMember() caller: MemberCaller,
    @IdParam("callId") callId: string,
  ): Promise<void> {
    await this.moderation.end(caller, callId);
  }

  @Needs("call:create")
  @Get("relay-credentials")
  @Header("Cache-Control", "no-store")
  relayCredentials(@CurrentMember() { id }: MemberCaller): RelayCredentials {
    return this.relay.make(id);
  }
}
