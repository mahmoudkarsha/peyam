import { Controller, Get, Query } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { PresenceService } from "../../../application/presence.service.js";
import {
  type PresenceResponse,
  toPresenceResponse,
} from "../../../application/presence-message.js";
import { ListPresencesRequest } from "./list-presences.request.js";

/** `/v1/presences` */
@Controller("v1/presences")
export class PresenceController {
  constructor(private readonly presences: PresenceService) {}

  /** Lists who of these members is online. */
  @Needs("memberProfile:read")
  @Get()
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { userId }: ListPresencesRequest,
  ): Promise<{ items: PresenceResponse[] }> {
    const presences = await this.presences.list(caller, userId);
    return { items: presences.map(toPresenceResponse) };
  }
}
