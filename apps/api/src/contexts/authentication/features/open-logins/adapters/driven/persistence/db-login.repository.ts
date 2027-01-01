import { Injectable } from "@nestjs/common";
import { permissionsOfMember } from "@newstarters/talk-authorization";
import {
  LOGIN_TABLES,
  NO_BARRIER,
} from "@/shared/authentication/login-barriers.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Locale } from "@/shared/languages/locale.js";
import type { Login, OpenLogin } from "../../../application/login.js";
import { LoginRepository } from "../../../application/ports/login.repository.js";

/** The logins that were asked for, each with its person: a session of somebody else isn't theirs. */
const ASKED = `from jsonb_to_recordset($1::jsonb) as w(user_id uuid, session_id uuid)
  join users u on u.id = w.user_id
  join sessions s on s.id = w.session_id and s.user_id = w.user_id and s.expires_at > now()`;
const NOT_BANNED =
  "not (coalesce(u.banned, false) and (u.ban_expires_at is null or u.ban_expires_at > now()))";

/** Reads the tables of the login library. */
@Injectable()
export class DbLoginRepository extends LoginRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async reaching(
    organizationId: string,
    logins: readonly Login[],
  ): Promise<OpenLogin[]> {
    const rows = await this.uow.query<{
      user_id: string;
      session_id: string;
      locale: Locale;
      role: string;
    }>(
      `select w.user_id, w.session_id, u.locale, m.role
       from (select user_id, session_id, $2::uuid as organization_id
         from jsonb_to_recordset($1::jsonb) as asked(user_id uuid, session_id uuid)) w
       ${LOGIN_TABLES} where ${NO_BARRIER}`,
      [asJson(logins), organizationId],
    );
    return rows.map((row) => ({
      userId: row.user_id,
      sessionId: row.session_id,
      locale: row.locale,
      permissions: permissionsOfMember(row.role),
    }));
  }

  async openAmong(logins: readonly Login[]): Promise<string[]> {
    const rows = await this.uow.query<{ session_id: string }>(
      `select w.session_id ${ASKED}
       where ${NOT_BANNED} and exists (select from members m where m.user_id = w.user_id)`,
      [asJson(logins)],
    );
    return rows.map((row) => row.session_id);
  }
}

function asJson(logins: readonly Login[]): string {
  return JSON.stringify(
    logins.map(({ userId, sessionId }) => ({
      user_id: userId,
      session_id: sessionId,
    })),
  );
}
