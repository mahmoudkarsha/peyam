import { getMigrations } from "better-auth/db/migration";
import { afterAll, beforeAll, expect, it } from "vitest";
import { LoginLibrary } from "@/shared/authentication/login-library.js";
import { startApp, type TestApp } from "../../support/app.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

it("has every table and column that Better Auth wants, also after an update of it", async () => {
  const { options } = test.app.get(LoginLibrary).auth;

  const { toBeCreated, toBeAdded } = await getMigrations(options);

  expect(toBeCreated).toEqual([]);
  expect(toBeAdded).toEqual([]);
});
