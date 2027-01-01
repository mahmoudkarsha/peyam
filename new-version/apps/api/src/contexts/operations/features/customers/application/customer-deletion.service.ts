import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { CustomerClosing, PeopleSessions } from "./ports/customer-closing.js";

/** Deletes a customer, and brings it back while that is possible. */
@Injectable()
export class CustomerDeletionService {
  constructor(
    private readonly customers: CustomerClosing,
    private readonly sessions: PeopleSessions,
    private readonly uow: UnitOfWork,
  ) {}

  /** Everything is closed and everybody is signed out, or nothing is. */
  async delete(id: string, name: string): Promise<void> {
    const { organizationIds } = await this.uow.run(async () => {
      const closed = await this.customers.delete(id, name);
      await this.sessions.endSessionsOf(closed.userIds);
      return closed;
    });
    await this.customers.forgetStandings(organizationIds);
  }

  /** People log in again by themselves. */
  async restore(id: string): Promise<void> {
    await this.customers.forgetStandings(await this.customers.restore(id));
  }
}
