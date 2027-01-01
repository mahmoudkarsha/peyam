import { expect, test } from "./support/fixtures.ts";

test("the version says that it runs and reaches what it needs", async ({
  world,
}) => {
  expect(await world.stranger().health()).toEqual({ live: true, ready: true });
});
