import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type Claim,
  DeletionRepository,
} from "../../../application/ports/deletion.repository.js";
import { Deletion } from "../../../domain/deletion.js";

interface Row {
  id: string;
  organization_id: string;
  requested_at: Date | string;
  completed_at: Date | string | null;
  last_error: string | null;
}

/** `organizations.deletions`, over all organizations. */
@Injectable()
export class DbDeletionRepository extends DeletionRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async add({ state }: Deletion): Promise<void> {
    await this.uow.query(
      `insert into organizations.deletions (id, organization_id, requested_at) values ($1, $2, $3)`,
      [state.id, state.organizationId, state.requestedAt.toISOString()],
    );
  }

  async claim(
    now: Date,
    expiresAt: Date,
    except: readonly string[],
  ): Promise<Claim | undefined> {
    const [row] = await this.uow.query<Row>(
      `update organizations.deletions set claim_expires_at = $2, updated_at = now() where id = (
         select d.id from organizations.deletions d
         where d.completed_at is null and (d.claim_expires_at is null or d.claim_expires_at <= $1::timestamptz)
           and d.id not in (select value::uuid from jsonb_array_elements_text($3::jsonb))
         order by d.requested_at, d.id limit 1 for update skip locked
       ) returning *`,
      [now.toISOString(), expiresAt.toISOString(), JSON.stringify(except)],
    );
    return row === undefined
      ? undefined
      : { deletion: toDeletion(row), expiresAt };
  }

  async keep({ deletion, expiresAt }: Claim, until: Date): Promise<boolean> {
    const rows = await this.uow.query(
      `update organizations.deletions set claim_expires_at = $3, updated_at = now()
       where id = $1 and claim_expires_at = $2::timestamptz returning id`,
      [deletion.state.id, expiresAt.toISOString(), until.toISOString()],
    );
    return rows.length > 0;
  }

  async release({ deletion, expiresAt }: Claim): Promise<void> {
    const { id, completedAt, lastError } = deletion.state;
    await this.uow.query(
      `update organizations.deletions
       set completed_at = $3, last_error = $4, claim_expires_at = null, updated_at = now()
       where id = $1 and claim_expires_at = $2::timestamptz`,
      [
        id,
        expiresAt.toISOString(),
        completedAt?.toISOString() ?? null,
        lastError ?? null,
      ],
    );
  }

  async openSince(before: Date, limit: number): Promise<Deletion[]> {
    const rows = await this.uow.query<Row>(
      `select * from organizations.deletions where completed_at is null and requested_at < $1
       order by requested_at limit $2`,
      [before.toISOString(), limit],
    );
    return rows.map(toDeletion);
  }
}

function toDeletion(row: Row): Deletion {
  return Deletion.restore({
    id: row.id,
    organizationId: row.organization_id,
    requestedAt: new Date(row.requested_at),
    completedAt:
      row.completed_at === null ? undefined : new Date(row.completed_at),
    lastError: row.last_error ?? undefined,
  });
}
