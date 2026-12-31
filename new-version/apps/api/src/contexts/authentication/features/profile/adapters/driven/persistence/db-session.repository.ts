import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type OwnSession,
  SessionRepository,
} from "../../../application/ports/session.repository.js";

interface Row {
  id: string;
  user_agent: string | null;
  ip_address: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

/** More than anybody has. The oldest ones end by themselves. */
const AT_MOST = 100;

/** The tables `sessions` and `verifications` of the login library. */
@Injectable()
export class DbSessionRepository extends SessionRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async list(userId: string): Promise<OwnSession[]> {
    const rows = await this.uow.query<Row>(
      `select id, user_agent, ip_address, created_at, updated_at from sessions
       where user_id = $1 and expires_at > now() order by updated_at desc, id desc limit $2`,
      [userId, AT_MOST],
    );
    return rows.map((row) => ({
      id: row.id,
      ...(row.user_agent ? { userAgent: row.user_agent } : {}),
      ...(row.ip_address ? { ipAddress: row.ip_address } : {}),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    }));
  }

  async end(userId: string, sessionId: string): Promise<boolean> {
    const rows = await this.uow.query(
      "delete from sessions where id = $1 and user_id = $2 and expires_at > now() returning id",
      [sessionId, userId],
    );
    return rows.length > 0;
  }

  async endAllBut(userId: string, sessionId: string): Promise<void> {
    await this.uow.query(
      "delete from sessions where user_id = $1 and id <> $2",
      [userId, sessionId],
    );
  }

  async deleteEnded(): Promise<void> {
    await this.uow.query("delete from sessions where expires_at <= now()");
    await this.uow.query("delete from verifications where expires_at <= now()");
  }
}
