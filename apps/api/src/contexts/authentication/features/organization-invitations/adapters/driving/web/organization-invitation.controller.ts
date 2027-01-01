import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { mapPage, type Page, PageRequest } from "@/shared/http/page.js";
import {
  HeaderLocale,
  IdempotencyKey,
  IdParam,
} from "@/shared/http/request-values.js";
import type { Locale } from "@/shared/languages/locale.js";
import { OrganizationInvitationService } from "../../../application/organization-invitation.service.js";
import { NewOrganizationInvitationRequest } from "./organization-invitation.requests.js";
import {
  type OrganizationInvitationResponse,
  toInvitationResponse,
} from "./organization-invitation.response.js";

/** `/v1/organization-invitations`: who is invited into the active organization. */
@Controller("v1/organization-invitations")
export class OrganizationInvitationController {
  constructor(private readonly invitations: OrganizationInvitationService) {}

  @Needs("member:read")
  @Get()
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() { limit, cursor }: PageRequest,
  ): Promise<Page<OrganizationInvitationResponse>> {
    return mapPage(
      await this.invitations.list(caller, limit, cursor),
      toInvitationResponse,
    );
  }

  @Needs("invitation:create")
  @Post()
  @LocationOf("/v1/organization-invitations")
  async create(
    @CurrentMember() caller: MemberCaller,
    @Body() { email, role, locale }: NewOrganizationInvitationRequest,
    @IdempotencyKey() idempotencyKey: string | undefined,
    @HeaderLocale() asked: Locale,
  ): Promise<OrganizationInvitationResponse> {
    return toInvitationResponse(
      await this.invitations.invite(
        caller,
        { email, role, locale: locale ?? asked },
        idempotencyKey,
      ),
    );
  }

  @Needs("invitation:create")
  @Post(":invitationId/renew")
  @HttpCode(HttpStatus.OK)
  async renew(
    @CurrentMember() caller: MemberCaller,
    @IdParam("invitationId") id: string,
  ): Promise<OrganizationInvitationResponse> {
    return toInvitationResponse(await this.invitations.renew(caller, id));
  }

  @Needs("invitation:cancel")
  @Post(":invitationId/revoke")
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(
    @CurrentMember() caller: MemberCaller,
    @IdParam("invitationId") id: string,
  ): Promise<void> {
    await this.invitations.revoke(caller, id);
  }
}
