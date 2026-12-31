import { Controller, Delete, HttpCode, HttpStatus } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { IdParam } from "@/shared/http/request-values.js";
import { DeleteOrganization } from "../../../application/delete-organization.js";

/** `/v1/organizations/{organizationId}`, for the web app. */
@Controller("v1/organizations")
export class OrganizationController {
  constructor(private readonly deletion: DeleteOrganization) {}

  @Needs("organization:delete")
  @Delete(":organizationId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentMember() caller: MemberCaller,
    @IdParam("organizationId") id: string,
  ): Promise<void> {
    await this.deletion.run(caller, id);
  }
}
