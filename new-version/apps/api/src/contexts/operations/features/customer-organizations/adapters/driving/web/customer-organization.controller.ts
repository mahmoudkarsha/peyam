import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { mapPage } from "@/shared/http/page.js";
import { IdParam } from "@/shared/http/request-values.js";
import { OrganizationMeasures } from "../../../application/organization-measures.js";
import { CustomerOrganizations } from "../../../application/customer-organizations.js";
import {
  OrganizationChangesRequest,
  OrganizationListRequest,
  ReasonRequest,
} from "./organization.requests.js";
import {
  toDetailResponse,
  toSummaryResponse,
  toSuspensionResponse,
} from "./organization.response.js";

/** `/v1/operations/organizations`, for super admins. */
@Controller("v1/operations/organizations")
export class CustomerOrganizationController {
  constructor(
    private readonly organizations: CustomerOrganizations,
    private readonly measures: OrganizationMeasures,
  ) {}

  @Needs("customerOrganization:read")
  @Get()
  async list(@Query() { search, limit, cursor }: OrganizationListRequest) {
    return mapPage(
      await this.organizations.list({ search, limit, cursor }),
      toSummaryResponse,
    );
  }

  @Needs("customerOrganization:read")
  @Get(":organizationId")
  async get(
    @CurrentUser() caller: PersonCaller,
    @IdParam("organizationId") id: string,
  ) {
    return toDetailResponse(await this.organizations.get(caller.id, id));
  }

  @Needs("customerOrganization:update")
  @Patch(":organizationId")
  async rename(
    @IdParam("organizationId") id: string,
    @Body() { name }: OrganizationChangesRequest,
  ) {
    return toSummaryResponse(await this.measures.rename(id, name));
  }

  @Needs("customerOrganization:suspend")
  @Post(":organizationId/suspend")
  @HttpCode(HttpStatus.OK)
  async suspend(
    @IdParam("organizationId") id: string,
    @Body() { reason }: ReasonRequest,
  ) {
    return toSuspensionResponse(id, await this.measures.suspend(id, reason));
  }

  @Needs("customerOrganization:suspend")
  @Post(":organizationId/unsuspend")
  @HttpCode(HttpStatus.OK)
  async lift(@IdParam("organizationId") id: string) {
    return toSuspensionResponse(id, await this.measures.lift(id));
  }
}
