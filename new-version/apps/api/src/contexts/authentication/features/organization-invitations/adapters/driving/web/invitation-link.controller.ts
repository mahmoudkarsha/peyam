import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
} from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import { AllowWhenSuspended, Public } from "@/shared/authentication/marks.js";
import { AnyUser } from "@/shared/authorization/authorization.guard.js";
import { HeaderLocale } from "@/shared/http/request-values.js";
import type { Locale } from "@/shared/languages/locale.js";
import {
  InvitationLinkService,
  type JoinedOrganization,
} from "../../../application/invitation-link.service.js";
import {
  InvitationTokenRequest,
  InvitedSignUpRequest,
} from "./organization-invitation.requests.js";
import {
  type InspectedInvitationResponse,
  toInspected,
} from "./organization-invitation.response.js";

/** What the holder of a link does with it. The token is in the body, because addresses are logged. */
@Controller("v1/organization-invitations")
export class InvitationLinkController {
  constructor(private readonly links: InvitationLinkService) {}

  @Public()
  @Post("inspect")
  @HttpCode(HttpStatus.OK)
  async inspect(
    @Body() { token }: InvitationTokenRequest,
  ): Promise<InspectedInvitationResponse> {
    return toInspected(await this.links.inspect(token));
  }

  /** Also for somebody whose own organization is suspended: they join another one. */
  @AnyUser()
  @AllowWhenSuspended()
  @Post("accept")
  @HttpCode(HttpStatus.OK)
  async accept(
    @CurrentUser() caller: PersonCaller,
    @Body() { token }: InvitationTokenRequest,
  ): Promise<JoinedOrganization> {
    return this.links.accept(caller, token);
  }

  @Public()
  @Post("sign-up")
  @HttpCode(HttpStatus.OK)
  async signUp(
    @Body() { token, name, password, locale }: InvitedSignUpRequest,
    @HeaderLocale() asked: Locale,
    @Ip() address: string,
  ): Promise<JoinedOrganization> {
    return this.links.signUp({
      token,
      name,
      password,
      locale: locale ?? asked,
      address,
    });
  }
}
