import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlatformAccounts } from "@/contexts/authentication/index.js";
import {
  AuditLogQueries,
  Customers,
  OrganizationsOfPlatform,
} from "@/contexts/organizations/index.js";
import type { Page } from "@/shared/http/page.js";
import { startApp, type TestApp } from "../../support/app.js";
import { statementsOf } from "../../support/count-queries.js";
import { makeCustomer } from "../../support/operations/customers.js";

const MANY = 5;

type List = (limit: number) => Promise<Page<unknown>>;

let test: TestApp;
let lists: Readonly<Record<string, List>>;
beforeAll(async () => {
  test = await startApp({ receives: false });
  const admin = await test.people.superAdmin();
  for (let made = 0; made < MANY; made += 1)
    // oxlint-disable-next-line no-await-in-loop -- in their order
    await makeCustomer(admin);
  const { app } = test;
  lists = {
    customers: async (limit) => app.get(Customers).list({ limit }),
    organizations: async (limit) =>
      app.get(OrganizationsOfPlatform).list({ limit }),
    accounts: async (limit) => app.get(PlatformAccounts).list({ limit }),
    "the audit log of the platform": async (limit) =>
      app.get(AuditLogQueries).listOfPlatform({ limit }),
  };
});
afterAll(async () => test.app.close());

describe("how often a list asks the database", () => {
  it.each([
    "customers",
    "organizations",
    "accounts",
    "the audit log of the platform",
  ])("is as often for many as for one: %s", async (name) => {
    const list = lists[name] as List;
    expect((await list(MANY)).items).toHaveLength(MANY);

    const one = await statementsOf(async () => list(1));
    const many = await statementsOf(async () => list(MANY));

    expect(one).not.toEqual([]);
    expect(many).toEqual(one);
  });
});
