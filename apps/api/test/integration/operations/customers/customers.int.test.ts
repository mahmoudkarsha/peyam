import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  ask,
  codeOf,
  entriesAboutCustomer,
} from "../../../support/operations/console.js";
import {
  type CustomerAnswer,
  CUSTOMERS,
  customerWithOwner,
  makeCustomer,
  newCustomer,
} from "../../../support/operations/customers.js";
import type { Person } from "../../../support/people.js";
import { whileHeld } from "../../../support/while-held.js";

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

describe("the list of customers", () => {
  it("finds by the owner's address, with nothing of the account but the contract's", async () => {
    const body = newCustomer();
    const made = await makeCustomer(admin, body);

    const answer = await admin
      .get(`${CUSTOMERS}?search=${encodeURIComponent(body.ownerEmail)}`)
      .expect(200);

    const { items } = answer.body as { items: { id: string; owner: object }[] };
    expect(items.map(({ id }) => id)).toEqual([made.id]);
    expect(Object.keys(items[0]?.owner ?? {}).toSorted()).toEqual([
      "email",
      "name",
      "status",
      "userId",
    ]);
  });

  it("takes % and _ as letters, and refuses a longer search", async () => {
    const name = `100%_${randomUUID()}`;
    const { id } = await makeCustomer(admin, newCustomer({ name }));
    const search = async (text: string) =>
      admin.get(`${CUSTOMERS}?search=${encodeURIComponent(text)}`);

    const found = await search(name.toUpperCase());
    const none = await search(name.replace("%_", "%%"));

    expect(found.body).toMatchObject({ items: [{ id }] });
    expect(none.body).toEqual({ items: [] });
    expect((await search("a".repeat(101))).status).toBe(400);
  });

  it("shows which organization is suspended", async () => {
    const { id, organizations } = await makeCustomer(admin);
    const organizationId = organizations[0]?.id ?? "";
    await admin
      .post(`/v1/operations/organizations/${organizationId}/suspend`, {
        reason: "Not paid",
      })
      .expect(200);

    const answer = await admin.get(`${CUSTOMERS}/${id}`).expect(200);

    const { organizations: listed } = answer.body as CustomerAnswer;
    const [shown] = listed;
    expect(shown?.suspendedAt).toMatch(/^\d{4}-/);
  });

  it("knows no customer that isn't there", async () => {
    const missing = `${CUSTOMERS}/${randomUUID()}`;

    const answers = [
      await admin.get(missing),
      await admin.patch(missing, { loginEnabled: false }),
      await admin.post(`${missing}/send-invitation`),
    ];

    expect(answers.map(codeOf)).toEqual(
      answers.map(() => "CUSTOMER_NOT_FOUND"),
    );
  });
});

describe("the number of organizations", () => {
  it("can't be set below what exists, and only by a super admin", async () => {
    const { customer, browser } = await customerWithOwner(test, admin);
    const address = `${CUSTOMERS}/${customer.id}`;
    await admin.patch(address, { maxOrganizations: 3 }).expect(200);
    await ask("update customers set organization_count = 2 where id = $1", [
      customer.id,
    ]);

    await browser.send().patch(address, { maxOrganizations: 100 }).expect(403);
    const answer = await admin.patch(address, { maxOrganizations: 1 });

    expect(answer.status).toBe(409);
    expect(codeOf(answer)).toBe("CUSTOMER_LIMIT_BELOW_ORGANIZATIONS");
  });

  it("is written down as it was before each of two changes at the same moment", async () => {
    const { id, organizations } = await makeCustomer(admin);
    const row = {
      organizationId: organizations[0]?.id ?? "",
      table: "customers",
      id,
    };

    await whileHeld(
      row,
      [5, 7].map(
        (maxOrganizations) => () =>
          admin.patch(`${CUSTOMERS}/${id}`, { maxOrganizations }),
      ),
    );

    const [, first, second] = await entriesAboutCustomer(id);
    expect(first).toMatchObject({
      before: { maxOrganizations: 1 },
      after: { maxOrganizations: 5 },
    });
    expect(second).toMatchObject({
      before: { maxOrganizations: 5 },
      after: { maxOrganizations: 7 },
    });
  });
});

describe("the switches of a customer", () => {
  it("refuse the next request of its people, and not of super admins", async () => {
    const { customer, organizationId, browser } = await customerWithOwner(
      test,
      admin,
    );
    // They still reach their own account from an organization of another customer (OPS-SWITCH-01d).
    await browser
      .send()
      .post("/api/auth/organization/set-active", { organizationId })
      .expect(200);
    await browser.send().get("/v1/me").expect(200);

    await admin
      .patch(`${CUSTOMERS}/${customer.id}`, { loginEnabled: false })
      .expect(200);

    const refused = await browser.send().get("/v1/me");
    expect(codeOf(refused)).toBe("LOGIN_DISABLED");
    await admin.get(CUSTOMERS).expect(200);
    const [, entry] = await entriesAboutCustomer(customer.id);
    expect(entry).toMatchObject({
      action: "customer.updated",
      actor_id: admin.id,
      before: { loginEnabled: true },
      after: { loginEnabled: false },
    });
  });

  it.each([
    {},
    { loginEnabled: null },
    { apiEnabled: false },
    { maxOrganizations: 0 },
    { name: "X" },
  ])("refuse %o", async (body) => {
    const { id } = await makeCustomer(admin);

    await admin.patch(`${CUSTOMERS}/${id}`, body).expect(400);
  });
});
