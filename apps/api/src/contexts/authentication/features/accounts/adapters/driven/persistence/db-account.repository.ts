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

  async erase(id: string): Promise<boolean> {
    const [user] = await this.uow.query<{ email: string }>(
      `select email from users u where id = $1 and role is distinct from 'super-admin'
         and not exists (select 1 from members m where m.user_id = u.id) for update`,
      [id],
    );
    if (user === undefined) return false;
    await this.uow.query(
      "delete from authentication.account_invitations where email = $1 or accepted_user_id = $2",
      [user.email, id],
    );
    await this.uow.query("delete from invitations where lower(email) = $1", [
      user.email,
    ]);
    await this.uow.query("delete from verifications where value = $1", [id]);
    await this.uow.query("delete from users where id = $1", [id]);
    // A restored backup brings the person back: then this list says who has to go again (SEC-PII-05e).
    await this.uow.query(
      `insert into authentication.erasures (id) values ($1)
       on conflict (id) do update set erased_at = now(), updated_at = now()`,
      [id],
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
