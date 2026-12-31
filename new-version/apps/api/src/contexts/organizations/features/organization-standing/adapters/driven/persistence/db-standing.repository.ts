import { randomUUIDv7 } from "node:crypto";
import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import { save } from "@/shared/database/save.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { StandingRepository } from "../../../application/ports/standing.repository.js";
import type { Standing } from "../../../domain/standing.js";
import { toColumns, toStanding } from "./standing.mapper.js";
import { StandingOrmModel } from "./standing.orm-model.js";

/** Keeps the standing in Postgres. An organization gets its row with the first change. */
@Injectable()
export class DbStandingRepository extends StandingRepository {
  constructor(
    private readonly em: EntityManager,
    private readonly uow: UnitOfWork,
  ) {
    super();
  }

  async lock(organizationId: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`organization-standing:${organizationId}`],
    );
  }

  async find(organizationId: string): Promise<Standing | undefined> {
    const row = await this.em.findOne(StandingOrmModel, { organizationId });
    return row === null ? undefined : toStanding(row);
  }

  /** From the table of the login, where the organization itself is. */
  async deletedAt(organizationId: string): Promise<Date | undefined> {
    const [row] = await this.uow.query<{ deleted_at: Date | string | null }>(
      "select deleted_at from organizations where id = $1",
      [organizationId],
    );
    return row?.deleted_at ? new Date(row.deleted_at) : undefined;
  }

  async save(standing: Standing): Promise<void> {
    const { organizationId } = standing.state;
    const row = await this.em.findOne(StandingOrmModel, { organizationId });
    if (row === null) {
      const now = new Date();
      this.em.create(
        StandingOrmModel,
        {
          ...toColumns(standing),
          id: randomUUIDv7(),
          version: 1,
          createdAt: now,
          updatedAt: now,
        },
        { persist: true },
      );
    } else this.em.assign(row, toColumns(standing));
    await save(this.em);
  }
}
