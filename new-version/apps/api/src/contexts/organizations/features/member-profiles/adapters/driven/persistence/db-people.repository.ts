import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type MemberRole,
  roleFromDatabase,
} from "../../../../../shared/member-role.js";
import {
  PeopleRepository,
  type Person,
} from "../../../application/ports/people.repository.js";

/** The names come from the accounts, and the handles from the profiles in this organization. */
@Injectable()
export class DbPeopleRepository extends PeopleRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async find(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<Person[]> {
    const rows = await this.uow.query<{
      id: string;
      name: string;
      handle: string | null;
    }>(
      `select u.id, u.name, p.handle from users u
       left join organizations.member_profiles p on p.organization_id = $1 and p.user_id = u.id
       where u.id in (select value::uuid from jsonb_array_elements_text($2::jsonb))`,
      [organizationId, JSON.stringify(userIds)],
    );
    return rows.map(({ id, name, handle }) => ({
      userId: id,
      name,
      ...(handle !== null && { handle }),
    }));
  }

  async holdMembers(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<string[]> {
    const rows = await this.uow.query<{ user_id: string }>(
      `select user_id from members where organization_id = $1
         and user_id in (select value::uuid from jsonb_array_elements_text($2::jsonb))
       order by user_id for key share`,
      [organizationId, JSON.stringify(userIds)],
    );
    return rows.map((row) => row.user_id);
  }

  async createsGroups(
    organizationId: string,
    userId: string,
  ): Promise<boolean> {
    const rows = await this.uow.query(
      `select 1 from organizations.member_profiles
       where organization_id = $1 and user_id = $2 and creates_groups`,
      [organizationId, userId],
    );
    return rows.length > 0;
  }

  async roleOf(
    organizationId: string,
    userId: string,
  ): Promise<MemberRole | undefined> {
    const [row] = await this.uow.query<{ role: string }>(
      "select role from members where organization_id = $1 and user_id = $2",
      [organizationId, userId],
    );
    return row && roleFromDatabase(row.role);
  }
}
