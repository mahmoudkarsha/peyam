import { afterAll, beforeAll, expect, it } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ExampleAreaModule } from "../../support/example-area/index.js";
import type { Member } from "../../support/people.js";

let test: TestApp;
let uow: UnitOfWork;
let owner: Member;
beforeAll(async () => {
  // Nobody sends the messages, so the test can see them wait.
  test = await startApp({ imports: [ExampleAreaModule], receives: false });
  uow = test.app.get(UnitOfWork);
  owner = await test.people.member("owner");
});
afterAll(async () => test.app.close());

const note = (id: string) =>
  uow.query(
    "insert into example.notes (id, organization_id, title, status) values ($1, $2, 'x', 'PRIVATE')",
    [id, owner.organizationId],
  );
const A = "0192f4a1-0000-7000-8000-00000000000a";

it("saves nothing when the work fails, and no message either", async () => {
  const work = uow.runFor(owner.organizationId, async () => {
    await note(A);
    await test.app
      .get(Outbox)
      .add({ kind: "job", name: "nobody-does-this", subject: A, data: {} });
    throw new Error("too late");
  });
  await expect(work).rejects.toThrow("too late");

  const [notes, messages] = await uow.runFor(owner.organizationId, async () => [
    await uow.query("select id from example.notes where id = $1", [A]),
    await uow.query("select id from outbox where subject = $1", [A]),
  ]);
  expect([notes, messages]).toEqual([[], []]);
});

it("refuses to go on with a second organization", async () => {
  const other = await test.people.organization();

  const work = uow.runFor(owner.organizationId, async () =>
    uow.runFor(other, async () => Promise.resolve()),
  );

  await expect(work).rejects.toThrow("One transaction is for one organization");
});

it("refuses to save over the change of somebody else (DATA-SCH-07)", async () => {
  const answer = await owner.post("/v1/notes", { title: "Shared once" });
  const { id } = answer.body as { id: string };

  const answers = await Promise.all([
    owner.post(`/v1/notes/${id}/share`),
    owner.post(`/v1/notes/${id}/share`),
  ]);

  const statuses = new Set(answers.map(({ status }) => status));
  expect(statuses).toEqual(new Set([200, 409]));
  const lost = answers.find(({ status }) => status === 409);
  expect(lost?.body).toMatchObject({ code: "CONCURRENT_CHANGE" });
});

it("gives the note of the first time for the same idempotency key", async () => {
  const key = { "Idempotency-Key": "0192f4a1-0000-7000-8000-0000000000b1" };
  const first = await owner.post("/v1/notes", { title: "Once" }).set(key);
  const second = await owner.post("/v1/notes", { title: "Once" }).set(key);

  expect(second.body).toEqual(first.body);
});
