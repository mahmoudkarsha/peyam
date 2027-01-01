import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { FileChecks } from "../../../application/ports/file-checks.js";
import type { StoredFile } from "../../../domain/file.js";
import { COLUMNS, type FileRow, toFile } from "./file.row.js";

/** The columns of `chat.files` that say when a file is checked. */
@Injectable()
export class DbFileChecks extends FileChecks {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async add(id: string, at: Date): Promise<void> {
    await this.uow.query("update chat.files set check_at = $2 where id = $1", [
      id,
      at.toISOString(),
    ]);
  }

  async claim(
    organizationId: string,
    places: number,
    until: Date,
  ): Promise<StoredFile | undefined> {
    // One after the other, or two could both see the last place free.
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`file-checks:${organizationId}`],
    );
    const [row] = await this.uow.query<FileRow>(
      `update chat.files f set checking_until_at = $3, updated_at = now()
       where f.id = (
         select id from chat.files
         where organization_id = $1 and status = 'PENDING' and check_at <= now()
           and (checking_until_at is null or checking_until_at <= now())
           and $2 > (select count(*) from chat.files where organization_id = $1 and status = 'PENDING' and checking_until_at > now())
         order by check_at limit 1 for update)
       returning ${COLUMNS}`,
      [organizationId, places, until.toISOString()],
    );
    return row && toFile(row);
  }

  async postpone(id: string, until: Date): Promise<void> {
    await this.uow.query(
      `update chat.files set check_at = $2, check_attempts = check_attempts + 1, checking_until_at = null, updated_at = now()
       where id = $1 and status = 'PENDING'`,
      [id, until.toISOString()],
    );
  }

  async countWaiting(arrivedBefore: Date): Promise<number> {
    const [row] = await this.uow.query<{ count: number }>(
      "select count(*)::int as count from chat.files where status = 'PENDING' and uploaded_at < $1",
      [arrivedBefore.toISOString()],
    );
    return row?.count ?? 0;
  }
}
