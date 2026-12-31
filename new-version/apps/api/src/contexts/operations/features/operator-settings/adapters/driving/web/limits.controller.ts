import { Body, Controller, Get, Patch } from "@nestjs/common";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { sentFields } from "../../../../../shared/sent-fields.js";
import { LimitsService } from "../../../application/limits.service.js";
import { UpdatePlatformLimitsRequest } from "./operator-settings.requests.js";

/** `/v1/operations/limits`, for super admins. */
@Controller("v1/operations/limits")
export class LimitsController {
  constructor(private readonly limits: LimitsService) {}

  @Needs("platformSettings:read")
  @Get()
  async get() {
    return this.limits.get();
  }

  @Needs("platformSettings:update")
  @Patch()
  async change(@Body() body: UpdatePlatformLimitsRequest) {
    return this.limits.change(sentFields(body));
  }
}
