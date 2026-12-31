import { Injectable } from "@nestjs/common";
import {
  AccountDirectory,
  PlatformAccounts,
} from "@/contexts/authentication/index.js";
import {
  OwnerAccounts,
  type OwnerOrder,
} from "../../../application/ports/owner-accounts.js";

/** Asks the area `authentication`. */
@Injectable()
export class DirectoryOwnerAccounts extends OwnerAccounts {
  constructor(
    private readonly directory: AccountDirectory,
    private readonly accounts: PlatformAccounts,
  ) {
    super();
  }

  async hash(password: string): Promise<string> {
    return this.directory.hashPassword(password);
  }

  async make({ passwordHash, ...person }: OwnerOrder): Promise<string> {
    return passwordHash === undefined
      ? this.directory.makeWithoutPassword(person)
      : this.directory.makeAdded({ ...person, passwordHash });
  }

  async tellMade(account: { id: string; email: string }): Promise<void> {
    await this.directory.tellCreated(account);
  }

  async invite(userId: string, organizationName: string): Promise<void> {
    await this.accounts.sendPasswordLink(userId, organizationName);
  }
}
