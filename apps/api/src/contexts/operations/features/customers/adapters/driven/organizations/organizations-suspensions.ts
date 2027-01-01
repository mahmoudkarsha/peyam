import { Injectable } from "@nestjs/common";
import { OrganizationSuspensions } from "@/contexts/organizations/index.js";
import { Suspensions } from "../../../application/ports/suspensions.js";

/** Asks the area `organizations` for each of them. */
@Injectable()
export class OrganizationsSuspensions extends Suspensions {
  constructor(private readonly suspensions: OrganizationSuspensions) {
    super();
  }

  async since(
    organizationIds: readonly string[],
  ): Promise<ReadonlyMap<string, Date>> {
    const found = new Map<string, Date>();
    for (const id of organizationIds) {
      // One organization is one transaction, so one after the other.
      // oxlint-disable-next-line no-await-in-loop
      const { suspendedAt } = await this.suspensions.get(id);
      if (suspendedAt !== undefined) found.set(id, suspendedAt);
    }
    return found;
  }
}
