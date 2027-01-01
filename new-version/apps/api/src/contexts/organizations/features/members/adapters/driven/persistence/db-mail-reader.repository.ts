import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { roleInDatabase } from "../../../../../shared/member-role.js";
import {
  type MailReader,
  type MailReaderQuery,
  MailReaderRepository,
} from "../../../application/ports/mail-reader.repository.js";

/** The tables of the login have no row-level security, so every statement names the organization. */
@Injectable()
export class DbMailReaderRepository extends MailReaderRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async find(
    organizationId: string,
    { role, userId, after, limit }: MailReaderQuery,
  ): Promise<MailReader[]> {
    return this.uow.query<MailReader>(
      `select u.id as "userId", u.name, u.email, u.locale from members m join users u on u.id = m.user_id
       where m.organization_id = $1 and ($2::text is null or m.role = $2) and ($3::uuid is null or u.id = $3)
         and ($4::uuid is null or u.id > $4)
       order by u.id limit $5`,
      [
        organizationId,
        role === undefined ? null : roleInDatabase(role),
        userId ?? null,
        after ?? null,
        limit ?? null,
      ],
    );
  }

  async organizationsOf(userId: string): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      "select organization_id as id from members where user_id = $1 order by organization_id",
      [userId],
    );
    return rows.map(({ id }) => id);
  }

  async nameOf(organizationId: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ name: string }>(
      "select name from organizations where id = $1",
      [organizationId],
    );
    return row?.name;
  }
}
