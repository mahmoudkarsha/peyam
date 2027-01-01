import { Body, Controller, Post } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { HeaderLocale, IdempotencyKey } from "@/shared/http/request-values.js";
import type { Locale } from "@/shared/languages/locale.js";
import { AddedMemberService } from "../../../application/added-member.service.js";
import { NewMemberRequest } from "./added-member.requests.js";
import {
  type AddedMemberResponse,
  toAddedMember,
} from "./added-member.response.js";

/** Adding a member is here and not in the area `organizations`, because it makes an account. */
@Controller("v1/members")
export class AddedMemberController {
  constructor(private readonly added: AddedMemberService) {}

  @Needs("member:create")
  @Post()
  @LocationOf("/v1/members", "userId")
  async create(
    @CurrentMember() caller: MemberCaller,
    @Body() person: NewMemberRequest,
    @IdempotencyKey() idempotencyKey: string | undefined,
    @HeaderLocale() locale: Locale,
  ): Promise<AddedMemberResponse> {
    return toAddedMember(
      await this.added.add(caller, person, { locale, idempotencyKey }),
    );
  }
}
