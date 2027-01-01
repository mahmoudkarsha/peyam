import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { roleFromDatabase } from "../../../../../shared/member-role.js";
import {
  type MemberProfile,
  type NewProfile,
  type ProfileChanges,
  type ProfileQuery,
  ProfileRepository,
} from "../../../application/ports/profile.repository.js";
import { keyOf } from "../../../domain/handle.js";

interface Row {
  user_id: string;
  name: string;
  role: string;
  handle: string | null;
  bio: string | null;
  picture_file_id: string | null;
}

/** `organizations.member_profiles`, with the name and the role from the tables of the login. */
@Injectable()
export class DbProfileRepository extends ProfileRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async find(
    organizationId: string,
    { handleKey, userIds, limit, cursor }: ProfileQuery,
  ): Promise<MemberProfile[]> {
    const rows = await this.uow.query<Row>(
      `select m.user_id, u.name, m.role, p.handle, p.bio, p.picture_file_id from members m
       join users u on u.id = m.user_id
       left join organizations.member_profiles p on p.organization_id = m.organization_id and p.user_id = m.user_id
       where m.organization_id = $1 and ($2::text is null or p.handle_key = $2)
         and ($3::jsonb is null or m.user_id in (select value::uuid from jsonb_array_elements_text($3::jsonb)))
         and ($4::uuid is null or m.user_id > $4::uuid)
       order by m.user_id limit $5`,
      [
        organizationId,
        handleKey ?? null,
        userIds === undefined ? null : JSON.stringify(userIds),
        cursor ?? null,
        limit,
      ],
    );
    return rows.map(toProfile);
  }

  async addressWithoutProfile(
    organizationId: string,
    userId: string,
  ): Promise<string | undefined> {
    const [row] = await this.uow.query<{ email: string }>(
      `select u.email from members m join users u on u.id = m.user_id
       where m.organization_id = $1 and m.user_id = $2 and not exists (
         select from organizations.member_profiles p where p.organization_id = $1 and p.user_id = $2)`,
      [organizationId, userId],
    );
    return row?.email;
  }

  async keysLike(organizationId: string, handleKey: string): Promise<string[]> {
    const rows = await this.uow.query<{ handle_key: string }>(
      `select handle_key from organizations.member_profiles
       where organization_id = $1 and starts_with(handle_key, $2)`,
      [organizationId, handleKey],
    );
    return rows.map((row) => row.handle_key);
  }

  async add(organizationId: string, profile: NewProfile): Promise<boolean> {
    const { userId, handle, createsGroups, idempotencyKey } = profile;
    await this.hold(organizationId, keyOf(handle));
    if (idempotencyKey !== undefined)
      await this.uow.query(
        `update organizations.member_profiles set idempotency_key = null
         where organization_id = $1 and idempotency_key = $2 and created_at <= now() - interval '24 hours'`,
        [organizationId, idempotencyKey],
      );
    const made = await this.uow.query(
      `insert into organizations.member_profiles
         (id, organization_id, user_id, handle, handle_key, creates_groups, idempotency_key)
       values ($1, $2, $3, $4, $5, $6, $7) on conflict do nothing returning id`,
      [
        randomUUIDv7(),
        organizationId,
        userId,
        handle,
        keyOf(handle),
        createsGroups,
        idempotencyKey ?? null,
      ],
    );
    return made.length > 0;
  }

  async change(
    organizationId: string,
    userId: string,
    { handle, createsGroups, bio, pictureFileId }: ProfileChanges,
  ): Promise<boolean> {
    const key = handle === undefined ? null : keyOf(handle);
    if (key !== null && (await this.isTaken(organizationId, userId, key)))
      return false;
    await this.uow.query(
      `update organizations.member_profiles set handle = coalesce($3, handle), handle_key = coalesce($4, handle_key),
         creates_groups = coalesce($5, creates_groups), bio = case when $6 then $7 else bio end,
         picture_file_id = case when $8 then $9::uuid else picture_file_id end, updated_at = now()
       where organization_id = $1 and user_id = $2`,
      [
        organizationId,
        userId,
        handle ?? null,
        key,
        createsGroups ?? null,
        bio !== undefined,
        bio ?? null,
        pictureFileId !== undefined,
        pictureFileId ?? null,
      ],
    );
    return true;
  }

  async noticeReader(
    organizationId: string,
    userId: string,
  ): Promise<{ joinedAt: Date; confirmedAt?: Date } | undefined> {
    const [row] = await this.uow.query<{
      created_at: Date | string;
      recording_confirmed_at: Date | string | null;
    }>(
      `select m.created_at, p.recording_confirmed_at from members m
       left join organizations.member_profiles p on p.organization_id = m.organization_id and p.user_id = m.user_id
       where m.organization_id = $1 and m.user_id = $2`,
      [organizationId, userId],
    );
    if (row === undefined) return undefined;
    return {
      joinedAt: new Date(row.created_at),
      ...(row.recording_confirmed_at === null
        ? {}
        : { confirmedAt: new Date(row.recording_confirmed_at) }),
    };
  }

  async confirmRecording(
    organizationId: string,
    userId: string,
    changedAt: Date,
  ): Promise<void> {
    // `greatest` leaves out what is null.
    await this.uow.query(
      `update organizations.member_profiles
       set recording_confirmed_at = greatest(recording_confirmed_at, $3::timestamptz), updated_at = now()
       where organization_id = $1 and user_id = $2`,
      [organizationId, userId, changedAt.toISOString()],
    );
  }

  async holdPicture(
    organizationId: string,
    userId: string,
  ): Promise<string | undefined> {
    const [row] = await this.uow.query<Pick<Row, "picture_file_id">>(
      `select picture_file_id from organizations.member_profiles
       where organization_id = $1 and user_id = $2 for update`,
      [organizationId, userId],
    );
    return row?.picture_file_id ?? undefined;
  }

  async remove(
    organizationId: string,
    userId: string,
  ): Promise<string | undefined> {
    const [row] = await this.uow.query<Pick<Row, "picture_file_id">>(
      `delete from organizations.member_profiles where organization_id = $1 and user_id = $2 returning picture_file_id`,
      [organizationId, userId],
    );
    return row?.picture_file_id ?? undefined;
  }

  async findByKey(
    organizationId: string,
    idempotencyKey: string,
  ): Promise<string | undefined> {
    const [row] = await this.uow.query<{ user_id: string }>(
      `select user_id from organizations.member_profiles
       where organization_id = $1 and idempotency_key = $2 and created_at > now() - interval '24 hours'`,
      [organizationId, idempotencyKey],
    );
    return row?.user_id;
  }

  /** Whoever wants the same handle at this moment waits, so that nobody gets an error of the database. */
  private async hold(organizationId: string, key: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`handle:${organizationId}:${key}`],
    );
  }

  private async isTaken(
    organizationId: string,
    userId: string,
    key: string,
  ): Promise<boolean> {
    await this.hold(organizationId, key);
    const rows = await this.uow.query(
      `select 1 from organizations.member_profiles
       where organization_id = $1 and handle_key = $2 and user_id <> $3`,
      [organizationId, key, userId],
    );
    return rows.length > 0;
  }
}

function toProfile(row: Row): MemberProfile {
  const { user_id, role, handle, bio, name, picture_file_id } = row;
  return {
    userId: user_id,
    name,
    role: roleFromDatabase(role),
    ...(handle === null ? {} : { handle }),
    ...(bio === null ? {} : { bio }),
    ...(picture_file_id === null ? {} : { pictureFileId: picture_file_id }),
  };
}
