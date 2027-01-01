import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { mapPage, type Page, pageOf } from "@/shared/http/page.js";
import type { Locale } from "@/shared/languages/locale.js";
import { AccountInvitationRepository } from "../../../application/ports/account-invitation.repository.js";
import { AccountInvitation } from "../../../domain/account-invitation.js";

interface Row {
  id: string;
  email: string;
  locale: Locale;
  invited_by: string | null;
  inviter_name: string | null;
  created_at: Date | string;
  expires_at: Date | string;
  accepted_at: Date | string | null;
  revoked_at: Date | string | null;
}

const SELECT = `select i.id, i.email, i.locale, i.invited_by, u.name as inviter_name, i.created_at, i.expires_at, i.accepted_at, i.revoked_at
  from authentication.account_invitations i left join users u on u.id = i.invited_by`;

/** Neither accepted nor revoked nor expired, at the time of the parameter. */
const usableAt = (time: string) =>
  `accepted_at is null and revoked_at is null and expires_at > ${time}`;

/** The account invitations, and what the login library keeps about accounts. */
@Injectable()
export class DbAccountInvitationRepository extends AccountInvitationRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async lock(email: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`account-invitation:${email}`],
    );
  }

  async find(id: string): Promise<AccountInvitation | undefined> {
    return this.one("where i.id = $1", [id]);
  }

  async findUsableByToken(
    tokenHash: string,
    now: Date,
  ): Promise<AccountInvitation | undefined> {
    return this.one(`where i.token_hash = $1 and ${usableAt("$2")}`, [
      tokenHash,
      now.toISOString(),
    ]);
  }

  async isKeyUsed(idempotencyKey: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from authentication.account_invitations where idempotency_key = $1",
      [idempotencyKey],
    );
    return rows.length > 0;
  }

  async list(limit: number, cursor?: string): Promise<Page<AccountInvitation>> {
    const rows = await this.uow.query<Row>(
      `${SELECT} where $1::uuid is null or i.id < $1::uuid order by i.id desc limit $2`,
      [cursor ?? null, limit + 1],
    );
    return mapPage(pageOf(rows, limit), toInvitation);
  }

  async add(
    { state }: AccountInvitation,
    tokenHash: string,
    idempotencyKey?: string,
  ): Promise<void> {
    await this.uow.query(
      `insert into authentication.account_invitations
         (id, email, locale, token_hash, invited_by, expires_at, idempotency_key, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
      [
        state.id,
        state.email,
        state.locale,
        tokenHash,
        state.invitedBy?.id ?? null,
        state.expiresAt.toISOString(),
        idempotencyKey ?? null,
        state.createdAt.toISOString(),
      ],
    );
  }

  async revoke({ state }: AccountInvitation): Promise<boolean> {
    const rows = await this.uow.query(
      `update authentication.account_invitations set revoked_at = $2, updated_at = $2
       where id = $1 and accepted_at is null and revoked_at is null returning id`,
      [state.id, state.revokedAt?.toISOString()],
    );
    return rows.length > 0;
  }

  async revokeOpenFor(email: string, at: Date): Promise<void> {
    await this.uow.query(
      `update authentication.account_invitations set revoked_at = $2, updated_at = $2
       where email = $1 and ${usableAt("$2")}`,
      [email, at.toISOString()],
    );
  }

  async acceptAllFor(
    email: string,
    userId: string,
    at: Date,
  ): Promise<readonly string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `update authentication.account_invitations set accepted_at = $3, accepted_user_id = $2, updated_at = $3
       where email = $1 and ${usableAt("$3")} returning id`,
      [email, userId, at.toISOString()],
    );
    return rows.map(({ id }) => id);
  }

  async hasAccepted(userId: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from authentication.account_invitations where accepted_user_id = $1",
      [userId],
    );
    return rows.length > 0;
  }

  async deleteEndedBefore(time: Date): Promise<void> {
    // `least` leaves out what is null.
    await this.uow.query(
      `delete from authentication.account_invitations
       where least(accepted_at, revoked_at, expires_at) < $1`,
      [time.toISOString()],
    );
  }

  async accountExists(email: string): Promise<boolean> {
    const rows = await this.uow.query(
      "select 1 from users where lower(email) = $1",
      [email],
    );
    return rows.length > 0;
  }

  async accountName(userId: string): Promise<string> {
    const [row] = await this.uow.query<{ name: string }>(
      "select name from users where id = $1",
      [userId],
    );
    return row?.name ?? "";
  }

  private async one(
    where: string,
    values: readonly unknown[],
  ): Promise<AccountInvitation | undefined> {
    const [row] = await this.uow.query<Row>(`${SELECT} ${where}`, values);
    return row === undefined ? undefined : toInvitation(row);
  }
}

function toInvitation(row: Row): AccountInvitation {
  return AccountInvitation.restore({
    id: row.id,
    email: row.email,
    locale: row.locale,
    ...(row.invited_by === null
      ? {}
      : { invitedBy: { id: row.invited_by, name: row.inviter_name ?? "" } }),
    createdAt: new Date(row.created_at),
    expiresAt: new Date(row.expires_at),
    ...(row.accepted_at === null
      ? {}
      : { acceptedAt: new Date(row.accepted_at) }),
    ...(row.revoked_at === null ? {} : { revokedAt: new Date(row.revoked_at) }),
  });
}
