import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { ask, entriesAbout } from "../../support/operations/console.js";
import { outcomeOf } from "../../support/organizations/members.js";
import { type Member, PASSWORD, type Person } from "../../support/people.js";
import type { Requests } from "../../support/requests.js";
import { Browser, newAddress } from "../../support/sign-up.js";

/** The own account, as `/v1/me` shows it. */
interface Me {
  readonly organizations: { id: string; name: string; role: string }[];
  readonly activeOrganizationId?: string;
}

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

const meOf = async (somebody: Requests) =>
  (await somebody.get("/v1/me").expect(200)).body as Me;
const newSlug = () => `s-${randomUUID()}`;
const create = async (person: Requests, more: object = {}) =>
  person.post("/v1/organizations", { name: "Acme", slug: newSlug(), ...more });
const idOf = ({ body }: { body: unknown }) => (body as { id: string }).id;
const customerOf = async (organizationId: string) => {
  const [row] = await ask<{ id: string; count: number; max: number }>(
    `select c.id, c.organization_count as count, c.max_organizations as max
     from customers c join organizations o on o.customer_id = c.id where o.id = $1`,
    [organizationId],
  );
  return row;
};
const allowUpTo = async ({ organizationId }: Member, max: number) =>
  ask(
    "update customers set max_organizations = $2 where id = (select customer_id from organizations where id = $1)",
    [organizationId, max],
  );

describe("the first organization of somebody who signed up", () => {
  it("belongs to a customer of its own, and they work in it once they choose it", async () => {
    const person = await test.people.person();
    const slug = newSlug();

    const answer = await create(person, { name: "  Acme & Söhne ", slug });

    const id = idOf(answer);
    expect(answer.status).toBe(201);
    expect(answer.body).toEqual({
      id,
      name: "Acme & Söhne",
      slug,
      createdAt: expect.any(String) as string,
    });
    expect(answer.get("Location")).toBe(`/v1/organizations/${id}`);
    await person
      .post("/api/auth/organization/set-active", { organizationId: id })
      .expect(200);
    expect(await meOf(person)).toMatchObject({
      organizations: [{ id, role: "OWNER" }],
      activeOrganizationId: id,
    });
    expect(await customerOf(id)).toMatchObject({ count: 1, max: 1 });
    const [entry] = await entriesAbout(id);
    expect(entry).toMatchObject({
      action: "organization.created",
      actor_id: person.id,
    });
  });

  const set = async (isOn: boolean) =>
    ask("update platform_settings set registration_enabled = $1", [isOn]);

  it("begins with the trial of the default plan", async () => {
    const person = await test.people.person();

    const id = idOf(await create(person));

    await person
      .post("/api/auth/organization/set-active", { organizationId: id })
      .expect(200);
    expect(
      (await person.get("/v1/subscription").expect(200)).body,
    ).toMatchObject({
      plan: { name: "Starter" },
      paidBy: "TRIAL",
      access: "FULL",
    });
  });

  it("isn't made while nobody may sign up", async () => {
    const person = await test.people.person();
    await set(false);

    const answer = await create(person);
    await set(true);

    expect(outcomeOf(answer)).toBe("403 REGISTRATION_DISABLED");
  });

  it("is made then by somebody whom a super admin invited", async () => {
    const admin = await test.people.superAdmin();
    const email = newAddress();
    const invitation = await admin
      .post("/v1/operations/account-invitations", { email })
      .expect(201);
    const { link } = invitation.body as { link: string };
    const token = new URL(link).searchParams.get("invite") ?? "";
    await set(false);
    const browser = new Browser(test);
    await browser.signUp(email, PASSWORD, { token });
    // An address that nobody has proven makes no customer.
    await browser.signIn(email, PASSWORD);
    const before = await create(browser.send());
    await ask("update users set email_verified = true where email = $1", [
      email,
    ]);
    await browser.signIn(email, PASSWORD);

    const answer = await create(browser.send());
    await set(true);

    expect(before.status).toBeGreaterThanOrEqual(400);
    expect(outcomeOf(answer)).toBe("201");
  });
});

describe("a further organization", () => {
  it("is refused until the customer may have more", async () => {
    const owner = await test.people.member("owner");
    expect(outcomeOf(await create(owner))).toBe(
      "409 ORGANIZATION_LIMIT_REACHED",
    );
    await allowUpTo(owner, 2);

    const answer = await create(owner);

    expect(answer.status).toBe(201);
    expect((await customerOf(idOf(answer)))?.id).toBe(
      (await customerOf(owner.organizationId))?.id,
    );
  });

  it("is made once when only one more is allowed, also at the same moment", async () => {
    const owner = await test.people.member("owner");
    await allowUpTo(owner, 2);

    const answers = await Promise.all([create(owner), create(owner)]);

    expect(answers.map(outcomeOf).toSorted()).toEqual([
      "201",
      "409 ORGANIZATION_LIMIT_REACHED",
    ]);
  });

  it.each(["admin", "member"] as const)(
    "isn't made by somebody who is only %s, because nobody belongs to two customers",
    async (role) => {
      const member = await test.people.member(role);

      expect(outcomeOf(await create(member))).toBe("403 FORBIDDEN");
    },
  );
});

describe("a request to make one", () => {
  it("counts once when it is repeated", async () => {
    const person: Person = await test.people.person();
    const key = randomUUID();
    const body = { name: "One", slug: newSlug() };
    const send = async () =>
      person.post("/v1/organizations", body).set("Idempotency-Key", key);

    const [first, second] = [await send(), await send()];

    expect(first.status).toBe(201);
    expect(second.body).toEqual(first.body);
    expect((await meOf(person)).organizations).toHaveLength(1);
  });

  it("can't take the slug of somebody else, and leaves nothing behind then", async () => {
    const other = await test.people.member("owner");
    const person = await test.people.person();

    const answer = await create(person, {
      slug: `acme-${other.organizationId}`,
    });

    expect(outcomeOf(answer)).toBe("409 ORGANIZATION_SLUG_TAKEN");
    expect(
      await ask("select id from customers where owner_user_id = $1", [
        person.id,
      ]),
    ).toEqual([]);
  });

  it.each([
    ["name", ""],
    ["name", "   "],
    ["name", "a".repeat(121)],
    ["name", 7],
    ["slug", "a"],
    ["slug", "Acme Inc"],
    ["slug", undefined],
    ["customerId", randomUUID()],
  ])("is refused with a wrong %s: %j", async (field, value) => {
    const person = await test.people.person();

    expect(outcomeOf(await create(person, { [field]: value }))).toBe(
      "400 VALIDATION_FAILED",
    );
  });
});

describe("working in one of them", () => {
  it("isn't possible in one of others", async () => {
    const person = await test.people.person();
    const { organizationId } = await test.people.member("owner");

    const answer = await person.post("/api/auth/organization/set-active", {
      organizationId,
    });

    expect(answer.status).toBe(403);
    expect(outcomeOf(await person.get("/v1/audit-log-entries"))).toBe(
      "403 NO_ORGANIZATION",
    );
  });
});
