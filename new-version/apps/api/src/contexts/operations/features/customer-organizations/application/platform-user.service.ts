import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import type { Page } from "@/shared/http/page.js";
import { ConsoleLog } from "../../../shared/console-log.js";
import { PlatformUserNotFoundError } from "../domain/customer-organization.errors.js";
import { assertMayBan } from "../domain/platform-user.js";
import type { ListQuery } from "./ports/organization-book.js";
import {
  type Ban,
  type PlatformUser,
  PlatformUsers,
} from "./ports/platform-users.js";

/** Listing users, banning them and signing them out. */
@Injectable()
export class PlatformUserService {
  constructor(
    private readonly users: PlatformUsers,
    private readonly log: ConsoleLog,
    private readonly uow: UnitOfWork,
  ) {}

  async list(query: ListQuery): Promise<Page<PlatformUser>> {
    return this.users.list(query);
  }

  /**
   * Signs the user out everywhere, and they can't log in.
   *
   * @throws SelfBanError, PlatformUserNotFoundError
   * @throws ForbiddenError for a super admin who was banned a moment ago.
   */
  async ban(actorId: string, id: string, ban: Ban): Promise<PlatformUser> {
    assertMayBan(actorId, id);
    const banned = await this.uow.run(async () => {
      if (!(await this.users.holdSuperAdmins(actorId)))
        throw new ForbiddenError();
      await this.find(id);
      await this.users.ban(id, ban);
      await this.log.record({
        action: "user.banned",
        target: { type: "user", id },
        metadata: {
          reason: ban.reason,
          expiresAt: ban.expiresAt?.toISOString(),
        },
      });
      return this.find(id);
    });
    // A login that ran at the same moment can have made a session after the first look.
    await this.users.endSessions(id);
    return banned;
  }

  /** @throws PlatformUserNotFoundError */
  async unban(id: string): Promise<PlatformUser> {
    return this.uow.run(async () => {
      await this.find(id);
      await this.users.unban(id);
      await this.log.record({
        action: "user.unbanned",
        target: { type: "user", id },
      });
      return this.find(id);
    });
  }

  /**
   * On all devices. They can log in again.
   *
   * @throws PlatformUserNotFoundError
   */
  async signOut(id: string): Promise<void> {
    await this.uow.run(async () => {
      await this.find(id);
      await this.users.endSessions(id);
      await this.log.record({
        action: "user.signed-out",
        target: { type: "user", id },
      });
    });
  }

  private async find(id: string): Promise<PlatformUser> {
    const user = await this.users.find(id);
    if (user === undefined) throw new PlatformUserNotFoundError();
    return user;
  }
}
