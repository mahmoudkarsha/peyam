import { Body, Controller, Get, Patch } from "@nestjs/common";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { sentFields } from "../../../../../shared/sent-fields.js";
import { PlatformSettingsService } from "../../../application/platform-settings.service.js";
import { UpdatePlatformSettingsRequest } from "./customer.requests.js";
import { toSettingsResponse } from "./customer.response.js";

/** `/v1/operations/platform-settings`, for super admins. */
@Controller("v1/operations/platform-settings")
export class PlatformSettingsController {
  constructor(private readonly settings: PlatformSettingsService) {}

  @Needs("platformSettings:read")
  @Get()
  async get() {
    return toSettingsResponse(await this.settings.get());
  }

  @Needs("platformSettings:update")
  @Patch()
  async change(@Body() body: UpdatePlatformSettingsRequest) {
    return toSettingsResponse(await this.settings.change(sentFields(body)));
  }
}
