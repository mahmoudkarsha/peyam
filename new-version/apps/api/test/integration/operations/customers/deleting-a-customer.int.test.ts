import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { EraseCustomers } from "@/contexts/organizations/features/data-deletion/application/erase-customers.js";
import { RemoveOrganizations } from "@/contexts/organizations/features/data-deletion/application/remove-organizations.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask, entriesAbout } from "../../../support/operations/console.js";
import { CUSTOMERS } from "../../../support/operations/customers.js";
import { PAYMENTS } from "../../../support/operations/plans.js";
import {
  stateOf,
  suspended,
} from "../../../support/organizations/deletions.js";
import {
  outcomeOf,
  sisterOrganization,
} from "../../../support/organizations/members.js";
import {
  customerOf,
  days,
} from "../../../support/organizations/subscriptions.js";
import { type Member, PASSWORD, type Person } from "../../../support/people.js";
import { WEB } from "../../../support/requests.js";

const NAME = "Acme";

let test: TestApp;
let admin: Person;
let owner: Member;
let member: Member;
let customerId: string;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
  customerId = await customerOf(owner.organizationId);
  await ask("update customers set owner_user_id = $2 where id = $1", [
    customerId,
    owner.id,
  ]);
});
afterAll(async () => test.app.close());

const remove = async (name = NAME) =>
  admin.delete(`${CUSTOMERS}/${customerId}?name=${encodeURIComponent(name)}`);
const restore = async () => admin.post(`${CUSTOMERS}/${customerId}/restore`);
const logIn = async ({ email }: Person) =>
  test.stranger({ Origin: WEB }).post("/api/auth/sign-in/email", {
    email,
    password: PASSWORD,
  });
/** What the worker does every minute, so many days from now. */
const pass = async (inDays: number) => {
  const now = new Date(Date.now() + days(inDays));
  await test.app.get(RemoveOrganizations).run(now);
  await test.app.get(EraseCustomers).run(now);
};
const accountsOf = async (...people: Person[]) =>
  (
    await ask<{ id: string }>("select id from users where id = any($1)", [
      people.map(({ id }) => id),
    ])
  ).map(({ id }) => id);

describe("deleting a customer", () => {
  it("needs its name, closes everything at once and signs everybody out", async () => {
    expect(outcomeOf(await remove("acme"))).toMatch(/^4\d\d [A-Z_]*NAME/);
    await owner.get("/v1/me").expect(200);

    const answer = await remove();

    expect(answer.body).toMatchObject({
      id: customerId,
      deletedAt: expect.any(String) as string,
      erasedFrom: expect.any(String) as string,
    });
    for (const who of [owner, member])
      expect((await who.get("/v1/me")).status).toBe(401);
    expect(await stateOf(owner.organizationId)).toBe("switched off");
    expect((await entriesAbout(customerId)).at(-1)).toMatchObject({
      action: "customer.deleted",
      actor_id: admin.id,
      in_console: true,
    });
    expect(outcomeOf(await remove())).toBe("409 CUSTOMER_DELETED");
  });

  it("closes the door to whoever logs in again", async () => {
    await remove();

    const answer = await logIn(owner);

    const Cookie = (answer.get("Set-Cookie") ?? [])
      .map((line) => line.split(";", 1)[0])
      .join("; ");
    const again = test.stranger({ Origin: WEB, Cookie });
    const { organizationId } = owner;
    await again.post("/api/auth/organization/set-active", { organizationId });
    expect((await again.get("/v1/members")).status).toBe(403);
    const other = await again.post("/v1/organizations", {
      name: "Bread",
      slug: `b-${customerId}`,
    });
    expect(outcomeOf(other)).toBe("403 ORGANIZATION_SUSPENDED");
  });

  it("can't be changed while it is deleted", async () => {
    await remove();

    for (const answer of [
      await admin.patch(`${CUSTOMERS}/${customerId}`, { maxOrganizations: 2 }),
      await admin.patch(`${CUSTOMERS}/${customerId}/subscription`, {
        note: "x",
      }),
    ])
      expect(outcomeOf(answer)).toBe("409 CUSTOMER_DELETED");
  });
});

describe("bringing it back", () => {
  it("opens it with everybody and everything, within 30 days", async () => {
    await remove();
    await pass(29);

    expect((await restore()).status).toBe(200);

    expect(await stateOf(owner.organizationId)).toBe("in use");
    await pass(40);
    expect(await accountsOf(owner, member)).toHaveLength(2);
    expect(outcomeOf(await restore())).toMatch(/^409 /);
  });

  it("leaves deleted what an owner deleted before, and suspended what we suspended", async () => {
    const [deleted, closed] = [
      await sisterOrganization(owner.organizationId, owner.id),
      await sisterOrganization(owner.organizationId, owner.id),
    ];
    await ask(
      "update organizations set deleted_at = now() - interval '3 days' where id = $1",
      [deleted],
    );
    await suspended(test, closed);
    await remove();

    await restore();

    expect(await stateOf(deleted)).toBe("switched off");
    expect(await stateOf(closed)).toBe("in use");
    expect(
      await ask(
        "select 1 from organizations.organization_standings where organization_id = $1 and suspended_at is not null",
        [closed],
      ),
    ).toHaveLength(1);
    expect(await stateOf(owner.organizationId)).toBe("in use");
  });
});

describe("after 30 days", () => {
  it("everything goes with the accounts, and a payment stays without people", async () => {
    await admin
      .post(PAYMENTS, {
        customerId,
        months: 1,
        amountMinor: 4900,
        currency: "EUR",
        receivedOn: "2026-12-01",
        note: "from Mia",
      })
      .expect(201);
    await remove();

    await pass(31);

    expect(await stateOf(owner.organizationId)).toBe("gone");
    expect(
      await ask("select 1 from customers where id = $1", [customerId]),
    ).toEqual([]);
    await vi.waitFor(async () => {
      expect(await accountsOf(owner, member)).toEqual([]);
    }, 10_000);
    const payments = await ask(
      "select customer_name, paid_amount::int as paid, note, recorded_by_user_id from organizations.payments where customer_id = $1",
      [customerId],
    );
    expect(payments).toEqual([
      {
        customer_name: NAME,
        paid: 4900,
        note: null,
        recorded_by_user_id: null,
      },
    ]);
  });

  it("whoever is in another customer's organization, and every super admin, keeps their account", async () => {
    const other = await test.people.organization();
    await test.people.join(member, other, "member");
    await test.people.join(admin, owner.organizationId, "admin");
    await remove();

    await pass(31);

    await vi.waitFor(async () => {
      expect(await accountsOf(owner)).toEqual([]);
    }, 10_000);
    expect(await accountsOf(member, admin)).toHaveLength(2);
  });
});
