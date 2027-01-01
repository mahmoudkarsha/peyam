import { afterAll, beforeAll, expect, it } from "vitest";
import { StorageRoom, StorageUsage } from "@/contexts/chat/index.js";
import { CustomerStorage } from "@/contexts/organizations/index.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  outcomeOf,
  sisterOrganization,
} from "../../../support/organizations/members.js";
import { agree } from "../../../support/organizations/subscriptions.js";
import type { Member } from "../../../support/people.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterAll(async () => test.app.close());

const upload = (who: Member, sizeBytes: number) =>
  who.post("/v1/file-uploads", {
    name: "a.pdf",
    contentType: "application/pdf",
    sizeBytes,
  });
const leftFor = async (organizationId: string) =>
  test.app
    .get(UnitOfWork)
    .runFor(organizationId, async () =>
      test.app.get(CustomerStorage).limitFor(organizationId),
    );

it("is as large as the plan of the customer says, with files and recordings together", async () => {
  const owner = await test.people.member("owner");
  const { organizationId } = owner;
  const sister = await sisterOrganization(organizationId, owner.id);
  await agree(organizationId, { storageBytes: 2000 });

  await upload(owner, 1000).expect(201);
  // A call that must be recorded is recorded, also when there is no room.
  await test.app.get(StorageRoom).countRecording(organizationId, 1500);

  expect(await test.app.get(StorageUsage).usedBytes(organizationId)).toBe(2500);
  expect(await leftFor(sister)).toBe(0);
  expect(outcomeOf(await upload(owner, 1))).toBe("403 PLAN_LIMIT_REACHED");

  await test.app.get(StorageRoom).countRecording(organizationId, -1500);
  expect(await leftFor(sister)).toBe(1000);
  await upload(owner, 1000).expect(201);
});
