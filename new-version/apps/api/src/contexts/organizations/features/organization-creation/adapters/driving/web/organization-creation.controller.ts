import { Body, Controller, Post } from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import { AnyUser } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { IdempotencyKey } from "@/shared/http/request-values.js";
import { OrganizationCreation } from "../../../application/organization-creation.js";
import { CreateOrganizationRequest } from "./create-organization.request.js";

/** An organization, as the contract describes it. */
interface OrganizationResponse {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

/** `/v1/organizations`. Also for somebody who has no organization yet, so the use case checks the permission. */
@Controller("v1/organizations")
export class OrganizationCreationController {
  constructor(private readonly creation: OrganizationCreation) {}

  @AnyUser()
  @Post()
  @LocationOf("/v1/organizations")
  async create(
    @CurrentUser() caller: PersonCaller,
    @Body() body: CreateOrganizationRequest,
    @IdempotencyKey() idempotencyKey: string | undefined,
  ): Promise<OrganizationResponse> {
    const { id, name, slug, createdAt } = await this.creation.create(
      caller,
      body,
      idempotencyKey,
    );
    return { id, name, slug, createdAt: createdAt.toISOString() };
  }
}
