import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { LimitName } from "../limits.js";

/** The limits that super admins have set. The others have their default. */
export type StoredLimits = Readonly<Partial<Record<LimitName, number>>>;

/** The table `platform_limits`, with a row for each limit that isn't the default. Every call is inside a transaction. */
@Injectable()
export class LimitStore {
  constructor(private readonly uow: UnitOfWork) {}

  async all(): Promise<StoredLimits> {
    const rows = await this.uow.query<{ name: LimitName; value: number }>(
      "select name, value from platform_limits",
    );
    return Object.fromEntries(rows.map(({ name, value }) => [name, value]));
  }

  /** @param value - `null` goes back to the default. */
  async set(name: LimitName, value: number | null): Promise<void> {
    await (value === null
      ? this.uow.query("delete from platform_limits where name = $1", [name])
      : this.uow.query(
          `insert into platform_limits (id, name, value) values ($1, $2, $3::jsonb)
           on conflict (name) do update set value = excluded.value, updated_at = clock_timestamp()`,
          [randomUUIDv7(), name, JSON.stringify(value)],
        ));
  }
}
