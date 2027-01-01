import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { StorageLedger } from "../../../application/ports/storage-ledger.js";
import type { Stored } from "../../../domain/storage-room.js";

const NOTHING: Stored = { files: 0, recordings: 0 };
const READ = `select file_bytes, recording_bytes from chat.storage_usages where organization_id = $1`;

/** `chat.storage_usages`: one row for each organization that ever stored something. */
@Injectable()
export class DbStorageLedger extends StorageLedger {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async find(organizationId: string): Promise<Stored> {
    return this.read(READ, organizationId);
  }

  async hold(organizationId: string): Promise<Stored> {
    await this.uow.query(
      `insert into chat.storage_usages (id, organization_id) values (gen_random_uuid(), $1) on conflict (organization_id) do nothing`,
      [organizationId],
    );
    return this.read(`${READ} for update`, organizationId);
  }

  async change(
    organizationId: string,
    { files = 0, recordings = 0 }: Partial<Stored>,
  ): Promise<void> {
    await this.uow.query(
      `update chat.storage_usages set file_bytes = file_bytes + $2, recording_bytes = recording_bytes + $3, updated_at = now()
       where organization_id = $1`,
      [organizationId, files, recordings],
    );
  }

  async remove(organizationId: string): Promise<void> {
    await this.uow.query(
      "delete from chat.storage_usages where organization_id = $1",
      [organizationId],
    );
  }

  private async read(sql: string, organizationId: string): Promise<Stored> {
    const [row] = await this.uow.query<{
      file_bytes: string;
      recording_bytes: string;
    }>(sql, [organizationId]);
    if (row === undefined) return NOTHING;
    return {
      files: Number(row.file_bytes),
      recordings: Number(row.recording_bytes),
    };
  }
}
