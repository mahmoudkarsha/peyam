import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlatformAccounts } from "@/contexts/authentication/index.js";
import { OrganizationInvitationService } from "@/contexts/authentication/features/organization-invitations/application/organization-invitation.service.js";
import { ChangeService } from "@/contexts/chat/features/changes/application/change.service.js";
import { ConversationMemberService } from "@/contexts/chat/features/conversations/application/conversation-member.service.js";
import { ConversationService } from "@/contexts/chat/features/conversations/application/conversation.service.js";
import { MessageService } from "@/contexts/chat/features/messages/application/message.service.js";
import { CallMessages } from "@/contexts/chat/features/messages/index.js";
import { PastCallService } from "@/contexts/chat/features/past-calls/application/past-call.service.js";
import {
  readChangeCursor,
  writeChangeCursor,
} from "@/contexts/chat/shared/change-cursor.js";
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
import { add, cursorOf, group, write } from "../../support/chat/chat.js";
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

/** The lists of somebody with many conversations, in one of which are many people and messages. */
const listsOfChat = async (): Promise<Record<string, List>> => {
  const owner = await test.people.member("owner");
  const since = await cursorOf(owner);
  let id = "";
  for (let made = 0; made < MANY; made += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    ({ id } = await group(owner, []));
    // oxlint-disable-next-line no-await-in-loop
    await write(owner, id, "Hi");
    // oxlint-disable-next-line no-await-in-loop
    await test.app.get(CallMessages).write({
      organizationId: owner.organizationId,
      conversationId: id,
      callerUserId: owner.id,
      call: {
        callId: randomUUID(),
        video: false,
        outcome: "MISSED",
        durationSeconds: 0,
        recorded: false,
      },
    });
  }
  for (let made = 1; made < MANY; made += 1) {
    // oxlint-disable-next-line no-await-in-loop
    const member = await test.people.member("member", owner);
    // oxlint-disable-next-line no-await-in-loop
    await add(owner, id, [member]).expect(200);
    // oxlint-disable-next-line no-await-in-loop
    await write(member, id, "Hi");
  }
  const start = readChangeCursor(since);
  const until = readChangeCursor(await cursorOf(owner)).since;
  const sinceMessages = writeChangeCursor({
    ...start,
    rest: { until, position: { part: "MESSAGES" } },
  });
  const caller: MemberCaller = {
    id: owner.id,
    organizationId: owner.organizationId,
    emailVerified: true,
    permissions: [],
  };
  const { app } = test;
  return {
    conversations: async (limit) =>
      app.get(ConversationService).list(caller, limit),
    "members of a conversation": async (limit) =>
      app.get(ConversationMemberService).list(caller, id, limit),
    messages: async (limit) =>
      app.get(MessageService).list(caller, id, { limit }),
    "past calls": async (limit) =>
      app.get(PastCallService).list(caller, { onlyMissed: false, limit }),
    "changed conversations": async (limit) => {
      const found = await app.get(ChangeService).list(caller, since, limit);
      return { items: found.conversations };
    },
    "changed messages": async (limit) => {
      const found = await app
        .get(ChangeService)
        .list(caller, sinceMessages, limit);
      return { items: found.messages };
    },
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
    ...(await listsOfChat()),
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
    "conversations",
    "members of a conversation",
    "messages",
    "past calls",
    "changed conversations",
    "changed messages",
  ])("is as often for many as for one: %s", async (name) => {
    const list = lists[name] as List;
    expect((await list(MANY)).items).toHaveLength(MANY);

    const one = await statementsOf(async () => list(1));
    const many = await statementsOf(async () => list(MANY));

    expect(one).not.toEqual([]);
    expect(many).toEqual(one);
  });
});
