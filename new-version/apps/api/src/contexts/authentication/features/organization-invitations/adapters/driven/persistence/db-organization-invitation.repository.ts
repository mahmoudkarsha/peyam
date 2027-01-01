import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Locale } from "@/shared/languages/locale.js";
import {
  type FoundInvitation,
  type NewInvitation,
  OrganizationInvitationRepository,
} from "../../../application/ports/organization-invitation.repository.js";
import type {
  InvitedRole,
  OrganizationInvitation,
  StoredStatus,
} from "../../../domain/organization-invitation.js";

interface Row {
  id: string;
  email: string;
  role: string;
  locale: Locale;
  status: string;
  inviter_id: string;
  inviter_name: string;
  organization_id: string;
  organization_name: string;
  created_at: Date | string;
  expires_at: Date | string;
}

const SELECT = `select i.id, i.email, i.role, i.locale, i.status, i.inviter_id, u.name as inviter_name, i.organization_id,
    o.name as organization_name, i.created_at, i.expires_at
  from invitations i
  join users u on u.id = i.inviter_id
  join organizations o on o.id = i.organization_id and o.deleted_at is null`;

/** The words of the login library, whose table it is. It has two for one that works no more. */
const STATUSES: Readonly<Record<string, StoredStatus>> = {
  pending: "PENDING",
  accepted: "ACCEPTED",
  rejected: "REVOKED",
  canceled: "REVOKED",
};
const IN_DATABASE: Readonly<Record<StoredStatus, string>> = {
  PENDING: "pending",
  ACCEPTED: "accepted",
  REVOKED: "canceled",
};

/**
 * The table `invitations` of the login. A link is read before the organization is known, so the table has no row-level security, and every
 * statement for one organization names it.
 */
@Injectable()
export class DbOrganizationInvitationRepository extends OrganizationInvitationRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async listOpen(
    organizationId: string,
    limit: number,
    cursor?: string,
  ): Promise<OrganizationInvitation[]> {
    const rows = await this.uow.query<Row>(
      `${SELECT} where i.organization_id = $1 and i.status = 'pending' and ($2::uuid is null or i.id < $2::uuid)
       order by i.id desc limit $3`,
      [organizationId, cursor ?? null, limit],
    );
    return rows.map(toInvitation);
  }

  async findOpen(
    organizationId: string,
    id: string,
  ): Promise<OrganizationInvitation | undefined> {
    const row = await this.one(
      "where i.organization_id = $1 and i.id = $2 and i.status = 'pending'",
      [organizationId, id],
    );
    return row === undefined ? undefined : toInvitation(row);
  }

  async findByToken(tokenHash: string): Promise<FoundInvitation | undefined> {
    const row = await this.one("where i.token_hash = $1", [tokenHash]);
    return row === undefined
      ? undefined
      : {
          invitation: toInvitation(row),
          organization: {
            id: row.organization_id,
            name: row.organization_name,
          },
        };
  }

  async findByKey(
    organizationId: string,
    idempotencyKey: string,
  ): Promise<OrganizationInvitation | undefined> {
    const row = await this.one(
      `where i.organization_id = $1 and i.idempotency_key = $2 and i.created_at > now() - interval '24 hours'`,
      [organizationId, idempotencyKey],
    );
    return row === undefined ? undefined : toInvitation(row);
  }

  async add(organizationId: string, invitation: NewInvitation): Promise<void> {
    const { idempotencyKey } = invitation;
    if (idempotencyKey !== undefined)
      await this.uow.query(
        `update invitations set idempotency_key = null
         where organization_id = $1 and idempotency_key = $2 and created_at <= now() - interval '24 hours'`,
        [organizationId, idempotencyKey],
      );
    await this.uow.query(
      `insert into invitations
         (id, organization_id, email, role, locale, status, inviter_id, token_hash, idempotency_key, created_at, expires_at)
       values ($1, $2, $3, $4, $5, 'pending', $6, $7, $8, $9, $10)`,
      [
        invitation.id,
        organizationId,
        invitation.email,
        invitation.role.toLowerCase(),
        invitation.locale,
        invitation.inviterId,
        invitation.tokenHash,
        idempotencyKey ?? null,
        invitation.createdAt.toISOString(),
        invitation.expiresAt.toISOString(),
      ],
    );
  }

  async renew(
    organizationId: string,
    id: string,
    { tokenHash, expiresAt }: { tokenHash: string; expiresAt: Date },
  ): Promise<void> {
    await this.uow.query(
      `update invitations set token_hash = $3, expires_at = $4, updated_at = now()
       where organization_id = $1 and id = $2`,
      [organizationId, id, tokenHash, expiresAt.toISOString()],
    );
  }

  async setStatus(
    organizationId: string,
    id: string,
    status: StoredStatus,
  ): Promise<void> {
    await this.uow.query(
      "update invitations set status = $3, updated_at = now() where organization_id = $1 and id = $2",
      [organizationId, id, IN_DATABASE[status]],
    );
  }

  async revokeOpenFor(
    organizationId: string,
    email: string,
  ): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `update invitations set status = 'canceled', updated_at = now()
       where organization_id = $1 and lower(email) = $2 and status = 'pending' returning id`,
      [organizationId, email],
    );
    return rows.map(({ id }) => id);
  }

  async deleteEndedBefore(time: Date): Promise<void> {
    // The last change of an answered one is its answer. When it was revoked later than its time, its time counts.
    await this.uow.query(
      `delete from invitations
       where case status when 'pending' then expires_at else least(updated_at, expires_at) end < $1`,
      [time.toISOString()],
    );
  }

  async addressOf(userId: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ email: string }>(
      "select email from users where id = $1",
      [userId],
    );
    return row?.email;
  }

  async hasAccount(email: string): Promise<boolean> {
    // One that nobody confirmed is replaced when they sign up.
    const rows = await this.uow.query(
      "select 1 from users where email = $1 and email_verified",
      [email],
    );
    return rows.length > 0;
  }

  private async one(
    where: string,
    values: readonly unknown[],
  ): Promise<Row | undefined> {
    const [row] = await this.uow.query<Row>(`${SELECT} ${where}`, values);
    return row;
  }
}

function toInvitation(row: Row): OrganizationInvitation {
  return {
    id: row.id,
    email: row.email.toLowerCase(),
    role: row.role.toUpperCase() as InvitedRole,
    locale: row.locale,
    status: STATUSES[row.status] ?? "REVOKED",
    invitedBy: { id: row.inviter_id, name: row.inviter_name },
    createdAt: new Date(row.created_at),
    expiresAt: new Date(row.expires_at),
  };
}
