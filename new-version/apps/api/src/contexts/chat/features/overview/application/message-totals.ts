import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Activity } from "./ports/activity.js";

/** So many organizations at once: requests need connections to the database too. */
const AT_ONCE = 5;

/**
 * How much is written in many organizations together, for the platform's own overview. Each is counted in a transaction of its own, because
 * nothing in this app can read the messages of two (TENANT-04d). Only the sum leaves this class: never add a number for one of them.
 */
@Injectable()
export class MessageTotals {
  constructor(
    private readonly activity: Activity,
    private readonly uow: UnitOfWork,
  ) {}

  async since(organizationIds: readonly string[], from: Date): Promise<number> {
    let total = 0;
    for (let at = 0; at < organizationIds.length; at += AT_ONCE) {
      // oxlint-disable-next-line no-await-in-loop -- some at once, and not all
      const counted = await Promise.all(
        organizationIds
          .slice(at, at + AT_ONCE)
          .map(async (id) =>
            this.uow.runFor(id, async () => this.activity.messagesSince(from)),
          ),
      );
      total += counted.reduce((sum, count) => sum + count, 0);
    }
    return total;
  }
}
