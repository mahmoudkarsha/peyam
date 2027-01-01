import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { type Snapshot, snapshotFrom } from "./snapshot.js";

/** Says which changes are finished now. */
@Injectable()
export class ChangeClock {
  constructor(private readonly uow: UnitOfWork) {}

  /** Asked before the list that it belongs to: what ends in between comes twice then, and isn't lost. */
  async now(): Promise<Snapshot> {
    const [row] = await this.uow.query<{ snapshot: string }>(
      "select pg_current_snapshot()::text as snapshot",
    );
    return snapshotFrom(row?.snapshot ?? "");
  }
}
