import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import type { Page } from "@/shared/http/page.js";
import {
  AccountBlocked,
  SessionsEnded,
} from "../../../shared/integration-events.js";
import type { Ban } from "../domain/ban.js";
import { AccountMail } from "./ports/account-mail.js";
import {
  type AccountQuery,
  type PlatformAccount,
  PlatformAccountRepository,
  type SuperAdmin,
} from "./ports/platform-account.repository.js";

/**
 * The accounts of everybody, for the area `operations`. That a super admin asks, what they may do and the audit log are for that area. Each
 * call joins the transaction of the caller, so that a change and its entry are saved together.
 */
@Injectable()
export class PlatformAccounts {
  constructor(
    private readonly accounts: PlatformAccountRepository,
    private readonly mail: AccountMail,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  async list(query: AccountQuery): Promise<Page<PlatformAccount>> {
    return this.uow.run(async () => this.accounts.list(query));
  }

  async find(id: string): Promise<PlatformAccount | undefined> {
    return this.uow.run(async () => this.accounts.find(id));
  }

  async count(): Promise<number> {
    return this.uow.run(async () => this.accounts.count());
  }

  /** The people who hear of a change of the platform. */
  async superAdmins(): Promise<readonly SuperAdmin[]> {
    return this.uow.run(async () => this.accounts.superAdmins());
  }

  /**
   * Whether this super admin still counts. All of them are held until the transaction ends: of two who ban each other at the same moment,
   * only the first gets through.
   */
  async holdSuperAdmin(id: string): Promise<boolean> {
    return this.uow.run(async () =>
      (await this.accounts.holdSuperAdmins()).includes(id),
    );
  }

  /** They are out everywhere: sessions and open pages. Say `endSessions` again after the transaction. */
  async ban(id: string, ban: Ban): Promise<void> {
    await this.uow.run(async () => {
      await this.accounts.ban(id, ban);
      await this.accounts.endSessions(id);
      await this.events.publishReliably([
        new AccountBlocked(id, new Date().toISOString()),
      ]);
    });
  }

  /** They can log in again. What the ban ended stays ended. */
  async unban(id: string): Promise<void> {
    await this.uow.run(async () => this.accounts.unban(id));
  }

  /** Signs them out everywhere. Also once more after a ban: a login that ran at the same moment can have made a session after it looked. */
  async endSessions(id: string): Promise<void> {
    await this.uow.run(async () => {
      await this.accounts.endSessions(id);
      await this.events.publishReliably([
        new SessionsEnded(
          [id],
          "SIGNED_OUT_BY_ADMIN",
          new Date().toISOString(),
        ),
      ]);
    });
  }

  /** Emails the owner of this organization a link with which they choose their first password. The earlier ones end. */
  async sendPasswordLink(id: string, organizationName: string): Promise<void> {
    await this.uow.run(async () => {
      await this.accounts.endPasswordLinks(id);
      await this.mail.accountMade(id, organizationName);
    });
  }
}
