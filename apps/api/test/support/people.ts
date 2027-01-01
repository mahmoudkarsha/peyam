import { randomUUID, randomUUIDv7 } from "node:crypto";
import type { memberRoles } from "@newstarters/talk-authorization";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { Pool } from "pg";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { LoginLibrary } from "@/shared/authentication/login-library.js";
import { WEB, type Requests, requestsWith } from "./requests.js";
import { addSecondFactor, logInWithBoth } from "./second-factor.js";
import { LOGIN_PASSWORD } from "./test-password.js";

/** The password of everybody whom these helpers make. */
export const PASSWORD = LOGIN_PASSWORD;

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

  /** A super admin who logged in with a second step: without it they reach nothing. */
  async superAdmin(): Promise<Person> {
    const person = await this.person("super-admin");
    return { ...person, ...(await this.withSecondStep(person)) };
  }

  /** Switches the second step on for somebody, who logs in with it. */
  async withSecondStep<Somebody extends Person>(
    person: Somebody,
  ): Promise<Somebody> {
    const code = await addSecondFactor(person);
    const stranger = (headers = {}) => requestsWith(this.app, headers);
    return { ...person, ...(await logInWithBoth({ stranger }, person, code)) };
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

  /** A customer with one organization, and nobody in it. It has paid for a year, for as many people as it likes. */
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
    await this.pool.query(
      `insert into organizations.subscriptions (id, customer_id, plan_id, paid_by, ends_at)
       select $1, $2, id, 'HAND', now() + interval '1 year' from organizations.plans where name = 'Enterprise'`,
      [randomUUIDv7(), customerId],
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
