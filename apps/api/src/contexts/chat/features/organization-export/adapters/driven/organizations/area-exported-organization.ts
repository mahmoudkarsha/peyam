import { Injectable } from "@nestjs/common";
import {
  MemberDirectory,
  type MemberResponse,
} from "@/contexts/organizations/index.js";
import { ExportedOrganization } from "../../../application/ports/exported-organization.js";

/** Asks the area `organizations`. */
@Injectable()
export class AreaExportedOrganization extends ExportedOrganization {
  constructor(private readonly directory: MemberDirectory) {
    super();
  }

  async nameOf(organizationId: string): Promise<string> {
    return (await this.directory.organizationName(organizationId)) ?? "";
  }

  async members(
    organizationId: string,
    limit: number,
    after?: string,
  ): Promise<MemberResponse[]> {
    return this.directory.describe(organizationId, { after, limit });
  }
}
