import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Deletion } from "../domain/deletion.js";
import { DeletionRepository } from "./ports/deletion.repository.js";

/** Notes what has to be removed, in the transaction that deletes it: so there is no deletion without its request. */
@Injectable()
export class DeletionRequests {
  constructor(
    private readonly deletions: DeletionRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async note(organizationId: string, at: Date): Promise<void> {
    const ids = { id: randomUUIDv7(), organizationId };
    await this.uow.runFor(organizationId, async () =>
      this.deletions.add(Deletion.request(ids, at)),
    );
  }
}
