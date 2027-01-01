import { Injectable } from "@nestjs/common";
import { CustomerStorage } from "@/contexts/organizations/index.js";
import { StorageLimits } from "../../../application/ports/storage-limits.js";

/** Asks the subscription of the customer that owns the organization. */
@Injectable()
export class CustomerStorageLimits extends StorageLimits {
  constructor(private readonly storage: CustomerStorage) {
    super();
  }

  async of(organizationId: string): Promise<number | undefined> {
    return this.storage.limitFor(organizationId);
  }

  async note(organizationId: string, usedBytes: number): Promise<void> {
    await this.storage.note(organizationId, usedBytes);
  }
}
