import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { UnauthenticatedError } from "@/shared/errors/shared-errors.js";
import type { Locale } from "@/shared/languages/locale.js";
import {
  type Account,
  type AccountChanges,
  AccountProfiles,
} from "../../../application/ports/account-profiles.js";

interface UserRow {
  email: string;
  name: string;
  locale: Locale;
  role: string | null;
  two_factor_enabled: boolean | null;
}

/** The tables of the login library. */
@Injectable()
export class DbAccountProfiles extends AccountProfiles {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async describe(userId: string): Promise<Account> {
    const [user] = await this.uow.query<UserRow>(
      "select email, name, locale, role, two_factor_enabled from users where id = $1",
      [userId],
    );
    // Deleted since the request was let in.
    if (user === undefined) throw new UnauthenticatedError();
    const organizations = await this.uow.query<
      Account["organizations"][number]
    >(
      `select o.id, o.name, o.slug, upper(m.role) as role from members m
       join organizations o on o.id = m.organization_id
       where m.user_id = $1 and o.deleted_at is null order by o.name, o.id`,
      [userId],
    );
    return {
      user: {
        id: userId,
        email: user.email,
        name: user.name,
        locale: user.locale,
      },
      organizations: organizations.map((found) => ({
        id: found.id,
        name: found.name,
        slug: found.slug,
        role: found.role,
      })),
      superAdmin: user.role === "super-admin",
      twoFactorEnabled: user.two_factor_enabled === true,
    };
  }

  async change(
    userId: string,
    { name, locale }: AccountChanges,
  ): Promise<void> {
    await this.uow.query(
      `update users set name = coalesce($2, name), locale = coalesce($3, locale), updated_at = now()
       where id = $1`,
      [userId, name ?? null, locale ?? null],
    );
  }
}
