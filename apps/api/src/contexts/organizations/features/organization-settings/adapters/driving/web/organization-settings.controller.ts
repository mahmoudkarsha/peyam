import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
} from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { AnyUser, Needs } from "@/shared/authorization/authorization.guard.js";
import { OrganizationSettingsService } from "../../../application/organization-settings.service.js";
import { RecordingNoticeService } from "../../../application/recording-notice.service.js";
import {
  type OrganizationSettingsResponse,
  toSettingsResponse,
} from "../../../application/settings-response.js";
import type { RecordingNotice } from "../../../domain/recording-notice.js";
import {
  OrganizationSettingsRequest,
  RecordingNoticeConfirmationRequest,
} from "./organization-settings.requests.js";

/** What counts for everybody in the active organization, and what they are told of it. A time is written as ISO 8601. */
@Controller("v1")
export class OrganizationSettingsController {
  constructor(
    private readonly settings: OrganizationSettingsService,
    private readonly notices: RecordingNoticeService,
  ) {}

  @Needs("organizationSettings:read")
  @Get("organization-settings")
  async get(
    @CurrentMember() caller: MemberCaller,
  ): Promise<OrganizationSettingsResponse> {
    return toSettingsResponse(await this.settings.get(caller));
  }

  @Needs("organizationSettings:update")
  @Patch("organization-settings")
  async change(
    @CurrentMember() caller: MemberCaller,
    @Body() changes: OrganizationSettingsRequest,
  ): Promise<OrganizationSettingsResponse> {
    return toSettingsResponse(await this.settings.change(caller, changes));
  }

  @AnyUser()
  @Get("recording-notice")
  async notice(
    @CurrentMember() caller: MemberCaller,
  ): Promise<RecordingNotice> {
    return this.notices.get(caller);
  }

  @AnyUser()
  @Post("recording-notice/confirm")
  @HttpCode(HttpStatus.OK)
  async confirm(
    @CurrentMember() caller: MemberCaller,
    @Body() { changedAt }: RecordingNoticeConfirmationRequest,
  ): Promise<RecordingNotice> {
    return this.notices.confirm(caller, changedAt);
  }
}
