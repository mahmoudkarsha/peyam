import { Injectable, Logger } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";

/** How many IDs are in memory at once. */
export const ORGANIZATIONS_PER_PAGE = 500;

/** For work at fixed times that goes through every organization, one at a time (TENANT-04c). */
@Injectable()
export class EachOrganization {
  private readonly logger = new Logger(EachOrganization.name);

  constructor(private readonly uow: UnitOfWork) {}

  /**
   * Calls `work` for every organization, also the suspended ones, without an open transaction: it opens its own with
   * `runFor`. When it throws, that is logged and the others get their turn. `false` stops the walk.
   *
   * @returns How many failed. They come again with the next run of the schedule.
   */
  async run(
    work: (organizationId: string) => Promise<unknown>,
  ): Promise<{ failed: number }> {
    let failed = 0;
    let after: string | null = null;
    let page: string[];
    do {
      // oxlint-disable-next-line no-await-in-loop
      page = await this.pageAfter(after);
      for (const organizationId of page) {
        try {
          // oxlint-disable-next-line no-await-in-loop
          if ((await work(organizationId)) === false) return { failed };
        } catch (error) {
          failed += 1;
          this.logger.error(
            { err: error, organizationId },
            "work for an organization failed",
          );
        }
      }
      after = page.at(-1) ?? null;
    } while (page.length === ORGANIZATIONS_PER_PAGE);
    return { failed };
  }

  private async pageAfter(after: string | null): Promise<string[]> {
    const rows = await this.uow.run(async () =>
      this.uow.query<{ id: string }>(
        `select id from organizations where $1::uuid is null or id > $1::uuid
         order by id limit ${ORGANIZATIONS_PER_PAGE}`,
        [after],
      ),
    );
    return rows.map(({ id }) => id);
  }
}
