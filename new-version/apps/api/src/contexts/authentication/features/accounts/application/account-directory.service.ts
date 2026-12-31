import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { AddressLinks } from "@/shared/authentication/address-proofs.js";
import { type NewAccount, SignUps } from "@/shared/authentication/sign-ups.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Locale } from "@/shared/languages/locale.js";
import { AccountExistsError } from "../../../shared/account-exists.error.js";
import { AccountRepository } from "./ports/account.repository.js";

/** Somebody who gets an account from an organization. */
export interface NewPerson {
  readonly name: string;
  /** In small letters. */
  readonly email: string;
  /** The language of their emails and apps, until they choose another one. */
  readonly locale: Locale;
  /** From {@link AccountDirectory.hashPassword}. */
  readonly passwordHash: string;
  readonly organizationId: string;
}

/** Makes the accounts of people whom somebody else adds to an organization, for other areas. */
@Injectable()
export class AccountDirectory {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly links: AddressLinks,
    private readonly signUps: SignUps,
    private readonly uow: UnitOfWork,
  ) {}

  /** Slow on purpose, so call it before the transaction. */
  async hashPassword(password: string): Promise<string> {
    return this.links.hashPassword(password);
  }

  /**
   * Makes an account for somebody whom an admin adds. The admin knows its password, so they have to choose another one. Inside the caller's
   * transaction, so that nobody gets an account without the membership.
   *
   * @throws AccountExistsError when the address has an account: nobody joins an organization without their own yes.
   */
  async makeAdded(person: NewPerson): Promise<string> {
    return this.make(person, true);
  }

  /**
   * Makes an account without a password for the owner of a new customer, who gets a link by email to choose one (`PlatformAccounts`). Until
   * then nobody gets in. Inside the caller's transaction.
   *
   * @throws AccountExistsError when the address has an account.
   */
  async makeWithoutPassword(
    person: Omit<NewPerson, "passwordHash">,
  ): Promise<string> {
    return this.make(person, false);
  }

  /** After the transaction, for whoever wants to hear of every new account. */
  async tellCreated(account: NewAccount): Promise<void> {
    await this.signUps.tellCreated(account);
  }

  /** An account that nobody confirmed is replaced: a stranger may have chosen its password. */
  private async make(
    {
      name,
      email,
      locale,
      passwordHash,
      organizationId,
    }: Omit<NewPerson, "passwordHash"> & { readonly passwordHash?: string },
    mustChangePassword: boolean,
  ): Promise<string> {
    return this.uow.run(async () => {
      const found = await this.accounts.findByEmail(email);
      if (found?.isUsable === true) throw new AccountExistsError();
      if (found !== undefined) await this.accounts.removeUnconfirmed(found.id);
      const id = randomUUIDv7();
      const isMade = await this.accounts.addVouched({
        id,
        name,
        email,
        locale,
        passwordHash,
        vouchedById: organizationId,
        mustChangePassword,
      });
      // Somebody else made one with the same address at the same moment.
      if (!isMade) throw new AccountExistsError();
      return id;
    });
  }
}
