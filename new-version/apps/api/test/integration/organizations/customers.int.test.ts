import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import {
  Customers,
  OrganizationsOfPlatform,
} from "@/contexts/organizations/index.js";
import { actingAs } from "@/shared/security-events/security-events.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ask } from "../../support/operations/console.js";

let test: TestApp;
let customers: Customers;
let organizations: OrganizationsOfPlatform;
beforeAll(async () => {
  test = await startApp();
  customers = test.app.get(Customers);
  organizations = test.app.get(OrganizationsOfPlatform);
});
afterAll(async () => test.app.close());

const order = (more: object = {}) => ({
  name: "Acme",
  maxOrganizations: 1,
  organizationName: "Acme",
  organizationSlug: `c-${randomUUID()}`,
  ...more,
});

/** As a super admin does it, whom the request names. */
const make = async (...what: Parameters<Customers["make"]>) =>
  actingAs({ userId: randomUUID() }, async () => customers.make(...what));

it("makes nothing when the account of the owner can't be made", async () => {
  const wanted = order();

  const failed = make(wanted, async () =>
    Promise.reject(new Error("this address has an account")),
  );

  await expect(failed).rejects.toThrow("this address has an account");
  const left = await organizations.list({
    search: wanted.organizationSlug,
    limit: 1,
  });
  expect(left.items).toEqual([]);
});

it("keeps the owner while their account exists, and the customer after it", async () => {
  const { id: ownerId } = await test.people.person();
  const { id, organizationId } = await make(order(), async () =>
    Promise.resolve(ownerId),
  );
  expect(await customers.find(id)).toMatchObject({
    owner: { userId: ownerId, hasLoggedIn: true },
    organizations: [{ id: organizationId, members: 1 }],
  });

  await ask("update customers set owner_user_id = null where id = $1", [id]);

  expect(await customers.find(id)).not.toHaveProperty("owner");
});

it("gives the customer of a key for 24 hours", async () => {
  const idempotencyKey = randomUUID();
  const { id: ownerId } = await test.people.person();
  const { id } = await make(order({ idempotencyKey }), async () =>
    Promise.resolve(ownerId),
  );
  expect(await customers.madeWith(idempotencyKey)).toBe(id);

  await ask(
    "update customers set created_at = now() - interval '25 hours' where id = $1",
    [id],
  );

  expect(await customers.madeWith(idempotencyKey)).toBeUndefined();
});

it("counts the organizations that are in use, and still lists the deleted ones", async () => {
  const id = await test.people.organization();
  const before = await organizations.count();

  await ask("update organizations set deleted_at = now() where id = $1", [id]);

  expect(await organizations.count()).toBe(before - 1);
  expect(await organizations.find(id)).toMatchObject({ id, members: 0 });
});
