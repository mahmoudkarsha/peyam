import { randomUUID, randomUUIDv7 } from "node:crypto";
import type { memberRoles } from "@peyam/authorization";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { Pool } from "pg";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { LoginLibrary } from "@/shared/authentication/login-library.js";
import { WEB, type Requests, requestsWith } from "./requests.js";

/** The password of everybody whom these helpers make. */
export const PASSWORD = "a-long-enough-password";

/** Somebody who is logged in. */
export interface Person extends Requests {
  readonly id: string;
  readonly email: string;
  /** The value of the login's cookie. */
  readonly session: string;
}

/** Somebody who is logged in and works in an organization. */
export interface Member extends Person {
  readonly organizationId: string;
}

/** Makes people and organizations, each new for the test that asks. */
export class People {
  private readonly library: LoginLibrary;
  private readonly pool: Pool;

  constructor(private readonly app: NestExpressApplication) {
    this.library = app.get(LoginLibrary);
    this.pool = app.get<Pool>(AUTH_POOL);
  }

  /** Somebody who works in no organization yet. */
  async person(role: "user" | "super-admin" = "user"): Promise<Person> {
    const email = `${randomUUID()}@example.test`;
    const { user } = await this.library.auth.api.createUser({
      body: {
        email,
        password: PASSWORD,
        name: "Mia Test",
        role,
        data: { emailVerified: true },
      },
    });
    const login = await this.logIn(email);
    return { id: user.id, email, ...login };
  }

  async superAdmin(): Promise<Person> {
    return this.person("super-admin");
  }

  /** Somebody with this role in an organization: a new one, or the one of `colleague`. */
  async member(
    role: keyof typeof memberRoles,
    colleague?: Member,
  ): Promise<Member> {
    const organizationId =
      colleague?.organizationId ?? (await this.organization());
    return this.join(await this.person(), organizationId, role);
  }

  /** Makes somebody a member, who works in this organization from now on. */
  async join(
    person: Person,
    organizationId: string,
    role: keyof typeof memberRoles,
  ): Promise<Member> {
    await this.pool.query(
      "insert into members (id, organization_id, user_id, role) values ($1, $2, $3, $4)",
      [randomUUIDv7(), organizationId, person.id, role],
    );
    await person
      .post("/api/auth/organization/set-active", { organizationId })
      .expect(200);
    return { ...person, organizationId };
  }

  /** A customer with one organization, and nobody in it. */
  async organization(): Promise<string> {
    const [customerId, id] = [randomUUIDv7(), randomUUIDv7()];
    await this.pool.query(
      "insert into customers (id, name, organization_count) values ($1, 'Acme', 1)",
      [customerId],
    );
    await this.pool.query(
      "insert into organizations (id, customer_id, name, slug) values ($1, $2, 'Acme', $3)",
      [id, customerId, `acme-${id}`],
    );
    return id;
  }

  private async logIn(email: string): Promise<Requests & { session: string }> {
    const answer = await requestsWith(this.app, { Origin: WEB })
      .post("/api/auth/sign-in/email", { email, password: PASSWORD })
      .expect(200);
    const cookie = (answer.get("Set-Cookie") ?? [])
      .map((line) => line.split(";", 1)[0])
      .join("; ");
    const session = /session_token=([^;]+)/.exec(cookie)?.[1] ?? "";
    const headers = { Cookie: cookie, Origin: WEB };
    return { session, ...requestsWith(this.app, headers) };
  }
}
