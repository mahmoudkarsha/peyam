import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { mapPage, type Page, PageRequest } from "@/shared/http/page.js";
import {
  HeaderLocale,
  IdempotencyKey,
  IdParam,
} from "@/shared/http/request-values.js";
import type { Locale } from "@/shared/languages/locale.js";
import { AccountInvitationService } from "../../../application/account-invitation.service.js";
import { NewAccountInvitationRequest } from "./invitation.requests.js";
import {
  type AccountInvitationResponse,
  toInvitationResponse,
} from "./invitation.response.js";

/** The invitations of super admins, in the operations console. */
@Controller("v1/operations/account-invitations")
export class AccountInvitationController {
  constructor(private readonly invitations: AccountInvitationService) {}

  @Needs("accountInvitation:read")
  @Get()
  async list(
    @Query() { limit, cursor }: PageRequest,
  ): Promise<Page<AccountInvitationResponse>> {
    return mapPage(
      await this.invitations.list(limit, cursor),
      toInvitationResponse,
    );
  }

  @Needs("accountInvitation:create")
  @Post()
  @LocationOf("/v1/operations/account-invitations")
  async create(
    @CurrentUser() { id }: PersonCaller,
    @Body() { email, expiresInDays, locale }: NewAccountInvitationRequest,
    @IdempotencyKey() idempotencyKey: string | undefined,
    @HeaderLocale() asked: Locale,
  ): Promise<AccountInvitationResponse & { link: string }> {
    const { invitation, link } = await this.invitations.invite(
      id,
      { email, expiresInDays, locale: locale ?? asked },
      idempotencyKey,
    );
    return { ...toInvitationResponse(invitation), link };
  }

  @Needs("accountInvitation:delete")
  @Post(":invitationId/revoke")
  @HttpCode(HttpStatus.OK)
  async revoke(
    @IdParam("invitationId") id: string,
  ): Promise<AccountInvitationResponse> {
    return toInvitationResponse(await this.invitations.revoke(id));
  }
}
