import { Controller, Delete, HttpCode, HttpStatus } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { IdParam } from "@/shared/http/request-values.js";
import { MemberSessionService } from "../../../application/member-session.service.js";

/** Signing other members out. The own logins are at `/v1/me/sessions`. */
@Controller("v1")
export class MemberSessionController {
  constructor(private readonly sessions: MemberSessionService) {}

  @Needs("member:update")
  @Delete("members/:userId/sessions")
  @HttpCode(HttpStatus.NO_CONTENT)
  async endOf(
    @CurrentMember() caller: MemberCaller,
    @IdParam("userId") userId: string,
  ): Promise<void> {
    await this.sessions.endOf(caller, userId);
  }

  @Needs("member:update")
  @Delete("member-sessions")
  @HttpCode(HttpStatus.NO_CONTENT)
  async endAll(@CurrentMember() caller: MemberCaller): Promise<void> {
    await this.sessions.endAll(caller);
  }
}
