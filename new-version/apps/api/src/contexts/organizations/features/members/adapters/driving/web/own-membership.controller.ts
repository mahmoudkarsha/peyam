import { Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { AllowWhenSuspended } from "@/shared/authentication/marks.js";
import { AnyUser } from "@/shared/authorization/authorization.guard.js";
import { IdParam } from "@/shared/http/request-values.js";
import { MemberService } from "../../../application/member.service.js";

/** What somebody does with their own membership. */
@Controller("v1/organizations/:organizationId")
export class OwnMembershipController {
  constructor(private readonly members: MemberService) {}

  /** Also while it is suspended: nobody is held in it. */
  @AnyUser()
  @AllowWhenSuspended()
  @Post("leave")
  @HttpCode(HttpStatus.NO_CONTENT)
  async leave(
    @CurrentMember() caller: MemberCaller,
    @IdParam("organizationId") id: string,
  ): Promise<void> {
    await this.members.leave(caller, id);
  }
}
