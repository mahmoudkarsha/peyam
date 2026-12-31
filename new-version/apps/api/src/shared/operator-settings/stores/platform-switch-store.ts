import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";

/** What super admins switch off for everybody (OPS-SWITCH). `shared/authentication/switches.ts` reads them for each request. */
export interface PlatformSwitches {
  readonly loginEnabled: boolean;
  readonly registrationEnabled: boolean;
}

/** The switches with the time of the last change. */
export type StoredSwitches = PlatformSwitches & {
  /** Missing while never changed. */
  readonly updatedAt?: Date | undefined;
};

const COLUMNS = {
  loginEnabled: "login_enabled",
  registrationEnabled: "registration_enabled",
} as const satisfies Record<keyof PlatformSwitches, string>;

const SELECT = `select login_enabled as "loginEnabled", registration_enabled as "registrationEnabled",
  case when updated_at > created_at then updated_at end as "updatedAt" from platform_settings`;

/** The table `platform_settings`, which has one row. Every call is inside a transaction. */
@Injectable()
export class PlatformSwitchStore {
  constructor(private readonly uow: UnitOfWork) {}

  async find(): Promise<StoredSwitches> {
    return this.read(SELECT);
  }

  /** The same, and nobody else changes them until the transaction ends. */
  async findAndHold(): Promise<StoredSwitches> {
    return this.read(`${SELECT} for update`);
  }

  async change(changes: Partial<PlatformSwitches>): Promise<void> {
    const names = Object.keys(changes) as (keyof PlatformSwitches)[];
    // Only the names of `COLUMNS` get into the statement.
    const set = names.map((n, i) => `${COLUMNS[n]} = $${String(i + 1)}`);
    await this.uow.query(
      `update platform_settings set ${set.join(", ")}, updated_at = clock_timestamp()`,
      names.map((n) => changes[n]),
    );
  }

  private async read(sql: string): Promise<StoredSwitches> {
    const [row] = await this.uow.query<
      PlatformSwitches & { updatedAt: Date | string | null }
    >(sql);
    if (row === undefined) throw new Error("platform_settings has no row");
    const { updatedAt, ...switches } = row;
    return {
      ...switches,
      updatedAt: updatedAt === null ? undefined : new Date(updatedAt),
    };
  }
}
