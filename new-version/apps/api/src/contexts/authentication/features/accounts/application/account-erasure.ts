import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { AccountRepository } from "./ports/account.repository.js";

/** Erases the accounts of people whose customer is erased. It does the same as the script `delete-account`. */
@Injectable()
export class AccountErasure {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /** Whoever is in an organization by now keeps their account, and so does a super admin. */
  async erase(userIds: readonly string[]): Promise<void> {
    await this.uow.run(async () => {
      for (const id of userIds) {
        // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
        if (!(await this.accounts.erase(id))) continue;
        // oxlint-disable-next-line no-await-in-loop
        await this.audit.record({
          action: "account.deleted",
          target: { type: "user", id },
          actor: { type: "SYSTEM", id: "erase-customers" },
        });
      }
    });
  }
}
