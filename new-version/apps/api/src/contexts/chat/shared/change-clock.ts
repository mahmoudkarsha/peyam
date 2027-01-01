import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { type Snapshot, snapshotFrom } from "./snapshot.js";

/** A moment in the life of one database. */
export interface ChangeMoment {
  /** Which one: a backup that was put into a new database counts its transactions anew. */
  readonly database: bigint;
  readonly snapshot: Snapshot;
}

/** Says which changes are finished now. */
@Injectable()
export class ChangeClock {
  constructor(private readonly uow: UnitOfWork) {}

  /** Asked before the list that it belongs to: what ends in between comes twice then, and isn't lost. */
  async now(): Promise<ChangeMoment> {
    const [row] = await this.uow.query<{ database: string; snapshot: string }>(
      `select system_identifier::text as database, pg_current_snapshot()::text as snapshot from pg_control_system()`,
    );
    return {
      // Without its sign: Postgres makes it from the time, and shows it as negative from 2038 on.
      database: BigInt.asUintN(63, BigInt(row?.database ?? "")),
      snapshot: snapshotFrom(row?.snapshot ?? ""),
    };
  }
}
