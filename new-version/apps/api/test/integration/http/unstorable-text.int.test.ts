import { afterAll, beforeAll, expect, it } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { describeFailure } from "@/shared/errors/problem-details.filter.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ExampleAreaModule } from "../../support/example-area/index.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ imports: [ExampleAreaModule] });
});
afterAll(async () => test.app.close());

it("is the caller's mistake, not a failure of ours", async () => {
  const owner = await test.people.member("owner");

  const answer = await owner.post("/v1/notes", { title: "a\0b" });

  expect(answer.status).toBe(400);
  expect(answer.body).toMatchObject({ code: "VALIDATION_FAILED" });
  expect(JSON.stringify(answer.body)).not.toContain("a\\u0000b");
});

it("is one in JSON too", async () => {
  const uow = test.app.get(UnitOfWork);

  const error: unknown = await uow
    .run(async () =>
      uow.query("select ($1::jsonb)->>'a'", [JSON.stringify({ a: "\0" })]),
    )
    .catch((thrown: unknown) => thrown);

  expect(describeFailure(error, "/")).toMatchObject({
    code: "VALIDATION_FAILED",
  });
});
