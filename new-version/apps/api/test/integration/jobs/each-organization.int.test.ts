import { afterAll, beforeAll, expect, it } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  EachOrganization,
  ORGANIZATIONS_PER_PAGE,
} from "@/shared/jobs/each-organization.js";
import { startApp, type TestApp } from "../../support/app.js";

let test: TestApp;
const ids: string[] = [];

beforeAll(async () => {
  test = await startApp();
  const first = await test.people.member("owner");
  const second = await test.people.member("owner");
  ids.push(first.organizationId, second.organizationId);
});
afterAll(async () => {
  const uow = test.app.get(UnitOfWork);
  await uow.run(async () =>
    uow.query("delete from organizations where slug like 'bulk-%'"),
  );
  await test.app.close();
});

const visit = async (work: (id: string) => Promise<unknown>) => {
  const seen: string[] = [];
  const result = await test.app.get(EachOrganization).run(async (id) => {
    seen.push(id);
    return work(id);
  });
  return { seen, ...result };
};

it("goes on to the others when one organization fails", async () => {
  const [broken] = ids;
  const { seen, failed } = await visit((id) =>
    id === broken ? Promise.reject(new Error("broken")) : Promise.resolve(),
  );

  expect(seen).toEqual(expect.arrayContaining(ids));
  expect(failed).toBe(1);
});

it("lets the work open a transaction of the organization", async () => {
  const uow = test.app.get(UnitOfWork);
  const { failed } = await visit(async (id) =>
    uow.runFor(id, () => Promise.resolve()),
  );

  expect(failed).toBe(0);
});

it("stops when the work says so", async () => {
  const { seen } = await visit(() => Promise.resolve(false));

  expect(seen).toHaveLength(1);
});

it("visits every organization once, over more than one page", async () => {
  const uow = test.app.get(UnitOfWork);
  await uow.run(async () =>
    uow.query(
      `insert into organizations (id, customer_id, name, slug)
       select gen_random_uuid(), customer_id, 'Bulk', 'bulk-' || n
       from (select customer_id from organizations limit 1) c, generate_series(1, $1::int) n`,
      [ORGANIZATIONS_PER_PAGE * 2],
    ),
  );

  const { seen } = await visit(() => Promise.resolve());

  expect(seen.length).toBeGreaterThan(ORGANIZATIONS_PER_PAGE * 2);
  expect(new Set(seen).size).toBe(seen.length);
});
