import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { StorageLimits } from "@/contexts/chat/features/files/application/ports/storage-limits.js";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { direct, group, writeAll } from "../../support/chat/chat.js";
import { asOwner } from "../../support/databases.js";
import { connect } from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import { outcomeOf } from "../../support/organizations/members.js";
import type { Member } from "../../support/people.js";

const OVERVIEW = "/v1/organization-overview";

let test: LiveApp;
let mia: Member;
let tom: Member;
beforeAll(async () => {
  test = await startLiveApp();
  mia = await test.people.member("owner");
  tom = await test.people.member("member", mia);
});
afterAll(async () => test.app.close());

const overviewOf = async (who: Member) =>
  (await who.get(OVERVIEW).expect(200)).body as object;

it("counts what the organization has, and nothing of another one", async () => {
  const other = await test.people.member("owner");
  const { id } = await direct(mia, tom);
  await group(mia, [tom]);
  const [old] = await writeAll(mia, id, ["one", "two", "three"]);
  await asOwner(
    mia.organizationId,
    "update chat.messages set created_at = now() - interval '25 hours' where id = $1",
    [old?.id],
  );
  const his = await connect(test.address, tom);

  expect(await overviewOf(mia)).toEqual({
    memberCount: 2,
    onlineMemberCount: 1,
    conversationCount: 2,
    messageCountLastDay: 2,
    // The plan of the tests has one terabyte.
    storage: { usedBytes: 0, limitBytes: 1024 ** 4, level: "NORMAL" },
  });
  expect(await overviewOf(other)).toMatchObject({
    memberCount: 1,
    onlineMemberCount: 0,
    conversationCount: 0,
    messageCountLastDay: 0,
  });
  his.leave();
});

it("shows how full the storage is, when a plan has a limit", async () => {
  await asOwner(
    mia.organizationId,
    `insert into chat.storage_usages (id, organization_id, file_bytes, recording_bytes)
     values (gen_random_uuid(), $1, 50, 35)
     on conflict (organization_id) do update set file_bytes = 50, recording_bytes = 35`,
    [mia.organizationId],
  );
  vi.spyOn(test.app.get(StorageLimits), "of").mockResolvedValue(100);

  expect(await overviewOf(mia)).toMatchObject({
    storage: { usedBytes: 85, limitBytes: 100, level: "NEARLY_FULL" },
  });
});

it("still comes while nobody can say who is online", async () => {
  vi.spyOn(
    test.app.get(ConnectionRegister),
    "presencesOf",
  ).mockRejectedValueOnce(new Error("Redis is away"));

  expect(await overviewOf(mia)).toMatchObject({
    memberCount: 2,
    onlineMemberCount: 0,
  });
});

it("isn't for members", async () => {
  expect(outcomeOf(await tom.get(OVERVIEW))).toBe("403 FORBIDDEN");
});
