import { createHash, randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type DeviceLogin,
  PushRegistrations,
} from "../../../application/ports/push-registrations.js";
import type {
  PushPlatform,
  PushRegistration,
  PushTarget,
} from "../../../domain/push-registration.js";

/** Nobody works with more browsers and phones than this, and one notification must not become hundreds. */
const MOST_OF_A_PERSON = 10;

interface Row {
  readonly id: string;
  readonly user_id: string;
  readonly session_id: string;
  readonly platform: PushPlatform;
  readonly address: string;
  readonly public_key: string | null;
  readonly secret: string | null;
}

/** `chat.push_registrations`. */
@Injectable()
export class DbPushRegistrations extends PushRegistrations {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async save(
    { userId, sessionId }: DeviceLogin,
    { platform, address, keys }: PushTarget,
  ): Promise<{ id: string; createdAt: Date }> {
    const hash = createHash("sha256").update(address).digest("hex");
    await this.uow.query(
      `delete from chat.push_registrations
       where session_id = $1 and (platform = 'WEB') = ($2 = 'WEB') and address_hash <> $3`,
      [sessionId, platform, hash],
    );
    const [row] = await this.uow.query<{ id: string; created_at: Date }>(
      `insert into chat.push_registrations (id, user_id, session_id, platform, address, address_hash, public_key, secret)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (address_hash) do update set
         user_id = excluded.user_id, session_id = excluded.session_id, platform = excluded.platform,
         public_key = excluded.public_key, secret = excluded.secret, updated_at = now()
       returning id, created_at`,
      [
        randomUUIDv7(),
        userId,
        sessionId,
        platform,
        address,
        hash,
        keys?.publicKey ?? null,
        keys?.secret ?? null,
      ],
    );
    if (row === undefined) throw new Error("the registration wasn't saved");
    return { id: row.id, createdAt: new Date(row.created_at) };
  }

  async remove(
    userId: string,
    id: string,
    kind: "BROWSER" | "PHONE",
  ): Promise<boolean> {
    const rows = await this.uow.query(
      `delete from chat.push_registrations
       where id = $1 and user_id = $2 and (platform = 'WEB') = $3 returning id`,
      [id, userId, kind === "BROWSER"],
    );
    return rows.length > 0;
  }

  async ofPeople(
    userIds: readonly string[],
    platforms: readonly PushPlatform[],
  ): Promise<PushRegistration[]> {
    const rows = await this.uow.query<Row>(
      `select id, user_id, session_id, platform, address, public_key, secret from (
         select r.*, row_number() over (partition by user_id order by updated_at desc, id desc) as place
         from chat.push_registrations r
         where user_id in (select value::uuid from jsonb_array_elements_text($1::jsonb))
           and platform in (select value from jsonb_array_elements_text($2::jsonb))
       ) newest where place <= $3 order by id`,
      [JSON.stringify(userIds), JSON.stringify(platforms), MOST_OF_A_PERSON],
    );
    return rows.map(toRegistration);
  }

  async loginsOf(userIds: readonly string[]): Promise<DeviceLogin[]> {
    return this.logins(
      `select distinct user_id, session_id from chat.push_registrations
       where user_id in (select value::uuid from jsonb_array_elements_text($1::jsonb))`,
      [JSON.stringify(userIds)],
    );
  }

  async loginsAfter(
    sessionId: string | undefined,
    limit: number,
  ): Promise<DeviceLogin[]> {
    return this.logins(
      `select distinct session_id, user_id from chat.push_registrations
       where $1::uuid is null or session_id > $1 order by session_id limit $2`,
      [sessionId ?? null, limit],
    );
  }

  async removeOfSessions(sessionIds: readonly string[]): Promise<void> {
    await this.uow.query(
      `delete from chat.push_registrations
       where session_id in (select value::uuid from jsonb_array_elements_text($1::jsonb))`,
      [JSON.stringify(sessionIds)],
    );
  }

  async removeAll(ids: readonly string[]): Promise<void> {
    await this.uow.query(
      `delete from chat.push_registrations
       where id in (select value::uuid from jsonb_array_elements_text($1::jsonb))`,
      [JSON.stringify(ids)],
    );
  }

  private async logins(
    sql: string,
    params: readonly unknown[],
  ): Promise<DeviceLogin[]> {
    const rows = await this.uow.query<{ user_id: string; session_id: string }>(
      sql,
      [...params],
    );
    return rows.map((row) => ({
      userId: row.user_id,
      sessionId: row.session_id,
    }));
  }
}

function toRegistration(row: Row): PushRegistration {
  const { public_key: publicKey, secret } = row;
  return {
    id: row.id,
    userId: row.user_id,
    sessionId: row.session_id,
    platform: row.platform,
    address: row.address,
    ...(publicKey !== null &&
      secret !== null && { keys: { publicKey, secret } }),
  };
}
