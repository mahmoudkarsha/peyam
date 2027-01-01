import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  AccountRepository,
  type GivenAccount,
  type KnownAccount,
} from "../../../application/ports/account.repository.js";

/** Reads and changes the tables of the login library. */
@Injectable()
export class DbAccountRepository extends AccountRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async findByEmail(email: string): Promise<KnownAccount | undefined> {
    const [row] = await this.uow.query<{ id: string; email_verified: boolean }>(
      "select id, email_verified from users where email = $1 for update",
      [email],
    );
    return row === undefined
      ? undefined
      : { id: row.id, isUsable: row.email_verified };
  }

  async add(account: GivenAccount): Promise<boolean> {
    const { id, name, email, locale, passwordHash, vouchedById } = account;
    const made = await this.uow.query(
      `insert into users (id, name, email, email_verified, locale, role, banned, two_factor_enabled, must_change_password)
       values ($1, $2, $3, true, $4, 'user', false, false, $5) on conflict (email) do nothing returning id`,
      [id, name, email, locale, account.mustChangePassword],
    );
    if (made.length === 0) return false;
    // As the login library keeps a password.
    if (passwordHash !== undefined)
      await this.uow.query(
        `insert into accounts (id, user_id, account_id, provider_id, password, updated_at)
       values ($1, $2, $3, 'credential', $4, now())`,
        [randomUUIDv7(), id, id, passwordHash],
      );
    if (vouchedById !== undefined)
      await this.uow.query(
        "insert into authentication.vouched_accounts (id, user_id, vouched_by_id) values ($1, $2, $3)",
        [randomUUIDv7(), id, vouchedById],
      );
    return true;
  }

  async removeUnconfirmed(id: string): Promise<void> {
    await this.uow.query(
      "delete from users where id = $1 and not email_verified",
      [id],
    );
  }
}
