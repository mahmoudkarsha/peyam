import { afterAll, beforeAll, expect, it } from "vitest";
import { LoginLibrary } from "@/shared/authentication/login-library.js";
import { CLOSED_PATHS } from "@/shared/authentication/closed-paths.js";
import { OPEN_PATHS } from "@/shared/authentication/open-paths.js";
import { startApp, type TestApp } from "../../support/app.js";
import type { Person } from "../../support/people.js";

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

interface Endpoint {
  path?: string;
  options?: { method?: string | string[] };
}

const endpoints = () =>
  Object.values(test.app.get(LoginLibrary).auth.api) as Endpoint[];

it("knows every address of the library, also of the next version", () => {
  const paths = endpoints().flatMap(({ path }) => path ?? []);

  expect(new Set(paths)).toEqual(
    new Set([...CLOSED_PATHS, ...Object.keys(OPEN_PATHS)]),
  );
});

it("answers 404 for everything that our own endpoints do (OPS-SETUP-02b)", async () => {
  const ours = endpoints().filter(({ path }) =>
    CLOSED_PATHS.includes(path ?? ""),
  );
  expect(ours.length).toBeGreaterThan(20);

  const answers = await Promise.all(
    ours.map(async ({ path, options }) => {
      const isRead = [options?.method].flat().includes("GET");
      const address = `/api/auth${path ?? ""}`;
      const answer = await (isRead
        ? admin.get(address)
        : admin.post(address, {}));
      return `${path ?? ""} ${answer.status}`;
    }),
  );

  expect(answers.filter((answer) => !answer.endsWith(" 404"))).toEqual([]);
});

it.each([
  "/api/auth//admin/create-user",
  "/api/auth/admin//create-user",
  "/api/auth/admin/create-user/",
  "/api/auth/admin/create%2Duser",
  "/api/auth/admin%2Fcreate-user",
  "/api/auth/Admin/Create-User",
  "/api/auth/organization/../admin/create-user",
  "/api/auth/./admin/create-user",
  "/API/AUTH/admin/create-user",
])("has no other way to a closed address: %s", async (path) => {
  const email = "nobody@example.test";
  const body = { email, name: "Nobody", password: "a-long-enough-password" };

  const answer = await admin.post(path, body);

  expect(answer.status).toBe(404);
});
