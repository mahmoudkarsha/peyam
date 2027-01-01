import { Controller, Get, Query } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import type { Page } from "@/shared/http/page.js";
import {
  type PastCallResponse,
  PastCallService,
} from "../../../application/past-call.service.js";
import { ListPastCallsRequest } from "./list-past-calls.request.js";

/** `/v1/past-calls`: only those of the caller's own conversations. */
@Controller("v1")
export class PastCallController {
  constructor(private readonly pastCalls: PastCallService) {}

  @Needs("call:read")
  @Get("past-calls")
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { limit, cursor, missed = false }: ListPastCallsRequest,
  ): Promise<Page<PastCallResponse>> {
    return this.pastCalls.list(caller, { onlyMissed: missed, limit, cursor });
  }
}
