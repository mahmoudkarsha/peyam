import { Injectable } from "@nestjs/common";
import { OrganizationPolicies } from "@/contexts/organizations/index.js";
import { UploadRules } from "../../../application/ports/upload-rules.js";

/** Asks the settings of the organization, which know the limit of the server too. */
@Injectable()
export class OrganizationUploadRules extends UploadRules {
  constructor(private readonly policies: OrganizationPolicies) {
    super();
  }

  async largestUpload(organizationId: string): Promise<number> {
    const { maxUploadSizeBytes } = await this.policies.of(organizationId);
    return maxUploadSizeBytes;
  }
}
