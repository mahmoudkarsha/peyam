import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  FileRepository,
  type Leftovers,
  type Removed,
} from "../../../application/ports/file.repository.js";
import type { StoredFile } from "../../../domain/file.js";
import { COLUMNS, type FileRow, toFile } from "./file.row.js";

/** `chat.files` and `chat.file_pictures`. */
@Injectable()
export class DbFileRepository extends FileRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async find(id: string): Promise<StoredFile | undefined> {
    const [file] = await this.findMany([id]);
    return file;
  }

  async findAndHold(id: string): Promise<StoredFile | undefined> {
    const [row] = await this.uow.query<FileRow>(
      `select ${COLUMNS} from chat.files f where f.id = $1 for update of f`,
      [id],
    );
    return row && toFile(row);
  }

  async hold(ids: readonly string[]): Promise<void> {
    await this.uow.query(
      `select f.id from chat.files f
       where f.id in (select value::uuid from jsonb_array_elements_text($1::jsonb)) order by f.id for update`,
      [JSON.stringify(ids)],
    );
  }

  async findMany(ids: readonly string[]): Promise<StoredFile[]> {
    const rows = await this.uow.query<FileRow>(
      `select ${COLUMNS} from chat.files f
       where f.id in (select value::uuid from jsonb_array_elements_text($1::jsonb))`,
      [JSON.stringify(ids)],
    );
    return rows.map(toFile);
  }

  async findByKey(
    organizationId: string,
    userId: string,
    idempotencyKey: string,
  ): Promise<StoredFile | undefined> {
    const theirs = [organizationId, userId, idempotencyKey];
    const where =
      "organization_id = $1 and uploaded_by = $2 and idempotency_key = $3";
    // An older one gives the key free.
    await this.uow.query(
      `update chat.files set idempotency_key = null where ${where} and created_at <= now() - interval '24 hours'`,
      theirs,
    );
    const [row] = await this.uow.query<FileRow>(
      `select ${COLUMNS} from chat.files f where ${where}`,
      theirs,
    );
    return row && toFile(row);
  }

  async add(file: StoredFile, idempotencyKey?: string): Promise<void> {
    const { state } = file;
    await this.uow.query(
      `insert into chat.files (id, organization_id, uploaded_by, purpose, status, name, content_type, size_bytes, stored_bytes,
         file_key, upload_key, idempotency_key, created_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        state.id,
        state.organizationId,
        state.uploadedBy,
        state.purpose,
        state.status,
        state.name,
        state.contentType,
        state.sizeBytes,
        state.storedBytes,
        state.fileKey ?? null,
        state.uploadKey ?? null,
        idempotencyKey ?? null,
        state.createdAt.toISOString(),
      ],
    );
    if (state.pictures.length > 0) await this.addPictures(file);
  }

  async save({ state }: StoredFile): Promise<void> {
    await this.uow.query(
      `update chat.files set status = $2, content_type = $3, stored_bytes = $4, file_key = $5, upload_key = $6, reject_reason = $7,
         uploaded_at = $8, unused_since_at = $9, checking_until_at = null, updated_at = now() where id = $1`,
      [
        state.id,
        state.status,
        state.contentType,
        state.storedBytes,
        state.fileKey ?? null,
        state.uploadKey ?? null,
        state.rejectReason ?? null,
        state.uploadedAt?.toISOString() ?? null,
        state.unusedSince?.toISOString() ?? null,
      ],
    );
  }

  async saveContent({ state }: StoredFile): Promise<void> {
    await this.uow.query(
      "update chat.files set file_key = $2, updated_at = now() where id = $1",
      [state.id, state.fileKey ?? null],
    );
  }

  async remove(ids: readonly string[]): Promise<Removed> {
    const which =
      "(select value::uuid from jsonb_array_elements_text($1::jsonb))";
    const pictures = await this.uow.query<{ file_key: string }>(
      `delete from chat.file_pictures where file_id in ${which} returning file_key`,
      [JSON.stringify(ids)],
    );
    const files = await this.uow.query<{
      file_key: string | null;
      upload_key: string | null;
      stored_bytes: string;
    }>(
      `delete from chat.files where id in ${which} returning file_key, upload_key, stored_bytes`,
      [JSON.stringify(ids)],
    );
    const keys = files.flatMap((row) => [row.file_key, row.upload_key]);
    return {
      keys: [...pictures.map((row) => row.file_key), ...keys].filter(
        (key) => key !== null,
      ),
      storedBytes: files.reduce(
        (sum, row) => sum + Number(row.stored_bytes),
        0,
      ),
    };
  }

  async countPending(userId: string): Promise<number> {
    const [row] = await this.uow.query<{ count: number }>(
      "select count(*)::int as count from chat.files where uploaded_by = $1 and status = 'PENDING'",
      [userId],
    );
    return row?.count ?? 0;
  }

  /** Somebody who begins to use one of them at this moment is faster, or finds it gone. */
  async leftovers(
    { startedBefore, rejectedBefore, unusedBefore }: Leftovers,
    max: number,
  ): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `select id from chat.files
       where (status = 'PENDING' and uploaded_at is null and created_at < $1)
         or (status = 'REJECTED' and updated_at < $2)
         or (status = 'READY' and unused_since_at < $3)
       order by id limit $4 for update skip locked`,
      [
        startedBefore.toISOString(),
        rejectedBefore.toISOString(),
        unusedBefore.toISOString(),
        max,
      ],
    );
    return rows.map(({ id }) => id);
  }

  async any(organizationId: string, max: number): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      "select id from chat.files where organization_id = $1 limit $2",
      [organizationId, max],
    );
    return rows.map(({ id }) => id);
  }

  async sumOfStored(): Promise<number> {
    const [row] = await this.uow.query<{ sum: string }>(
      "select coalesce(sum(stored_bytes), 0) as sum from chat.files",
    );
    return Number(row?.sum);
  }

  private async addPictures({ state }: StoredFile): Promise<void> {
    const pictures = state.pictures.map(({ size, fileKey, sizeBytes }) => ({
      size,
      file_key: fileKey,
      size_bytes: sizeBytes,
    }));
    await this.uow.query(
      `insert into chat.file_pictures (id, organization_id, file_id, size, file_key, size_bytes)
       select gen_random_uuid(), $1, $2, p.size, p.file_key, p.size_bytes
       from jsonb_to_recordset($3::jsonb) as p (size text, file_key text, size_bytes bigint)`,
      [state.organizationId, state.id, JSON.stringify(pictures)],
    );
  }
}
