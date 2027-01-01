import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask } from "../../../support/operations/console.js";
import { CUSTOMERS } from "../../../support/operations/customers.js";
import type { Person } from "../../../support/people.js";

const MARK = `scale-${randomUUID()}`;

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
  await ask(
    `with made as (
       insert into customers (id, name, organization_count, created_at)
       select gen_random_uuid(), $1 || ' ' || n, 1, now() - n * interval '1 second' from generate_series(1, 10000) n
       returning id)
     insert into organizations (id, customer_id, name, slug)
     select gen_random_uuid(), id, $1, $1 || '-' || id from made`,
    [MARK],
  );
  await ask("analyze customers, organizations");
});
afterAll(async () => {
  await ask("delete from organizations where name = $1", [MARK]);
  await ask("delete from customers where name like $1", [`${MARK} %`]);
  await test.app.close();
});

interface Listed {
  items: { name: string; organizations: unknown[] }[];
  nextCursor?: string;
}

async function timed(query: string) {
  const start = Date.now();
  const answer = await admin.get(`${CUSTOMERS}?${query}`).expect(200);
  return { page: answer.body as Listed, ms: Date.now() - start };
}

describe("with 10,000 customers", () => {
  it("gives a page of no more than asked for, fast", async () => {
    const first = await timed("limit=20");
    const next = await timed(`limit=20&cursor=${first.page.nextCursor ?? ""}`);

    expect(first.page.items).toHaveLength(20);
    expect(next.page.items).toHaveLength(20);
    expect(Math.max(first.ms, next.ms)).toBeLessThan(2000);
  });

  it("finds one by a part of the name, fast", async () => {
    const found = await timed(`search=${MARK}%209999`);

    expect(found.page.items.map(({ name }) => name)).toEqual([`${MARK} 9999`]);
    expect(found.ms).toBeLessThan(2000);
  });

  it("reads a page by the indexes, not the whole tables", async () => {
    const plan = await ask<{ "QUERY PLAN": string }>(
      `explain select c.id, u.email from customers c left join users u on u.id = c.owner_user_id
       where (c.created_at, c.id) < (select created_at, id from customers order by created_at limit 1 offset 5000)
       order by c.created_at desc, c.id desc limit 21`,
    );
    const organizations = await ask<{ "QUERY PLAN": string }>(
      `explain select id from organizations where customer_id =
         any(array(select id from customers where name like 'scale-%' limit 21))`,
    );

    const lines = (rows: typeof plan) =>
      rows.map((row) => row["QUERY PLAN"]).join("\n");
    expect(lines(organizations)).not.toContain("Seq Scan on organizations");
    expect(lines(plan)).toMatch(/Index.*Scan.*customers/);
  });
});
