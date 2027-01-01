import { Injectable } from "@nestjs/common";
import { OrganizationPolicies } from "@/contexts/organizations/index.js";
import {
  CallPolicies,
  type CallPolicy,
} from "../../../application/ports/call-policies.js";

/** Asks the settings of the organization. */
@Injectable()
export class OrganizationCallPolicies extends CallPolicies {
  constructor(private readonly policies: OrganizationPolicies) {
    super();
  }

  async of(organizationId: string): Promise<CallPolicy> {
    return this.policies.of(organizationId);
  }
}
