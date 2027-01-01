import { afterAll, beforeAll, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { asOwner } from "../../../support/databases.js";
import { ExampleAreaModule } from "../../../support/example-area/index.js";
import {
  deletedAgo,
  gone,
  purge,
} from "../../../support/organizations/deletions.js";
import type { Member } from "../../../support/people.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ imports: [ExampleAreaModule], receives: false });
});
afterAll(async () => test.app.close());

const notesOf = async ({ organizationId }: Member) =>
  (
    await asOwner(
      organizationId,
      "select id from example.notes where organization_id = $1",
      [organizationId],
    )
  ).length;

it("removes what another area keeps of a deleted organization, and of no other", async () => {
  const mia = await test.people.member("owner");
  const tom = await test.people.member("owner");
  for (const member of [mia, mia, tom])
    // oxlint-disable-next-line no-await-in-loop -- in their order
    await member.post("/v1/notes", { title: "A note" }).expect(201);
  await mia.delete(`/v1/organizations/${mia.organizationId}`).expect(204);
  await gone(test, mia.organizationId);
  await deletedAgo(mia.organizationId, 20);
  expect(await notesOf(mia)).toBe(2);

  await purge(test);

  expect(await notesOf(mia)).toBe(0);
  expect(await notesOf(tom)).toBe(1);
});
