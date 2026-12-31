import { Injectable } from "@nestjs/common";
import { PlatformAccounts } from "@/contexts/authentication/index.js";
import type { Page } from "@/shared/http/page.js";
import type { ListQuery } from "../../../application/ports/organization-book.js";
import {
  type Ban,
  type PlatformUser,
  PlatformUsers,
} from "../../../application/ports/platform-users.js";

/** Asks the area `authentication`. */
@Injectable()
export class AccountsPlatformUsers extends PlatformUsers {
  constructor(private readonly accounts: PlatformAccounts) {
    super();
  }

  async list(query: ListQuery): Promise<Page<PlatformUser>> {
    return this.accounts.list(query);
  }

  async find(id: string): Promise<PlatformUser | undefined> {
    return this.accounts.find(id);
  }

  async count(): Promise<number> {
    return this.accounts.count();
  }

  async holdSuperAdmins(actorId: string): Promise<boolean> {
    return this.accounts.holdSuperAdmin(actorId);
  }

  async ban(id: string, ban: Ban): Promise<void> {
    await this.accounts.ban(id, ban);
  }

  async unban(id: string): Promise<void> {
    await this.accounts.unban(id);
  }

  async endSessions(id: string): Promise<void> {
    await this.accounts.endSessions(id);
  }
}
