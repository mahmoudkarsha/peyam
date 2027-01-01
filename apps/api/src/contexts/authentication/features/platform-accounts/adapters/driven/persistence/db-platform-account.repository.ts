import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { mapPage, type Page, pageOf } from "@/shared/http/page.js";
import {
  type AccountQuery,
  type PlatformAccount,
  PlatformAccountRepository,
  type SuperAdmin,
} from "../../../application/ports/platform-account.repository.js";
import { type Ban, isBanned } from "../../../domain/ban.js";

const SELECT = `select id, name, email, email_verified, role, banned, ban_reason, ban_expires_at, two_factor_enabled, created_at
  from users`;

interface Row {
  id: string;
  name: string;
  email: string;
  email_verified: boolean;
  role: string | null;
  banned: boolean | null;
  ban_reason: string | null;
  ban_expires_at: Date | string | null;
  two_factor_enabled: boolean | null;
  created_at: Date | string;
}

/** Reads and changes the tables of the login library. */
@Injectable()
export class DbPlatformAccountRepository extends PlatformAccountRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async list({
    search,
    limit,
    cursor,
  }: AccountQuery): Promise<Page<PlatformAccount>> {
    // `strpos` and not `like`: nothing in what a caller sends is a wildcard. The place of the last entry is looked up, because its time has
    // microseconds, which a cursor with milliseconds would lose.
    const rows = await this.uow.query<Row>(
      `${SELECT} where ($1::text is null or strpos(lower(email), lower($1)) > 0)
         and ($2::uuid is null or (created_at, id) < (select created_at, id from users where id = $2))
       order by created_at desc, id desc limit $3`,
      [search ?? null, cursor ?? null, limit + 1],
    );
    return mapPage(pageOf(rows, limit), toAccount);
  }

  async find(id: string): Promise<PlatformAccount | undefined> {
    const [row] = await this.uow.query<Row>(`${SELECT} where id = $1`, [id]);
    return row === undefined ? undefined : toAccount(row);
  }

  async count(): Promise<number> {
    const [row] = await this.uow.query<{ count: number }>(
      "select count(*)::int as count from users",
    );
    return row?.count ?? 0;
  }

  async superAdmins(): Promise<SuperAdmin[]> {
    return this.uow.query(
      "select id, email, locale from users where role = 'super-admin' order by id",
    );
  }

  async holdSuperAdmins(): Promise<string[]> {
    // In the order of the IDs, so that two who ban each other wait and never deadlock.
    const rows = await this.uow.query<{ id: string }>(
      `select id from users where role = 'super-admin'
         and not (coalesce(banned, false) and coalesce(ban_expires_at > now(), true))
       order by id for no key update`,
    );
    return rows.map(({ id }) => id);
  }

  async ban(id: string, { reason, expiresAt }: Ban): Promise<void> {
    await this.uow.query(
      "update users set banned = true, ban_reason = $2, ban_expires_at = $3, updated_at = now() where id = $1",
      [id, reason ?? null, expiresAt?.toISOString() ?? null],
    );
  }

  async unban(id: string): Promise<void> {
    await this.uow.query(
      "update users set banned = false, ban_reason = null, ban_expires_at = null, updated_at = now() where id = $1",
      [id],
    );
  }

  async endSessions(id: string): Promise<void> {
    await this.uow.query("delete from sessions where user_id = $1", [id]);
  }

  async endSessionsOf(ids: readonly string[]): Promise<void> {
    await this.uow.query(
      "delete from sessions where user_id in (select value::uuid from jsonb_array_elements_text($1::jsonb))",
      [JSON.stringify(ids)],
    );
  }

  async endPasswordLinks(id: string): Promise<void> {
    await this.uow.query(
      "delete from verifications where value = $1 and identifier like 'reset-password:%'",
      [id],
    );
  }
}

function toAccount(row: Row): PlatformAccount {
  const expiresAt =
    row.ban_expires_at === null ? undefined : new Date(row.ban_expires_at);
  const banned = isBanned({ banned: row.banned === true, expiresAt });
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    emailVerified: row.email_verified,
    isSuperAdmin: row.role === "super-admin",
    twoFactorEnabled: row.two_factor_enabled === true,
    banned,
    ...(banned
      ? { banReason: row.ban_reason ?? undefined, banExpiresAt: expiresAt }
      : {}),
    createdAt: new Date(row.created_at),
  };
}
