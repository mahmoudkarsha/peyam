import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { isUUID } from "class-validator";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type NewPassword,
  type UnconfirmedAccount,
  UnconfirmedAccounts,
} from "../../../application/ports/unconfirmed-accounts.js";

/** How long a claim holds. The library confirms right after it. */
const CLAIM = "interval '10 minutes'";
const claimOf = (userId: string) => `address-claim:${userId}`;

/** Reads and changes the tables of the login library. */
@Injectable()
export class DbUnconfirmedAccounts extends UnconfirmedAccounts {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async passwordHashOf(userId: string): Promise<string | undefined> {
    if (!isUUID(userId)) return undefined;
    const [row] = await this.uow.query<{ password: string | null }>(
      "select password from accounts where user_id = $1 and provider_id = 'credential'",
      [userId],
    );
    return row?.password ?? undefined;
  }

  async findByEmail(email: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ id: string }>(
      "select id from users where email = $1",
      [email.toLowerCase()],
    );
    return row?.id;
  }

  async lock(userId: string): Promise<UnconfirmedAccount | undefined> {
    const locked = await this.uow.query(
      "select 1 from users where id = $1 and not email_verified for update",
      [userId],
    );
    if (locked.length === 0) return undefined;
    const [row] = await this.uow.query<{
      password: string | null;
      updated_at: Date | string;
    }>(
      "select password, updated_at from accounts where user_id = $1 and provider_id = 'credential'",
      [userId],
    );
    if (row === undefined || row.password === null) return { id: userId };
    return {
      id: userId,
      passwordHash: row.password,
      passwordChangedAt: new Date(row.updated_at),
    };
  }

  async isUnproven(userId: string): Promise<boolean> {
    const rows = await this.uow.query(
      `select 1 from users u where u.id = $1 and (not u.email_verified or u.must_change_password
         or exists (select 1 from authentication.vouched_accounts v where v.user_id = u.id)) for update of u`,
      [userId],
    );
    return rows.length > 0;
  }

  async claim(userId: string): Promise<void> {
    await this.addVerification(claimOf(userId), userId, CLAIM);
  }

  async isClaimed(userId: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from verifications where identifier = $1 and expires_at > now() limit 1",
      [claimOf(userId)],
    );
    return rows.length > 0;
  }

  async replacePassword(
    userId: string,
    { passwordHash, name, at }: NewPassword,
  ): Promise<boolean> {
    const changed = await this.uow.query(
      `update accounts set password = $2, updated_at = $3
       where user_id = $1 and provider_id = 'credential' returning id`,
      [userId, passwordHash, at.toISOString()],
    );
    if (changed.length === 0) return false;
    await this.uow.query(
      "update users set name = $2, updated_at = $3 where id = $1",
      [userId, name, at.toISOString()],
    );
    return true;
  }

  async endSessions(userId: string): Promise<void> {
    await this.uow.query("delete from sessions where user_id = $1", [userId]);
  }

  async removePassword(userId: string): Promise<void> {
    await this.uow.query(
      "update accounts set password = null, updated_at = now() where user_id = $1 and provider_id = 'credential'",
      [userId],
    );
  }

  async removeAccessButPassword(userId: string): Promise<void> {
    await this.endSessions(userId);
    await this.uow.query("delete from two_factors where user_id = $1", [
      userId,
    ]);
    await this.uow.query(
      "update users set two_factor_enabled = false where id = $1",
      [userId],
    );
  }

  /** A temporary password is gone too: the library notices a changed one, but not one that was reset. */
  async confirm(userId: string): Promise<void> {
    await this.uow.query(
      "update users set email_verified = true, must_change_password = false, updated_at = now() where id = $1",
      [userId],
    );
    await this.uow.query(
      "delete from authentication.vouched_accounts where user_id = $1",
      [userId],
    );
  }

  async userOfResetToken(token: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ value: string }>(
      "select value from verifications where identifier = $1 and expires_at > now() limit 1 for update",
      [`reset-password:${token}`],
    );
    return row?.value;
  }

  async addResetToken(userId: string, token: string): Promise<void> {
    // What the library's "reset password" looks for.
    await this.addVerification(
      `reset-password:${token}`,
      userId,
      "interval '1 hour'",
    );
  }

  private async addVerification(
    identifier: string,
    userId: string,
    lifetime: string,
  ): Promise<void> {
    await this.uow.query(
      `insert into verifications (id, identifier, value, expires_at) values ($1, $2, $3, now() + ${lifetime})`,
      [randomUUIDv7(), identifier, userId],
    );
  }
}
