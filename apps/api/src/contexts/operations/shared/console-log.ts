import { Injectable } from "@nestjs/common";
import { type AuditEntry, AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ConcurrentChangeError } from "@/shared/errors/shared-errors.js";
import { FirstVisit } from "./first-visit.js";

/** Changes and reads of the operations console, with their entries in the audit log. */
@Injectable()
export class ConsoleLog {
  constructor(
    private readonly audit: AuditLog,
    private readonly visits: FirstVisit,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * One change of the platform, in one transaction. Of two super admins who change the same thing at the same moment,
   * one gets through and the other hears it: a removal doesn't look at the version of a row, and an entry would show
   * what was there before the other change.
   *
   * @throws ConcurrentChangeError when somebody else is changing `what`.
   */
  async change<Result>(
    what: string,
    work: () => Promise<Result>,
  ): Promise<Result> {
    return this.uow.run(async () => this.held(what, work));
  }

  /** Writes the entry of a change, inside it. */
  async record(entry: AuditEntry): Promise<void> {
    await this.audit.record(entry);
  }

  /** Writes an entry on its own, after what another system has done. */
  async write(entry: AuditEntry): Promise<void> {
    await this.uow.run(async () => this.audit.record(entry));
  }

  /** An entry for a read, once per person and thing within an hour. */
  async visit(visit: string, entry: AuditEntry): Promise<void> {
    await this.visits.record(visit, async () => this.write(entry));
  }

  private async held<Result>(
    what: string,
    work: () => Promise<Result>,
  ): Promise<Result> {
    const [row] = await this.uow.query<{ taken: boolean }>(
      "select pg_try_advisory_xact_lock(hashtextextended($1, 0)) as taken",
      [`operations:${what}`],
    );
    if (row?.taken !== true) throw new ConcurrentChangeError();
    return work();
  }
}
