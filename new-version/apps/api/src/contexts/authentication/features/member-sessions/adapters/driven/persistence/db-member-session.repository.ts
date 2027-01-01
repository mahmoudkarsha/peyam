import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { MemberSessionRepository } from "../../../application/ports/member-session.repository.js";

/** The table `sessions` of the login library. Every request reads it, so whoever loses their row is out at the next one. */
@Injectable()
export class DbMemberSessionRepository extends MemberSessionRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async hold(userId: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`sessions-of-person:${userId}`],
    );
  }

  async endAllOf(userId: string): Promise<void> {
    await this.uow.query("delete from sessions where user_id = $1", [userId]);
  }

  async endAllInBut(organizationId: string, userId: string): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `with ended as (
         delete from sessions where user_id in (
           select user_id from members where organization_id = $1 and user_id <> $2)
         returning user_id)
       select distinct user_id as id from ended order by user_id`,
      [organizationId, userId],
    );
    return rows.map(({ id }) => id);
  }

  async endOthers(userId: string, sessionId: string): Promise<number> {
    const rows = await this.uow.query(
      `delete from sessions where user_id = $1 and id <> $2
         and exists (select 1 from sessions own where own.id = $2 and own.user_id = $1) returning id`,
      [userId, sessionId],
    );
    return rows.length;
  }
}
