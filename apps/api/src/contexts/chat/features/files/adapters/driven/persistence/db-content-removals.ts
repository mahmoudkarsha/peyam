import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ContentRemovals } from "../../../application/ports/content-removals.js";

/** `chat.content_removals`. */
@Injectable()
export class DbContentRemovals extends ContentRemovals {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async add(organizationId: string, keys: readonly string[]): Promise<void> {
    await this.uow.query(
      `insert into chat.content_removals (id, organization_id, file_key)
       select gen_random_uuid(), $1, value from jsonb_array_elements_text($2::jsonb) on conflict (file_key) do nothing`,
      [organizationId, JSON.stringify(keys)],
    );
  }

  async next(max: number): Promise<string[]> {
    const rows = await this.uow.query<{ file_key: string }>(
      "select file_key from chat.content_removals order by created_at, id limit $1",
      [max],
    );
    return rows.map((row) => row.file_key);
  }

  async done(keys: readonly string[]): Promise<void> {
    await this.uow.query(
      "delete from chat.content_removals where file_key in (select value from jsonb_array_elements_text($1::jsonb))",
      [JSON.stringify(keys)],
    );
  }
}
