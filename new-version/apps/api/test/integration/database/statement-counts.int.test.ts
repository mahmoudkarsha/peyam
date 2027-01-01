import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlatformAccounts } from "@/contexts/authentication/index.js";
import { OrganizationInvitationService } from "@/contexts/authentication/features/organization-invitations/application/organization-invitation.service.js";
import { MemberLookupService } from "@/contexts/organizations/features/member-profiles/application/member-lookup.service.js";
import { MemberService } from "@/contexts/organizations/features/members/application/member.service.js";
import {
  AuditLogQueries,
  Customers,
  OrganizationsOfPlatform,
  Payments,
  Subscriptions,
} from "@/contexts/organizations/index.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import type { Page } from "@/shared/http/page.js";
import { startApp, type TestApp } from "../../support/app.js";
import { statementsOf } from "../../support/count-queries.js";
import { makeCustomer } from "../../support/operations/customers.js";
import { PAYMENTS } from "../../support/operations/plans.js";

const MANY = 5;

type List = (limit: number) => Promise<Page<unknown>>;

/** The lists of an organization with many people and many invitations. */
const listsOfMembers = async (): Promise<Record<string, List>> => {
  const owner = await test.people.member("owner");
  const userIds = [owner.id];
  for (let made = 0; made < MANY; made += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    userIds.push((await test.people.member("member", owner)).id);
    // oxlint-disable-next-line no-await-in-loop
    await owner
      .post("/v1/organization-invitations", {
        email: `${userIds.at(-1) ?? ""}-friend@example.test`,
        role: "MEMBER",
      })
      .expect(201);
  }
  const caller: MemberCaller = {
    id: owner.id,
    organizationId: owner.organizationId,
    emailVerified: true,
    permissions: [],
  };
  return {
    members: async (limit) =>
      test.app.get(MemberService).list(caller, { limit }),
    "member profiles": async (limit) =>
      test.app.get(MemberLookupService).find(caller, { userIds, limit }),
    invitations: async (limit) =>
      test.app.get(OrganizationInvitationService).list(caller, limit),
  };
};

let test: TestApp;
let lists: Readonly<Record<string, List>>;
beforeAll(async () => {
  test = await startApp({ receives: false });
  const admin = await test.people.superAdmin();
  for (let made = 0; made < MANY; made += 1) {
    // oxlint-disable-next-line no-await-in-loop -- in their order
    const { id: customerId } = await makeCustomer(admin);
    // oxlint-disable-next-line no-await-in-loop
    await admin
      .post(PAYMENTS, {
        customerId,
        months: 1,
        amountMinor: 100,
        currency: "EUR",
        receivedOn: "2026-12-01",
      })
      .expect(201);
  }
  const { app } = test;
  lists = {
    customers: async (limit) => app.get(Customers).list({ limit }),
    organizations: async (limit) =>
      app.get(OrganizationsOfPlatform).list({ limit }),
    subscriptions: async (limit) => app.get(Subscriptions).list({ limit }),
    payments: async (limit) => app.get(Payments).list({ limit }),
    accounts: async (limit) => app.get(PlatformAccounts).list({ limit }),
    "the audit log of the platform": async (limit) =>
      app.get(AuditLogQueries).listOfPlatform({ limit }),
    ...(await listsOfMembers()),
  };
});
afterAll(async () => test.app.close());

describe("how often a list asks the database", () => {
  it.each([
    "customers",
    "organizations",
    "subscriptions",
    "payments",
    "accounts",
    "the audit log of the platform",
    "members",
    "member profiles",
    "invitations",
  ])("is as often for many as for one: %s", async (name) => {
    const list = lists[name] as List;
    expect((await list(MANY)).items).toHaveLength(MANY);

    const one = await statementsOf(async () => list(1));
    const many = await statementsOf(async () => list(MANY));

    expect(one).not.toEqual([]);
    expect(many).toEqual(one);
  });
});
