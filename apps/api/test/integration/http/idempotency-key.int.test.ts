import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { ExampleAreaModule } from "../../support/example-area/index.js";
import type { Member } from "../../support/people.js";

let test: TestApp;
let owner: Member;
beforeAll(async () => {
  test = await startApp({ imports: [ExampleAreaModule] });
  owner = await test.people.member("owner");
});
afterAll(async () => test.app.close());

const write = async (key: string, who: Member = owner) =>
  who.post("/v1/notes", { title: "Once" }).set("Idempotency-Key", key);

it.each(["order 4711", "x".repeat(255), randomUUID()])(
  "makes nothing twice, whatever text the customer takes: %s",
  async (key) => {
    const first = await write(key);
    const second = await write(key);

    expect(first.status).toBe(201);
    expect(second.body).toEqual(first.body);
  },
);

it("belongs to one organization", async () => {
  const other = await test.people.member("owner");

  const answers = [await write("the same"), await write("the same", other)];

  const ids = answers.map(({ body }) => (body as { id: string }).id);
  expect(new Set(ids).size).toBe(2);
});

it.each([
  ["", "TOO_SHORT"],
  ["x".repeat(256), "TOO_LONG"],
])("refuses one of the wrong length: %s", async (key, code) => {
  const answer = await write(key);

  expect(answer.status).toBe(400);
  expect(answer.body).toMatchObject({
    code: "VALIDATION_FAILED",
    errors: [{ field: "Idempotency-Key", code }],
  });
});
