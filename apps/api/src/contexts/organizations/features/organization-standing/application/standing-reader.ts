import { Injectable } from "@nestjs/common";
import type { OrganizationStanding } from "@/shared/authentication/organization-standings.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { StandingCache } from "./ports/standing-cache.js";
import { StandingRepository } from "./ports/standing.repository.js";

/** Answers, at every request, whether an organization is refused: suspended, or deleted by its owner. */
@Injectable()
export class StandingReader {
  constructor(
    private readonly standings: StandingRepository,
    private readonly cache: StandingCache,
    private readonly uow: UnitOfWork,
  ) {}

  async find(organizationId: string): Promise<OrganizationStanding> {
    const remembered = await this.cache.get(organizationId);
    if (remembered !== undefined) return remembered;
    const standing = await this.uow.runFor(organizationId, async () => {
      const found = await this.standings.find(organizationId);
      const deletedAt = await this.standings.deletedAt(organizationId);
      return {
        isSuspended:
          found?.state.suspension !== undefined || deletedAt !== undefined,
      };
    });
    await this.cache.set(organizationId, standing);
    return standing;
  }

  /** After a change, so that the next request sees it. */
  async forget(organizationId: string): Promise<void> {
    await this.cache.forget(organizationId);
  }
}
