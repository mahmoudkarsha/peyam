import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { logged } from "../../../support/logged.js";
import {
  ask,
  codeOf,
  entriesAboutCustomer,
  entriesBy,
  expectNowhere,
} from "../../../support/operations/console.js";
import {
  type CustomerAnswer,
  CUSTOMERS,
  makeCustomer,
  newCustomer,
  TEMPORARY,
} from "../../../support/operations/customers.js";
import type { Person } from "../../../support/people.js";
import { links } from "../../../support/sign-up.js";

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

const accounts = async (email: string) =>
  ask("select id from users where email = $1", [email]);

describe("a new customer", () => {
  it("gets an organization, an owner and a link by email", async () => {
    const body = newCustomer();

    const answer = await admin.post(CUSTOMERS, body).expect(201);

    const made = answer.body as CustomerAnswer;
    expect(answer.get("Location")).toBe(`${CUSTOMERS}/${made.id}`);
    expect(answer.body).toMatchObject({
      name: "Acme",
      maxOrganizations: 1,
      organizationCount: 1,
      switches: { loginEnabled: true, registrationEnabled: true },
      owner: { email: body.ownerEmail, status: "INVITED" },
      organizations: [{ slug: body.organizationSlug, members: 1 }],
    });
    const [link] = await links(test, body.ownerEmail, 1);
    expect(link).toContain("http://web.test/reset-password?token=");
    const entries = await entriesAboutCustomer(made.id);
    expect(entries).toMatchObject([
      {
        action: "customer.created",
        actor_id: admin.id,
        in_console: true,
        after: { access: "INVITATION", maxOrganizations: 1 },
      },
    ]);
    expectNowhere(body.ownerEmail, entries);
  });

  it("keeps the link out of the answer, the audit log and the log lines", async () => {
    const body = newCustomer();
    let answer: unknown;

    const lines = await logged(async () => {
      answer = (await admin.post(CUSTOMERS, body)).body;
      await links(test, body.ownerEmail, 1);
    });

    const [link = ""] = await links(test, body.ownerEmail, 1);
    const token = new URL(link).searchParams.get("token") ?? "";
    expectNowhere(token, answer, lines, await entriesBy(admin.id));
    // The email is sent, so nothing of it is left in our tables either.
    await vi.waitFor(async () => {
      expectNowhere(token, await ask("select * from outbox"));
    });
  });

  it("keeps a temporary password out of everything that is written down", async () => {
    const body = newCustomer({
      access: "PASSWORD",
      temporaryPassword: TEMPORARY,
    });
    let answer: unknown;

    const lines = await logged(async () => {
      answer = (await admin.post(CUSTOMERS, body).expect(201)).body;
    });

    const { id } = answer as CustomerAnswer;
    expectNowhere(TEMPORARY, answer, lines, await entriesAboutCustomer(id));
    expectNowhere(
      TEMPORARY,
      test.emails.sent,
      await ask("select * from outbox"),
      await ask("select * from accounts"),
    );
    expect(test.emails.sent.map(({ to }) => to)).not.toContain(body.ownerEmail);
  });

  it("is made once for the same request, also sent twice at once", async () => {
    const body = newCustomer();
    const send = async () =>
      admin.post(CUSTOMERS, body).set("Idempotency-Key", body.organizationSlug);

    const [first, second] = await Promise.all([send(), send()]);
    const third = await send();

    const all = [first, second, third];
    expect(all.map(({ status }) => status)).toEqual([201, 201, 201]);
    const ids = all.map((answer) => (answer.body as CustomerAnswer).id);
    expect(new Set(ids).size).toBe(1);
    expect(await accounts(body.ownerEmail)).toHaveLength(1);
    expect(await entriesAboutCustomer(ids[0] ?? "")).toHaveLength(1);
  });

  it("isn't the one of another super admin who sends the same key", async () => {
    const other = await test.people.superAdmin();
    const key = randomUUID();

    const [mine, theirs] = [
      await admin.post(CUSTOMERS, newCustomer()).set("Idempotency-Key", key),
      await other.post(CUSTOMERS, newCustomer()).set("Idempotency-Key", key),
    ];

    expect([mine.status, theirs.status]).toEqual([201, 201]);
    expect((mine.body as CustomerAnswer).id).not.toBe(
      (theirs.body as CustomerAnswer).id,
    );
  });
});

describe("a customer that can't be made", () => {
  it("has an owner whose address has an account, which stays as it is", async () => {
    const body = newCustomer({ ownerEmail: admin.email.toUpperCase() });

    const answer = await admin.post(CUSTOMERS, body);

    expect(answer.status).toBe(409);
    expect(codeOf(answer)).toBe("ACCOUNT_EXISTS");
    const [row] = await ask("select role from users where id = $1", [admin.id]);
    expect(row).toEqual({ role: "super-admin" });
    const left = "select id from organizations where slug = $1";
    expect(await ask(left, [body.organizationSlug])).toEqual([]);
  });

  it("leaves no account behind when the slug is taken", async () => {
    const first = newCustomer();
    await makeCustomer(admin, first);
    const body = newCustomer({ organizationSlug: first.organizationSlug });

    const answer = await admin.post(CUSTOMERS, body);

    expect(answer.status).toBe(409);
    expect(codeOf(answer)).toBe("ORGANIZATION_SLUG_TAKEN");
    expect(await accounts(body.ownerEmail)).toEqual([]);
  });

  it("is made once of two with the same slug or the same address at the same moment", async () => {
    const first = newCustomer();
    const sameSlug = newCustomer({ organizationSlug: first.organizationSlug });
    const second = newCustomer();
    const sameOwner = newCustomer({ ownerEmail: second.ownerEmail });

    const answers = await Promise.all(
      [first, sameSlug, second, sameOwner].map(async (body) =>
        admin.post(CUSTOMERS, body),
      ),
    );

    const [a, b, c, d] = answers.map(({ status }) => status);
    // In either order.
    expect(new Set([a, b])).toEqual(new Set([201, 409]));
    expect(new Set([c, d])).toEqual(new Set([201, 409]));
  });

  it.each([
    ["a role", { role: "super-admin" }],
    ["an owner who exists", { ownerUserId: randomUUID() }],
    ["a password with an invitation", { temporaryPassword: TEMPORARY }],
    ["no password without one", { access: "PASSWORD" }],
    [
      "a password that is too short",
      { access: "PASSWORD", temporaryPassword: "short" },
    ],
    ["another sign in the slug", { organizationSlug: "Acme Inc" }],
  ])("has %s", async (_, more) => {
    const answer = await admin.post(CUSTOMERS, newCustomer(more));

    expect(answer.status).toBe(400);
  });
});
