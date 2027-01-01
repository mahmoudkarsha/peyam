import { Controller, Get } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import {
  type Overview,
  OverviewService,
} from "../../../application/overview.service.js";

/** The numbers of the active organization. */
@Controller("v1/organization-overview")
export class OverviewController {
  constructor(private readonly overview: OverviewService) {}

  @Needs("organizationOverview:read")
  @Get()
  async get(
    @CurrentMember() { organizationId }: MemberCaller,
  ): Promise<Overview> {
    return this.overview.of(organizationId);
  }
}
